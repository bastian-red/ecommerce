import type { Product } from '@shop/shared';
import { notFound } from 'next/navigation';
import { CreateVariantForm, StatusSelect } from '../../../../components/product-admin-forms';
import { ProductPhotos } from '../../../../components/product-photos';
import { VariantRow } from '../../../../components/variant-row';
import { ApiError, apiFetch } from '../../../../lib/api';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Product' };

export default async function AdminProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  let product: Product;
  try {
    product = await apiFetch<Product>(`/admin/products/${id}`);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }

  return (
    <>
      <div className="row between">
        <h1>{product.title}</h1>
        <StatusSelect product={product} />
      </div>
      <p className="product-meta">
        {product.slug} · {product.category?.name ?? 'Uncategorised'}
      </p>

      <div className="shop-layout with-aside">
        <section>
          <h2 style={{ marginTop: 0 }}>Variants</h2>
          {product.variants.length === 0 ? (
            <p className="empty">No variants yet. A product with no variant cannot be bought.</p>
          ) : (
            <div className="table-wrap" role="region" aria-label="Variants" tabIndex={0}>
              <table>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>SKU</th>
                    <th className="num">Price</th>
                    <th className="num">Available</th>
                    <th>Change</th>
                  </tr>
                </thead>
                <tbody>
                  {product.variants.map((variant) => (
                    <VariantRow key={variant.id} productId={product.id} variant={variant} />
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <ProductPhotos product={product} />
        </section>
        <aside>
          <CreateVariantForm product={product} />
        </aside>
      </div>
    </>
  );
}
