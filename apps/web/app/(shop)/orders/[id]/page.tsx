import { formatMoney, type Order } from '@shop/shared';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { auth } from '@/auth';
import { ClearCartOnPaid } from '@/components/clear-cart-on-paid';
import { RefreshUntilPaid } from '@/components/refresh-until-paid';
import { ApiError, apiFetch, publicApiFetch } from '@/lib/api';
import { countryName } from '@/lib/countries';
import { dayLabel } from '@/lib/dates';
import { ORDER_STATUS } from '@/lib/order-status';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Your order' };

export default async function OrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const session = await auth();

  // A guest proves access with the signed token the gateway's success URL
  // carries, or with the email the order was placed with. Both are forwarded so
  // a signed-in customer opening someone else's confirmation link still gets
  // whatever the token entitles them to and nothing more.
  const access = new URLSearchParams();
  if (typeof query.t === 'string') access.set('t', query.t);
  if (typeof query.email === 'string') access.set('email', query.email);
  const suffix = access.toString() ? `?${access.toString()}` : '';

  let order: Order;
  try {
    order = session?.user
      ? await apiFetch<Order>(`/orders/${id}${suffix}`)
      : await publicApiFetch<Order>(`/orders/${id}${suffix}`);
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 401)) notFound();
    throw error;
  }

  const justPaid = query.paid === '1';

  return (
    <main className="container">
      <div className="row between">
        <h1 data-testid="order-number">Order {order.number}</h1>
        <span className={`badge ${ORDER_STATUS[order.status].badge}`} data-testid="order-status">
          {ORDER_STATUS[order.status].label}
        </span>
      </div>

      <p className="muted">Placed {dayLabel(order.createdAt)}</p>

      {justPaid && order.status === 'PENDING' && <RefreshUntilPaid />}
      {!justPaid && order.status === 'PENDING' && (
        <p className="notice" data-testid="unpaid-notice">
          We have not received a payment for this order, so nothing has been charged. To buy these
          pieces, <Link href="/cart">go back to your cart</Link> and check out again.
        </p>
      )}
      {order.status === 'PAID' && (
        <>
          {/* Only on the way back from paying. Opening an old order must not empty a new cart. */}
          {justPaid && <ClearCartOnPaid />}
          <p className="notice" data-testid="paid-notice">
            Payment received. We are preparing your order, and a confirmation is on its way to{' '}
            {order.email}.
          </p>
        </>
      )}
      {order.status === 'FULFILLED' && (
        <p className="notice" data-testid="shipped-notice">
          Your order is on its way
          {order.fulfilledAt ? `. It left on ${dayLabel(order.fulfilledAt)}.` : '.'}
        </p>
      )}
      {order.status === 'EXPIRED' && (
        <p className="notice" data-testid="expired-notice">
          This order was not paid in time, so the pieces went back on sale.{' '}
          <Link href="/products">Browse the catalog</Link>
        </p>
      )}

      <div className="table-wrap" role="region" aria-label="Items" tabIndex={0}>
        <table style={{ marginTop: 24 }}>
          <thead>
            <tr>
              <th>Item</th>
              <th className="num">Qty</th>
              <th className="num">Total</th>
            </tr>
          </thead>
          <tbody>
            {order.items.map((item) => (
              <tr key={item.id} data-testid="order-item" data-sku={item.sku}>
                <td>
                  {item.productTitle}
                  <div className="product-meta">{item.variantName}</div>
                </td>
                <td className="num">{item.quantity}</td>
                <td className="num">{formatMoney(item.lineTotalCents, order.currency)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="summary" style={{ marginTop: 24 }}>
        <div className="summary-row">
          <span>Subtotal</span>
          <span>{formatMoney(order.subtotalCents, order.currency)}</span>
        </div>
        <div className="summary-row">
          <span>Shipping</span>
          <span>
            {order.shippingCents === 0 ? 'Free' : formatMoney(order.shippingCents, order.currency)}
          </span>
        </div>
        <div className="summary-row">
          <span>Tax</span>
          <span>{formatMoney(order.taxCents, order.currency)}</span>
        </div>
        <div className="summary-row total">
          <span>Total</span>
          <span data-testid="order-total">{formatMoney(order.totalCents, order.currency)}</span>
        </div>
      </div>

      <div className="card" style={{ marginTop: 24 }}>
        <h2 className="summary-title">Shipping to</h2>
        <p>
          {order.shippingAddress.name}
          <br />
          {order.shippingAddress.line1}
          <br />
          {order.shippingAddress.city} {order.shippingAddress.postalCode}
          <br />
          {countryName(order.shippingAddress.country)}
        </p>
      </div>

      <div className="row" style={{ marginTop: 24 }}>
        <Link href="/products" className="btn">
          Keep shopping
        </Link>
        {session?.user?.role === 'ADMIN' && (
          <Link href="/admin/orders" className="btn">
            All orders in the console
          </Link>
        )}
      </div>
    </main>
  );
}
