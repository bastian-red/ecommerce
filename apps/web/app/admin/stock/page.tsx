import type { AdminStockView } from '@shop/shared';
import Link from 'next/link';
import { StockControls } from '../../../components/stock-controls';
import { apiFetch } from '../../../lib/api';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Stock' };

export default async function AdminStockPage() {
  const stock = await apiFetch<AdminStockView[]>('/admin/stock');

  return (
    <>
      <h1>Stock</h1>
      <p className="muted">
        On hand is physical inventory. Reserved is the part of it promised to open orders. Available
        is what a new order can still claim. Restock adds units that arrived. Adjust corrects a
        count, up or down (-2), and asks why. Select a SKU to see every movement behind its number.
      </p>
      <div className="table-wrap" role="region" aria-label="Stock" tabIndex={0}>
        <table className="stack-table">
          <thead>
            <tr>
              <th>Product</th>
              <th>SKU</th>
              <th className="num">On hand</th>
              <th className="num">Reserved</th>
              <th className="num">Available</th>
              <th>Change</th>
            </tr>
          </thead>
          <tbody>
            {stock.map((row) => (
              <tr key={row.variantId} data-testid="stock-row" data-sku={row.sku}>
                <td>
                  {row.productTitle} <span className="muted">{row.variantName}</span>
                </td>
                <td className="mono" data-label="SKU">
                  <Link href={`/admin/ledger?variantId=${row.variantId}`}>{row.sku}</Link>
                </td>
                <td className="num" data-label="On hand" data-testid={`onhand-${row.sku}`}>
                  {row.stockOnHand}
                </td>
                <td className="num" data-label="Reserved" data-testid={`reserved-${row.sku}`}>
                  {row.stockReserved}
                </td>
                <td className="num" data-label="Available" data-testid={`available-${row.sku}`}>
                  {row.availableStock}
                </td>
                <td>
                  <StockControls
                    variantId={row.variantId}
                    name={`${row.productTitle}, ${row.variantName}`}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
