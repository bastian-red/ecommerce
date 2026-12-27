import { formatMoney, type Product } from '@shop/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AddToCart } from '@/components/add-to-cart';
import { ApiError, cachedApiFetch } from '@/lib/api';

// ISR again, tagged so an admin edit invalidates exactly this page's data.
export const revalidate = 60;

async function loadProduct(slug: string): Promise<Product | null> {
  try {
    return await cachedApiFetch<Product>(`/products/${slug}`, ['catalog', `product:${slug}`]);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = await loadProduct(slug);
  if (!product) return { title: 'Not found' };
  return {
    title: product.title,
    // Truncated rather than passed whole: a description meta tag with 5000
    // characters in it is worse than none.
    description: product.description.slice(0, 160),
  };
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = await loadProduct(slug);
  if (!product) notFound();

  const image = product.images[0];

  return (
    <main className="container-wide">
      {/* Gallery left, buy panel right and sticky. On a long description the
          "Add to cart" button would otherwise scroll off, and a shopper who has
          decided should never have to scroll back up to act on it. */}
      <div className="product-detail">
        <div className="gallery">
          {image ? (
            <img src={image.url} alt={image.alt || product.title} />
          ) : (
            <div className="product-thumb">
              <span className="placeholder" aria-hidden="true">
                {product.title.slice(0, 2)}
              </span>
            </div>
          )}
        </div>

        <div className="buy-panel">
          <div>
            <h1 data-testid="product-title">{product.title}</h1>
            {product.category && (
              <Link className="muted small" href={`/products?category=${product.category.slug}`}>
                {product.category.name}
              </Link>
            )}
            <p className="price" data-testid="product-price">
              {product.variants.length > 0
                ? formatMoney(product.fromPriceCents)
                : 'Not on sale yet'}
            </p>
          </div>
          <p className="muted">{product.description}</p>
          {product.variants.length > 0 && (
            <AddToCart variants={product.variants} slug={product.slug} />
          )}
        </div>
      </div>
    </main>
  );
}
