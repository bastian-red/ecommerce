import { formatMoney, type Cart } from '@shop/shared';
import { redirect } from 'next/navigation';
import { auth } from '@/auth';
import { CheckoutForm } from '@/components/checkout-form';
import { cartApiFetch, getCartId } from '@/lib/api';
import { COUNTRIES } from '@/lib/countries';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Checkout' };

export default async function CheckoutPage() {
  const cartId = await getCartId(false);
  if (!cartId) redirect('/cart');

  const cart = await cartApiFetch<Cart>(cartId, '/cart');
  // An empty or unbuyable cart is bounced back rather than shown a form that is
  // guaranteed to fail on submit.
  if (cart.lines.length === 0 || cart.hasStockProblem) redirect('/cart');

  const session = await auth();

  return (
    <main className="container">
      <h1>Checkout</h1>
      <div className="shop-layout with-aside">
        <section>
          <CheckoutForm
            defaultEmail={session?.user?.email ?? ''}
            defaultName={session?.user?.name ?? ''}
            total={formatMoney(cart.totalCents, cart.currency)}
            countries={COUNTRIES}
          />
        </section>

        <aside className="summary">
          <h2 className="summary-title">Your order</h2>
          {cart.lines.map((line) => (
            <div className="summary-row" key={line.variantId}>
              <span>
                {line.quantity} × {line.productTitle}
                <span className="product-meta"> {line.variantName}</span>
              </span>
              <span>{formatMoney(line.lineTotalCents)}</span>
            </div>
          ))}
          <div className="summary-row">
            <span>Subtotal</span>
            <span>{formatMoney(cart.subtotalCents)}</span>
          </div>
          <div className="summary-row">
            <span>Shipping</span>
            <span>{cart.shippingCents === 0 ? 'Free' : formatMoney(cart.shippingCents)}</span>
          </div>
          <div className="summary-row">
            <span>Tax</span>
            <span>{formatMoney(cart.taxCents)}</span>
          </div>
          <div className="summary-row total">
            <span>Total</span>
            <span data-testid="checkout-total">{formatMoney(cart.totalCents)}</span>
          </div>
        </aside>
      </div>
    </main>
  );
}
