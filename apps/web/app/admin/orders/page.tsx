import { formatMoney, orderStatusSchema, type OrderList } from '@shop/shared';
import Link from 'next/link';
import { FulfillButton } from '../../../components/fulfill-button';
import { apiFetch } from '../../../lib/api';
import { stampLabel } from '../../../lib/dates';
import { ORDER_STATUS } from '../../../lib/order-status';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Orders' };

const PER_PAGE = 50;

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const raw = await searchParams;
  // Parsed before it is used, so a mistyped address shows every order and not an error.
  const filter = orderStatusSchema.safeParse(raw.status).data;
  const page = Math.min(Math.max(Math.trunc(Number(raw.page)) || 1, 1), 1_000);

  const search = new URLSearchParams({ perPage: String(PER_PAGE), page: String(page) });
  if (filter) search.set('status', filter);
  const orders = await apiFetch<OrderList>(`/admin/orders?${search}`);

  const href = (target: { status?: string; page?: number }) => {
    const query = new URLSearchParams();
    if (target.status) query.set('status', target.status);
    if (target.page && target.page > 1) query.set('page', String(target.page));
    return query.size > 0 ? `/admin/orders?${query}` : '/admin/orders';
  };

  return (
    <>
      <div className="row between">
        <h1>Orders</h1>
        <nav className="row" aria-label="Filter by status">
          <Link href={href({})} className="chip" aria-current={filter ? undefined : 'page'}>
            All
          </Link>
          {orderStatusSchema.options.map((status) => (
            <Link
              key={status}
              href={href({ status })}
              className="chip"
              aria-current={filter === status ? 'page' : undefined}
            >
              {ORDER_STATUS[status].label}
            </Link>
          ))}
        </nav>
      </div>

      {orders.items.length === 0 ? (
        <p className="empty">
          {filter
            ? `No orders with the status "${ORDER_STATUS[filter].label}".`
            : 'No orders yet. They show up here as soon as somebody checks out.'}
        </p>
      ) : (
        <div className="table-wrap" role="region" aria-label="Orders" tabIndex={0}>
          <table className="stack-table">
            <thead>
              <tr>
                <th>Order</th>
                <th>Placed (UTC)</th>
                <th>Email</th>
                <th>Status</th>
                <th className="num">Items</th>
                <th className="num">Total</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {orders.items.map((order) => (
                <tr key={order.id} data-testid="admin-order-row" data-number={order.number}>
                  <td>
                    <Link href={`/orders/${order.id}`}>{order.number}</Link>
                  </td>
                  <td className="mono" data-label="Placed (UTC)">
                    {stampLabel(order.createdAt)}
                  </td>
                  <td className="mono" data-label="Email">
                    {order.email}
                  </td>
                  <td data-label="Status">
                    <span className={`badge ${ORDER_STATUS[order.status].badge}`}>
                      {ORDER_STATUS[order.status].label}
                    </span>
                  </td>
                  <td className="num" data-label="Items">
                    {order.items.reduce((sum, item) => sum + item.quantity, 0)}
                  </td>
                  <td className="num" data-label="Total">
                    {formatMoney(order.totalCents, order.currency)}
                  </td>
                  <td>
                    {/* Only a PAID order can be shipped. Anything else has either
                        not been paid for or is already closed. */}
                    {order.status === 'PAID' && (
                      <FulfillButton orderId={order.id} number={order.number} />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {orders.totalPages > 1 && (
        <nav className="row" style={{ marginTop: 'var(--s-4)' }} aria-label="Pages">
          {page > 1 && (
            <Link href={href({ status: filter, page: page - 1 })} className="btn">
              Newer
            </Link>
          )}
          <span className="muted">
            Page {page} of {orders.totalPages}, {orders.total} orders
          </span>
          {page < orders.totalPages && (
            <Link href={href({ status: filter, page: page + 1 })} className="btn">
              Older
            </Link>
          )}
        </nav>
      )}
    </>
  );
}
