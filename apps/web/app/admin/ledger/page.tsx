import type { AdminStockView, StockLedgerEntry, StockMovementKind } from '@shop/shared';
import Link from 'next/link';
import { apiFetch } from '../../../lib/api';
import { stampLabel } from '../../../lib/dates';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Stock ledger' };

/** The most rows the API sends. A longer history is cut, and the page has to say so. */
const LIMIT = 100;

const MOVEMENT: Record<StockMovementKind, string> = {
  RESERVE: 'Reserved',
  RELEASE: 'Released',
  FULFILL: 'Sold',
  RESTOCK: 'Restocked',
  ADJUST: 'Adjusted',
};

function delta(value: number): { text: string; className: string } {
  if (value === 0) return { text: '0', className: 'muted' };
  return {
    text: value > 0 ? `+${value}` : String(value),
    className: value > 0 ? 'delta-pos' : 'delta-neg',
  };
}

export default async function AdminLedgerPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { variantId } = await searchParams;
  const stock =
    typeof variantId === 'string' ? await apiFetch<AdminStockView[]>('/admin/stock') : [];
  const variant = stock.find((row) => row.variantId === variantId);
  const entries = await apiFetch<StockLedgerEntry[]>(
    variant ? `/admin/ledger?variantId=${variant.variantId}` : '/admin/ledger',
  );

  return (
    <>
      {variant ? (
        <>
          <h1>
            Why {variant.sku} has {variant.stockOnHand} on hand
          </h1>
          <p className="muted" data-testid="ledger-variant">
            {variant.productTitle}, {variant.variantName}: {variant.stockOnHand} on hand,{' '}
            {variant.stockReserved} reserved, {variant.availableStock} available.{' '}
            {entries.length < LIMIT && 'The rows below add up to those numbers.'}
          </p>
          <p>
            <Link href="/admin/ledger">Show every SKU</Link>
          </p>
        </>
      ) : (
        <>
          <h1>Stock ledger</h1>
          <p className="muted">
            One row per movement, never edited. Select a SKU to see only its rows, which add up to
            its stock.
          </p>
        </>
      )}
      {entries.length === 0 ? (
        <p className="empty">
          No movements yet. Restocks, adjustments and orders write one row each.
        </p>
      ) : (
        <div className="table-wrap" role="region" aria-label="Stock movements" tabIndex={0}>
          <table className="stack-table">
            <thead>
              <tr>
                <th>When (UTC)</th>
                <th>SKU</th>
                <th>Movement</th>
                <th className="num">On hand</th>
                <th className="num">Reserved</th>
                <th>Order</th>
                <th>Reason</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry) => {
                const onHand = delta(entry.onHandDelta);
                const reserved = delta(entry.reservedDelta);
                return (
                  <tr key={entry.id} data-testid="ledger-row" data-kind={entry.kind}>
                    <td className="mono">{stampLabel(entry.createdAt)}</td>
                    <td className="mono" data-label="SKU">
                      <Link href={`/admin/ledger?variantId=${entry.variantId}`}>{entry.sku}</Link>
                    </td>
                    <td data-label="Movement">
                      <span className="badge">{MOVEMENT[entry.kind]}</span>
                    </td>
                    <td className={`num ${onHand.className}`} data-label="On hand">
                      {onHand.text}
                    </td>
                    <td className={`num ${reserved.className}`} data-label="Reserved">
                      {reserved.text}
                    </td>
                    <td className="mono" data-label="Order">
                      {entry.orderId && entry.orderNumber ? (
                        <Link href={`/orders/${entry.orderId}`}>{entry.orderNumber}</Link>
                      ) : (
                        '-'
                      )}
                    </td>
                    <td className="muted" data-label="Reason">
                      {entry.reason || '-'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {entries.length === LIMIT && (
        <p className="muted" style={{ marginTop: 'var(--s-4)' }}>
          These are the latest {LIMIT} movements. Older ones are kept but not shown here.
        </p>
      )}
    </>
  );
}
