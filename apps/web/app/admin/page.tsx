import { formatMoney, type AdminStockView, type AdminSummary } from '@shop/shared';
import Link from 'next/link';
import { apiFetch } from '../../lib/api';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Overview' };

export default async function AdminOverviewPage() {
  const [summary, stock] = await Promise.all([
    apiFetch<AdminSummary>('/admin/summary'),
    apiFetch<AdminStockView[]>('/admin/stock'),
  ]);

  // "Held" is stock promised to PENDING orders. It is the number that explains
  // why available is lower than on-hand, and the first thing to look at when a
  // customer reports an item as unavailable that the shelf says is in stock.
  const held = stock.reduce((sum, row) => sum + row.stockReserved, 0);
  const outOfStock = stock.filter((row) => row.availableStock === 0);

  return (
    <>
      <h1>Overview</h1>

      {/* A description list, not four cards with headings in them. These are
          label/value pairs, which is what <dl> is for, and it means a screen
          reader reads "Paid, to be shipped, 3" instead of announcing four
          same-level headings with orphaned numbers under them. */}
      <dl className="stats">
        <div className="stat">
          <dt>Paid, to be shipped</dt>
          <dd data-testid="stat-awaiting">{summary.awaitingFulfilment}</dd>
        </div>
        <div className="stat">
          <dt>Revenue (paid + shipped)</dt>
          <dd data-testid="stat-revenue">{formatMoney(summary.revenueCents)}</dd>
        </div>
        <div className="stat">
          <dt>Units held by open orders</dt>
          <dd data-testid="stat-held">{held}</dd>
        </div>
        <div className="stat">
          <dt>Variants out of stock</dt>
          <dd data-testid="stat-oos">{outOfStock.length}</dd>
        </div>
      </dl>

      {summary.awaitingFulfilment > 0 && (
        <p className="notice" data-testid="to-ship">
          <Link href="/admin/orders?status=PAID">
            {summary.awaitingFulfilment === 1
              ? '1 paid order is waiting to be shipped'
              : `${summary.awaitingFulfilment} paid orders are waiting to be shipped`}
          </Link>
        </p>
      )}

      <h2>Out of stock</h2>
      {outOfStock.length === 0 ? (
        <p className="empty">Everything is in stock</p>
      ) : (
        <div className="table-wrap" role="region" aria-label="Variants out of stock" tabIndex={0}>
          <table>
            <thead>
              <tr>
                <th>Product</th>
                <th>SKU</th>
                <th className="num">On hand</th>
                <th className="num">Reserved</th>
              </tr>
            </thead>
            <tbody>
              {outOfStock.map((row) => (
                <tr key={row.variantId}>
                  <td>
                    {row.productTitle} <span className="muted">{row.variantName}</span>
                  </td>
                  <td className="mono">
                    <Link href={`/admin/ledger?variantId=${row.variantId}`}>{row.sku}</Link>
                  </td>
                  <td className="num">{row.stockOnHand}</td>
                  <td className="num">{row.stockReserved}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="row" style={{ marginTop: 24 }}>
        <Link href="/admin/stock" className="btn">
          Manage stock
        </Link>
      </div>
    </>
  );
}
