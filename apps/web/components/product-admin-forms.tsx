'use client';

import type { Category, Product } from '@shop/shared';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useRef, useState, useTransition } from 'react';
import { adminCreateProduct, adminCreateVariant, adminUpdateProductStatus } from '../app/actions';
import { slugify } from '../lib/slug';
import { keepFields } from '../lib/submit-form';

export function CreateProductForm({ categories }: { categories: Category[] }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [created, setCreated] = useState<{ id: string; title: string } | null>(null);
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const router = useRouter();

  function submit(formData: FormData) {
    setError(null);
    setCreated(null);
    startTransition(async () => {
      const result = await adminCreateProduct(formData);
      if (result.error) {
        setError(result.error);
        return;
      }
      setCreated(result.created ?? null);
      form.current?.reset();
      setSlug('');
      setSlugTouched(false);
      router.refresh();
    });
  }

  return (
    <form ref={form} className="card" action={submit} onSubmit={keepFields(submit)}>
      <h2 className="card-title">New product</h2>
      <label htmlFor="title">Title</label>
      <input
        id="title"
        name="title"
        required
        onChange={(event) => {
          if (!slugTouched) setSlug(slugify(event.target.value));
        }}
        data-testid="product-title-input"
      />
      <label htmlFor="slug">Slug</label>
      <input
        id="slug"
        name="slug"
        required
        value={slug}
        onChange={(event) => {
          setSlug(event.target.value);
          setSlugTouched(true);
        }}
        aria-describedby="slug-hint"
        data-testid="product-slug-input"
      />
      <span className="field-hint" id="slug-hint">
        The address of its page: /products/{slug || 'kiln-mug'}
      </span>
      <label htmlFor="description">Description</label>
      <textarea
        id="description"
        name="description"
        rows={3}
        data-testid="product-description-input"
      />
      <label htmlFor="categoryId">Category</label>
      <select id="categoryId" name="categoryId" defaultValue="">
        <option value="">None</option>
        {categories.map((category) => (
          <option key={category.id} value={category.id}>
            {category.name}
          </option>
        ))}
      </select>
      <label htmlFor="status">Status</label>
      {/* Draft by default: a product with no variants and no price should never
          be one careless click away from the storefront. */}
      <select id="status" name="status" defaultValue="DRAFT" data-testid="product-status-input">
        <option value="DRAFT">Draft</option>
        <option value="ACTIVE">Active</option>
      </select>
      <button
        type="submit"
        className="btn btn-primary"
        style={{ marginTop: 16 }}
        disabled={pending}
        data-testid="create-product"
      >
        {pending ? 'Creating…' : 'Create product'}
      </button>
      {error && (
        <p className="error" role="alert" data-testid="create-product-error">
          {error}
        </p>
      )}
      <p className="small" role="status" data-testid="product-created">
        {created && (
          <>
            Created {created.title}. It needs a variant before anyone can buy it:{' '}
            <Link href={`/admin/products/${created.id}`}>add one</Link>.
          </>
        )}
      </p>
    </form>
  );
}

export function CreateVariantForm({ product }: { product: Product }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const form = useRef<HTMLFormElement>(null);
  const router = useRouter();

  function submit(formData: FormData) {
    setError(null);
    startTransition(async () => {
      const result = await adminCreateVariant(product.id, formData);
      if (result.error) {
        setError(result.error);
        return;
      }
      form.current?.reset();
      router.refresh();
    });
  }

  return (
    <form ref={form} className="card" action={submit} onSubmit={keepFields(submit)}>
      <h2 className="card-title">Add a variant</h2>
      <label htmlFor={`sku-${product.id}`}>SKU</label>
      <input
        id={`sku-${product.id}`}
        name="sku"
        required
        style={{ textTransform: 'uppercase' }}
        data-testid="variant-sku-input"
      />
      <label htmlFor={`name-${product.id}`}>Name</label>
      <input id={`name-${product.id}`} name="name" required data-testid="variant-name-input" />
      <label htmlFor={`price-${product.id}`}>Price (USD)</label>
      <input
        id={`price-${product.id}`}
        name="price"
        inputMode="decimal"
        placeholder="42.50"
        required
        data-testid="variant-price-input"
      />
      <label htmlFor={`stock-${product.id}`}>Initial stock</label>
      <input
        id={`stock-${product.id}`}
        name="stockOnHand"
        type="number"
        min={0}
        defaultValue={0}
        data-testid="variant-stock-input"
      />
      <button
        type="submit"
        className="btn btn-primary"
        style={{ marginTop: 16 }}
        disabled={pending}
        data-testid="create-variant"
      >
        {pending ? 'Adding…' : 'Add variant'}
      </button>
      {error && (
        <p className="error" role="alert" data-testid="create-variant-error">
          {error}
        </p>
      )}
    </form>
  );
}

export function StatusSelect({ product }: { product: Product }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  return (
    <div className="status-select">
      <select
        value={product.status}
        disabled={pending}
        // One select per row, so a visible <label> would repeat "Status" down the
        // whole table. The name has to say which product it belongs to anyway:
        // "Status" alone tells a screen-reader user nothing about which of eight
        // rows they are on. The axe baseline flagged all eight as unnamed.
        aria-label={`Status for ${product.title}`}
        data-testid={`status-${product.slug}`}
        onChange={(event) => {
          const status = event.target.value as 'DRAFT' | 'ACTIVE' | 'ARCHIVED';
          startTransition(async () => {
            const result = await adminUpdateProductStatus(product.id, status);
            setError(result.error ?? null);
            router.refresh();
          });
        }}
      >
        <option value="DRAFT">Draft</option>
        <option value="ACTIVE">Active</option>
        <option value="ARCHIVED">Archived</option>
      </select>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
