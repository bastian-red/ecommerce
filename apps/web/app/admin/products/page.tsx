import { formatMoney, type Category, type Product } from '@shop/shared';
import Link from 'next/link';
import { CreateProductForm, StatusSelect } from '../../../components/product-admin-forms';
import { apiFetch, publicApiFetch } from '../../../lib/api';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Products' };

export default async function AdminProductsPage() {
  const [products, categories] = await Promise.all([
    apiFetch<Product[]>('/admin/products'),
    publicApiFetch<Category[]>('/categories'),
  ]);

  return (
    <>
      <h1>Products</h1>
      <div className="shop-layout with-aside">
        <section>
          <div className="table-wrap" role="region" aria-label="Products" tabIndex={0}>
            <table className="stack-table">
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Slug</th>
                  <th className="num">Variants</th>
                  <th className="num">From</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {products.map((product) => (
                  <tr key={product.id} data-testid="admin-product-row" data-slug={product.slug}>
                    <td>
                      <Link href={`/admin/products/${product.id}`}>{product.title}</Link>
                    </td>
                    <td className="mono" data-label="Slug">
                      {product.slug}
                    </td>
                    <td className="num" data-label="Variants">
                      {product.variants.length}
                    </td>
                    <td className="num" data-label="From">
                      {product.variants.length > 0 ? formatMoney(product.fromPriceCents) : '-'}
                    </td>
                    <td data-label="Status">
                      <StatusSelect product={product} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <aside>
          <CreateProductForm categories={categories} />
        </aside>
      </div>
    </>
  );
}
