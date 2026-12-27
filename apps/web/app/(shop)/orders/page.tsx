import { formatMoney, type OrderList } from '@shop/shared';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { auth } from '@/auth';
import { signOutAction } from '@/app/auth-actions';
import { apiFetch } from '@/lib/api';
import { dayLabel } from '@/lib/dates';
import { ORDER_STATUS } from '@/lib/order-status';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Your orders' };

export default async function OrdersPage() {
  const session = await auth();
  // Guarded in the layout of the page rather than in middleware: middleware runs
  // on the edge without the session's database context, and one guard in one
  // place is easier to prove correct than two that must agree.
  if (!session?.user) redirect('/login?next=/orders');

  const orders = await apiFetch<OrderList>('/orders?perPage=50');

  return (
    <main className="container">
      <div className="row between">
        <h1>Your orders</h1>
        <form action={signOutAction} className="row">
          <span className="muted small">{session.user.email}</span>
          <button type="submit" className="btn btn-quiet">
            Sign out
          </button>
        </form>
      </div>
      {orders.items.length === 0 ? (
        <div className="empty">
          <p>You have not ordered anything yet.</p>
          <Link href="/products">Browse the catalog</Link>
        </div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Order</th>
                <th>Placed</th>
                <th>Status</th>
                <th className="num">Total</th>
              </tr>
            </thead>
            <tbody>
              {orders.items.map((order) => (
                <tr key={order.id} data-testid="order-row">
                  <td>
                    <Link href={`/orders/${order.id}`}>{order.number}</Link>
                  </td>
                  <td>{dayLabel(order.createdAt)}</td>
                  <td>
                    <span className={`badge ${ORDER_STATUS[order.status].badge}`}>
                      {ORDER_STATUS[order.status].label}
                    </span>
                  </td>
                  <td className="num">{formatMoney(order.totalCents, order.currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
