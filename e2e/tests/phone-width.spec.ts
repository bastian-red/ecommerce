import { expect, test, type Page } from '@playwright/test';
import { ADMIN, addFirstVariantToCart, fillCheckout, signIn } from './helpers';

/**
 * No page may be wider than a phone. The two-column pages once set their columns
 * inline, which beat the one-column rule for small screens, and the wide admin
 * tables had nothing to scroll inside.
 */
test.use({ viewport: { width: 390, height: 844 } });

async function expectNoSidewaysScroll(page: Page) {
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(width, `${page.url()} is wider than the screen`).toBeLessThanOrEqual(390);
}

async function openAndCheck(page: Page, path: string) {
  await page.goto(path);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expectNoSidewaysScroll(page);
}

test('checkout and every table fit a phone', async ({ page }) => {
  await signIn(page, ADMIN.email, ADMIN.password);
  await addFirstVariantToCart(page, 'kiln-mug');
  await page.goto('/checkout');
  await expect(page.getByTestId('place-order')).toBeVisible();
  await expectNoSidewaysScroll(page);

  // A placed order first: on a fresh seed the order and ledger tables are empty,
  // and an empty table is never too wide.
  await fillCheckout(page, ADMIN.email);
  await page.waitForURL(/\/mock-checkout\//, { timeout: 20_000 });

  await openAndCheck(page, '/orders');
  await page.getByTestId('order-row').first().getByRole('link').click();
  await page.waitForURL(/\/orders\/.+/);
  await expect(page.getByRole('table')).toBeVisible();
  await expectNoSidewaysScroll(page);

  await openAndCheck(page, '/admin/orders');
  await expect(page.getByTestId('admin-order-row').first()).toBeVisible();
  await openAndCheck(page, '/admin/ledger');
  await expect(page.getByRole('table')).toBeVisible();
  await openAndCheck(page, '/admin');
  await openAndCheck(page, '/admin/stock');
  await openAndCheck(page, '/admin/products');

  await page.getByTestId('admin-product-row').first().getByRole('link').click();
  await page.waitForURL(/\/admin\/products\/.+/);
  await expect(page.getByTestId('variant-sku-input')).toBeVisible();
  await expectNoSidewaysScroll(page);
});
