import { expect, test, type Page } from '@playwright/test';
import { ADMIN, addFirstVariantToCart, fillCheckout, signIn } from './helpers';

/**
 * What each side is told. A shopper: that the piece is in the cart, what went wrong, and
 * what to do next. An operator: which orders wait, and which rows explain a stock count.
 */
const CUSTOMER = { email: 'customer@shop.local', password: 'password123' };

async function pay(page: Page, slug: string, email: string): Promise<void> {
  await addFirstVariantToCart(page, slug);
  await fillCheckout(page, email);
  await page.waitForURL(/\/mock-checkout\//, { timeout: 20_000 });
  await page.getByTestId('mock-approve').click();
  await page.waitForURL(/\/orders\//, { timeout: 20_000 });
  await expect(page.getByTestId('order-status')).toHaveText('Paid');
}

test.describe('shopper', () => {
  test('adding a piece says so, and the nav counts it at once', async ({ page }) => {
    await page.goto('/products/dinner-plate');
    await page.getByTestId('add-to-cart').click();
    await expect(page.getByTestId('added')).toContainText('Added 1 ×');
    await expect(page.getByTestId('cart-count')).toContainText('(1)');
    await page.getByTestId('added').getByRole('link', { name: 'View cart' }).click();
    await expect(page.getByTestId('cart-line')).toHaveCount(1);
  });

  test('a delivery name made only of spaces is refused with the reason', async ({ page }) => {
    await addFirstVariantToCart(page, 'dinner-plate');
    await page.goto('/checkout');
    await page.getByTestId('checkout-email').fill('ada@example.com');
    await page.getByTestId('checkout-name').fill('   ');
    await page.getByTestId('checkout-line1').fill('1 Analytical Way');
    await page.getByTestId('checkout-city').fill('London');
    await page.getByTestId('checkout-postal').fill('E16AN');
    await page.getByTestId('checkout-country').selectOption({ label: 'United Kingdom' });
    await page.getByTestId('place-order').click();
    await expect(page.getByTestId('checkout-error')).toHaveText(
      'Enter the full name for the delivery',
    );
  });

  test('an account name made only of spaces is refused', async ({ page }) => {
    await page.goto('/signup');
    await page.getByTestId('name').fill('   ');
    await page.getByTestId('email').fill(`spaces-${Date.now()}@example.com`);
    await page.getByTestId('password').fill('Correct-horse-9');
    // The form refuses anything sent within two seconds of opening.
    await page.waitForTimeout(2_100);
    await page.getByRole('button', { name: 'Sign up' }).click();
    await expect(page.getByTestId('auth-error')).toHaveText('Enter your name');
  });

  test('paying empties the cart, and reading that order later does not', async ({ page }) => {
    await pay(page, 'dinner-plate', 'reader@example.com');
    await expect(page.getByTestId('cart-count')).toHaveText('');
    await expect(page).not.toHaveURL(/paid=1/);
    const later = page.url();

    await addFirstVariantToCart(page, 'dinner-plate');
    await page.goto(later);
    await expect(page.getByTestId('paid-notice')).toBeVisible();
    await page.waitForLoadState('networkidle');
    await page.goto('/cart');
    await expect(page.getByTestId('cart-line')).toHaveCount(1);
  });

  test('a declined payment says nothing was charged', async ({ page }) => {
    await addFirstVariantToCart(page, 'dinner-plate');
    await fillCheckout(page, 'declined-text@example.com');
    await page.waitForURL(/\/mock-checkout\//, { timeout: 20_000 });
    await page.getByTestId('mock-decline').click();
    await expect(page.getByTestId('mock-statuses')).toContainText('Nothing was charged');
    const orderId = new URL(page.url()).searchParams.get('order');
    await page.goto(`/orders/${orderId}?email=declined-text@example.com`);
    await expect(page.getByTestId('unpaid-notice')).toContainText('nothing has been charged');
  });

  test('an empty search offers the whole catalog', async ({ page }) => {
    await page.goto('/products?q=zzzznothingmatchesthis');
    await page.getByRole('link', { name: 'See every piece' }).click();
    await expect(page).toHaveURL(/\/products$/);
    await expect(page.getByTestId('product-card').first()).toBeVisible();
  });

  test('a login never leaves for another site', async ({ page }) => {
    await page.goto('/login?next=//example.com/orders');
    await page.getByTestId('email').fill(CUSTOMER.email);
    await page.getByTestId('password').fill(CUSTOMER.password);
    await page.getByRole('button', { name: /log in/i }).click();
    await expect(page.getByRole('link', { name: 'Orders' })).toBeVisible();
    expect(new URL(page.url()).hostname).toBe('localhost');
  });

  test('a signed-in customer can sign out', async ({ page }) => {
    await signIn(page, CUSTOMER.email, CUSTOMER.password);
    await page.goto('/orders');
    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page.getByRole('link', { name: 'Sign in' })).toBeVisible();
    await page.goto('/orders');
    await expect(page).toHaveURL(/\/login/);
  });

  test('an unknown address leads back to the catalog', async ({ page }) => {
    const response = await page.goto('/no-such-page');
    expect(response?.status()).toBe(404);
    await expect(page.getByRole('link', { name: 'Browse the catalog' })).toBeVisible();
  });

  test('the first photograph is on a phone screen without a long scroll', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/products');
    const box = (await page.getByTestId('product-card').first().boundingBox())!;
    expect(box.y).toBeLessThan(560);
  });
});

test.describe('operator', () => {
  test.beforeEach(async ({ page }) => signIn(page, ADMIN.email, ADMIN.password));

  test('the overview leads to the paid orders that wait', async ({ page, browser }) => {
    const shopper = await browser.newContext();
    await pay(await shopper.newPage(), 'serving-bowl', 'waiting@example.com');
    await shopper.close();
    await page.goto('/admin');
    await page.getByTestId('to-ship').getByRole('link').click();
    await expect(page).toHaveURL(/status=PAID/);
    await expect(page.getByRole('link', { name: 'Paid', exact: true })).toHaveAttribute(
      'aria-current',
      'page',
    );
    await expect(
      page.getByRole('row').filter({ hasText: 'waiting@example.com' }).first(),
    ).toBeVisible();
  });

  test('a mistyped order filter shows every order, not an error', async ({ page }) => {
    await page.goto('/admin/orders?status=NONSENSE');
    await expect(page.getByRole('link', { name: 'All', exact: true })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  test('a SKU opens the rows that add up to its stock', async ({ page }) => {
    await page.goto('/admin/stock');
    await page.getByRole('link', { name: 'PLATE-4' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Why PLATE-4 has');
    const rows = page.getByTestId('ledger-row');
    const onHand = Number(/has (\d+) on hand/.exec((await page.locator('h1').textContent())!)![1]);
    const deltas = await rows.evaluateAll((trs) =>
      trs.map((tr) => Number(tr.querySelector('td.num')!.textContent)),
    );
    expect(deltas.reduce((sum, delta) => sum + delta, 0)).toBe(onHand);
    for (const row of await rows.all()) await expect(row).toContainText('PLATE-4');
  });

  test('restock refuses a minus, and an adjustment needs a reason', async ({ page }) => {
    await page.goto('/admin/stock');
    const row = page.locator('[data-testid="stock-row"][data-sku="PLATE-4"]');
    const before = await page.getByTestId('onhand-PLATE-4').textContent();
    await row.getByLabel('Quantity').fill('-3');
    await row.getByRole('button', { name: 'Restock' }).click();
    await expect(row.getByRole('alert')).toContainText('Restock only adds');
    await row.getByRole('button', { name: 'Adjust' }).click();
    await expect(row.getByRole('alert')).toContainText('Say why');
    await expect(page.getByTestId('onhand-PLATE-4')).toHaveText(before!);

    await row.getByLabel('Reason').fill('e2e breakage');
    await row.getByLabel('Quantity').fill('-1');
    await row.getByRole('button', { name: 'Adjust' }).click();
    await expect(row.getByRole('status')).toHaveText('Saved');
    await expect(page.getByTestId('onhand-PLATE-4')).toHaveText(String(Number(before) - 1));
  });

  test('a new product takes its slug from the title and says what comes next', async ({ page }) => {
    const title = `E2E Widget ${Date.now()}`;
    await page.goto('/admin/products');
    await page.getByTestId('product-title-input').fill(title);
    await expect(page.getByTestId('product-slug-input')).toHaveValue(
      title.toLowerCase().replaceAll(' ', '-'),
    );
    await page.getByTestId('create-product').click();
    await expect(page.getByTestId('product-created')).toContainText('needs a variant');
    await page.getByTestId('product-created').getByRole('link', { name: 'add one' }).click();

    await page.getByTestId('variant-sku-input').fill(`E2E-${Date.now()}`);
    await page.getByTestId('variant-name-input').fill('Standard');
    await page.getByTestId('variant-price-input').fill('19.99');
    await page.getByTestId('create-variant').click();
    await expect(page.getByTestId('admin-variant-row')).toContainText('$19.99');
  });
});
