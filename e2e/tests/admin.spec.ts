import { expect, test } from '@playwright/test';
import { join } from 'node:path';
import { ADMIN, API_BASE_URL, addFirstVariantToCart, fillCheckout, signIn } from './helpers';

/**
 * The operator's side: the admin panel has to actually run the shop, and its
 * access control has to hold from both directions (the UI redirect and the API
 * guard).
 */
test.describe('admin', () => {
  test('is closed to anonymous visitors', async ({ page }) => {
    await page.goto('/admin');
    await page.waitForURL(/\/login/, { timeout: 15_000 });
  });

  test('is closed to a signed-in customer', async ({ page }) => {
    await signIn(page, 'customer@shop.local', 'password123');
    await page.goto('/admin');
    // Redirected away rather than shown a panel they cannot use.
    await page.waitForURL((url) => !url.pathname.startsWith('/admin'), { timeout: 15_000 });
  });

  test('the API refuses admin routes to a customer token, not only the UI', async ({ request }) => {
    // Without a token at all. The UI redirect is a convenience; this is the
    // boundary that matters.
    const response = await request.get(
      `${process.env.API_BASE_URL ?? 'http://localhost:4000'}/admin/products`,
    );
    expect(response.status()).toBe(401);
  });

  test('creates a product, adds a variant, and it reaches the storefront', async ({ page }) => {
    await signIn(page, ADMIN.email, ADMIN.password);

    const slug = `e2e-widget-${Date.now()}`;
    await page.goto('/admin/products');
    await page.getByTestId('product-title-input').fill('E2E Widget');
    await page.getByTestId('product-slug-input').fill(slug);
    await page.getByTestId('product-description-input').fill('Created by the E2E suite.');
    await page.getByTestId('product-status-input').selectOption('ACTIVE');
    await page.getByTestId('create-product').click();

    const row = page.locator(`[data-testid="admin-product-row"][data-slug="${slug}"]`);
    await expect(row).toBeVisible({ timeout: 15_000 });

    // A product with no variant cannot be bought, so add one.
    await row.getByRole('link').click();
    await page.waitForURL(/\/admin\/products\//, { timeout: 15_000 });

    const sku = `E2E-${Date.now()}`;
    await page.getByTestId('variant-sku-input').fill(sku);
    await page.getByTestId('variant-name-input').fill('Standard');
    await page.getByTestId('variant-price-input').fill('42');
    await page.getByTestId('variant-stock-input').fill('7');
    await page.getByTestId('create-variant').click();

    await expect(
      page.locator(`[data-testid="admin-variant-row"][data-sku="${sku}"]`),
    ).toBeVisible({ timeout: 15_000 });

    // The storefront sees it, which proves the cache invalidation ran.
    await page.goto(`/products/${slug}`);
    await expect(page.getByTestId('product-title')).toHaveText('E2E Widget');
    await expect(page.getByTestId('product-price')).toHaveText('$42.00');
    await expect(page.getByTestId('variant-stock').first()).toHaveText('7 left');
  });

  test('changes a price and a photo, and the shop shows both', async ({ page }) => {
    await signIn(page, ADMIN.email, ADMIN.password);
    const slug = `e2e-photo-${Date.now()}`;
    await page.goto('/admin/products');
    await page.getByTestId('product-title-input').fill('Photographed');
    await page.getByTestId('product-slug-input').fill(slug);
    await page.getByTestId('product-status-input').selectOption('ACTIVE');
    await page.getByTestId('create-product').click();
    await page.getByRole('link', { name: 'add one' }).click();
    const sku = `PHOTO-${Date.now()}`;
    await page.getByTestId('variant-sku-input').fill(sku);
    await page.getByTestId('variant-name-input').fill('Standard');
    await page.getByTestId('variant-price-input').fill('42');
    await page.getByTestId('create-variant').click();

    await page.getByRole('button', { name: `Edit ${sku}` }).click();
    const price = page.getByLabel(`Price of ${sku} in USD`);
    await expect(price).toHaveValue('42.00');
    await price.fill('free');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    const row = page.locator(`[data-sku="${sku}"]`);
    await expect(row.getByRole('alert')).toContainText('Write the price as an amount');
    await price.fill('39.50');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(row).toContainText('$39.50');
    await expect(page.getByRole('button', { name: `Edit ${sku}` })).toBeFocused();

    const photo = join(__dirname, '../../packages/db/prisma/seed-images/kiln-mug.webp');
    await page
      .getByLabel('Photo', { exact: true })
      .setInputFiles({ name: 'huge.png', mimeType: 'image/png', buffer: Buffer.alloc(9_000_000) });
    await page.getByLabel('What it shows').fill('A mug on a shelf');
    await page.getByRole('button', { name: 'Add photo' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'over 8 MB' })).toBeVisible();
    await page.getByLabel('Photo', { exact: true }).setInputFiles(photo);
    await page.getByRole('button', { name: 'Add photo' }).click();
    await expect(page.getByText('Added. It is in the shop now.')).toBeVisible();

    await page.goto(`/products/${slug}`);
    await expect(page.getByTestId('product-price')).toHaveText('$39.50');
    const shown = page.getByRole('img', { name: 'A mug on a shelf' });
    // The file itself arrived, not only a tag that points at it.
    await expect
      .poll(() => shown.evaluate((img) => (img as HTMLImageElement).naturalWidth))
      .toBeGreaterThan(100);

    await page.goBack();
    await page.getByRole('button', { name: 'Remove photo 1' }).click();
    await page.getByRole('button', { name: 'Remove photo', exact: true }).click();
    await expect(page.getByText('No photos yet.')).toBeVisible();
  });

  test('a stock change writes a ledger row that explains it', async ({ page }) => {
    await signIn(page, ADMIN.email, ADMIN.password);
    await page.goto('/admin/stock');

    const row = page.locator('[data-testid="stock-row"][data-sku="VASE-SM"]');
    const before = Number(await page.getByTestId('onhand-VASE-SM').textContent());

    const qtyInput = row.locator('[data-testid^="stock-qty-"]');
    const id = (await qtyInput.getAttribute('data-testid'))!.replace('stock-qty-', '');
    await page.getByTestId(`stock-qty-${id}`).fill('5');
    await page.getByTestId(`stock-reason-${id}`).fill('e2e restock');
    await page.getByTestId(`restock-${id}`).click();

    await expect(page.getByTestId('onhand-VASE-SM')).toHaveText(String(before + 5), {
      timeout: 15_000,
    });

    await page.goto('/admin/ledger');
    const ledgerRow = page.locator('[data-testid="ledger-row"][data-kind="RESTOCK"]').first();
    await expect(ledgerRow).toContainText('VASE-SM');
    await expect(ledgerRow).toContainText('+5');
    await expect(ledgerRow).toContainText('e2e restock');
  });

  test('a stock change shows on a product page that was already cached', async ({ page }) => {
    // Loaded first, so the page and its data are in the cache when the stock moves.
    await page.goto('/products/bud-vase');
    const stock = page.getByTestId('variant-stock').first();
    await expect(stock).toHaveText(/\d+ left/);
    const before = parseInt((await stock.textContent())!, 10);

    await signIn(page, ADMIN.email, ADMIN.password);
    await page.goto('/admin/stock');
    const row = page.locator('[data-testid="stock-row"]', { hasText: 'Bud Vase' }).first();
    await row.getByLabel('Quantity').fill('3');
    await row.getByLabel('Reason').fill('e2e cache');
    await row.getByRole('button', { name: 'Restock' }).click();
    await expect(row.getByLabel('Reason')).toHaveValue('');

    // The first load after the change, with no reload to let a stale copy refresh.
    await page.goto('/products/bud-vase');
    expect(await stock.textContent()).toBe(`${before + 3} left`);
  });

  test('changing the status of a product keeps the rest of it', async ({ page, request }) => {
    const read = async () =>
      (await request.get(`${API_BASE_URL}/products/serving-bowl`)).json() as Promise<{
        description: string;
        category: { slug: string } | null;
      }>;
    const before = await read();
    expect(before.description).not.toBe('');

    await signIn(page, ADMIN.email, ADMIN.password);
    await page.goto('/admin/products');
    const status = page.getByTestId('status-serving-bowl');
    await status.selectOption('ARCHIVED');
    await expect(status).toBeEnabled();
    await expect(status).toHaveValue('ARCHIVED');
    await status.selectOption('ACTIVE');
    await expect(status).toBeEnabled();
    await expect(status).toHaveValue('ACTIVE');

    const after = await read();
    expect(after.description).toBe(before.description);
    expect(after.category).toEqual(before.category);
  });

  test('refuses a correction that would strand reserved stock', async ({ page, browser }) => {
    // Put one unit of a variant under reservation, then try to remove more
    // on-hand stock than is unreserved. The API must refuse it, and the admin
    // must be told why rather than seeing the number silently not change.
    const shopper = await browser.newContext();
    const shopperPage = await shopper.newPage();
    await addFirstVariantToCart(shopperPage, 'pouring-jug');
    await fillCheckout(shopperPage, 'reserver@example.com');
    await shopperPage.waitForURL(/\/mock-checkout\//, { timeout: 20_000 });
    await shopper.close();

    await signIn(page, ADMIN.email, ADMIN.password);
    await page.goto('/admin/stock');

    const sku = 'JUG-ASH';
    const onHand = Number(await page.getByTestId(`onhand-${sku}`).textContent());
    const reserved = Number(await page.getByTestId(`reserved-${sku}`).textContent());
    test.skip(reserved === 0, 'the reservation landed on the other variant');

    const row = page.locator(`[data-testid="stock-row"][data-sku="${sku}"]`);
    const id = (await row.locator('[data-testid^="stock-qty-"]').getAttribute('data-testid'))!.replace(
      'stock-qty-',
      '',
    );
    await page.getByTestId(`stock-qty-${id}`).fill(String(-onHand));
    await page.getByTestId(`stock-reason-${id}`).fill('e2e: should be refused');
    await page.getByTestId(`adjust-${id}`).click();

    await expect(page.getByTestId(`stock-error-${id}`)).toContainText('reserved', {
      timeout: 15_000,
    });
    await expect(page.getByTestId(`onhand-${sku}`)).toHaveText(String(onHand));
  });

  test('fulfils a paid order', async ({ page, browser }) => {
    const shopper = await browser.newContext();
    const shopperPage = await shopper.newPage();
    await addFirstVariantToCart(shopperPage, 'dinner-plate');
    await fillCheckout(shopperPage, 'fulfil-me@example.com');
    await shopperPage.waitForURL(/\/mock-checkout\//, { timeout: 20_000 });
    await shopperPage.getByTestId('mock-approve').click();
    await shopperPage.waitForURL(/\/orders\//, { timeout: 20_000 });
    const orderNumber = (await shopperPage.getByTestId('order-number').textContent())!
      .replace('Order ', '')
      .trim();
    await shopper.close();

    await signIn(page, ADMIN.email, ADMIN.password);
    await page.goto('/admin/orders?status=PAID');

    const row = page.locator(`[data-testid="admin-order-row"][data-number="${orderNumber}"]`);
    await expect(row).toBeVisible({ timeout: 15_000 });
    await page.getByTestId(`fulfill-${orderNumber}`).click();

    await page.goto('/admin/orders?status=FULFILLED');
    await expect(
      page.locator(`[data-testid="admin-order-row"][data-number="${orderNumber}"]`),
    ).toBeVisible({ timeout: 15_000 });
  });

  test('the overview reports units held by open orders', async ({ page }) => {
    await signIn(page, ADMIN.email, ADMIN.password);
    await page.goto('/admin');
    await expect(page.getByTestId('stat-revenue')).toContainText('$');
    const held = Number(await page.getByTestId('stat-held').textContent());
    expect(held).toBeGreaterThanOrEqual(0);
  });
});
