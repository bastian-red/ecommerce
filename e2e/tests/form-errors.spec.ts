import { expect, test } from '@playwright/test';
import { ADMIN, addFirstVariantToCart, signIn } from './helpers';

/**
 * A form that comes back with an error keeps what was typed. React 19 clears a form's
 * fields after its action runs, error or not; `lib/submit-form.ts` prevents it.
 */
test('a failed login keeps the email', async ({ page }) => {
  await page.goto('/login');
  await page.getByTestId('email').fill(ADMIN.email);
  await page.getByTestId('password').fill('not-the-password');
  await page.getByRole('button', { name: /log in/i }).click();
  await expect(page.getByTestId('auth-error')).toBeVisible();
  await expect(page.getByTestId('email')).toHaveValue(ADMIN.email);
});

test('a refused checkout keeps the address', async ({ page }) => {
  await addFirstVariantToCart(page, 'dinner-plate');
  await page.goto('/checkout');
  // The browser accepts an address without a dot. The API does not.
  await page.getByTestId('checkout-email').fill('ada@localhost');
  await page.getByTestId('checkout-name').fill('Ada Lovelace');
  await page.getByTestId('checkout-line1').fill('1 Analytical Way');
  await page.getByTestId('checkout-city').fill('London');
  await page.getByTestId('checkout-postal').fill('E16AN');
  await page.getByTestId('checkout-country').selectOption('GB');
  await page.getByTestId('place-order').click();
  await expect(page.getByTestId('checkout-error')).toBeVisible();
  await expect(page.getByTestId('checkout-name')).toHaveValue('Ada Lovelace');
  await expect(page.getByTestId('checkout-line1')).toHaveValue('1 Analytical Way');
  await expect(page.getByTestId('checkout-country')).toHaveValue('GB');
});

test('a product with a taken slug keeps every field', async ({ page }) => {
  await signIn(page, ADMIN.email, ADMIN.password);
  await page.goto('/admin/products');
  await page.getByTestId('product-title-input').fill('Second mug');
  await page.getByTestId('product-slug-input').fill('kiln-mug');
  await page.getByTestId('product-description-input').fill('Typed once');
  await page.getByTestId('product-status-input').selectOption('ACTIVE');
  await page.getByTestId('create-product').click();
  await expect(page.getByTestId('create-product-error')).toHaveText('That slug is already taken');
  await expect(page.getByTestId('product-title-input')).toHaveValue('Second mug');
  await expect(page.getByTestId('product-description-input')).toHaveValue('Typed once');
  await expect(page.getByTestId('product-status-input')).toHaveValue('ACTIVE');
});
