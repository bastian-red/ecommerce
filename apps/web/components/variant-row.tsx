'use client';

import { formatMoney, type ProductVariant } from '@shop/shared';
import Link from 'next/link';
import { useEffect, useRef, useState, useTransition } from 'react';
import { adminUpdateVariant } from '../app/actions';
import { keepFields } from '../lib/submit-form';

/**
 * One variant, with its name and price open to change. Stock is not here: it only moves
 * through the ledger, so every change says why. Orders already placed keep their price.
 */
export function VariantRow({ productId, variant }: { productId: string; variant: ProductVariant }) {
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const priceRef = useRef<HTMLInputElement>(null);
  const editRef = useRef<HTMLButtonElement>(null);
  const wasEditing = useRef(false);
  const formId = `edit-${variant.id}`;

  useEffect(() => {
    if (editing) priceRef.current?.select();
    else if (wasEditing.current) editRef.current?.focus();
    wasEditing.current = editing;
  }, [editing]);

  function submit(formData: FormData) {
    startTransition(async () => {
      const result = await adminUpdateVariant(productId, variant.id, formData);
      setError(result.error ?? null);
      if (!result.error) setEditing(false);
    });
  }

  return (
    <tr data-testid="admin-variant-row" data-sku={variant.sku}>
      <td>
        {editing ? (
          <input
            form={formId}
            name="name"
            aria-label={`Name of ${variant.sku}`}
            defaultValue={variant.name}
            maxLength={120}
            required
          />
        ) : (
          variant.name
        )}
      </td>
      <td className="mono">
        <Link href={`/admin/ledger?variantId=${variant.id}`}>{variant.sku}</Link>
      </td>
      <td className="num">
        {editing ? (
          <input
            ref={priceRef}
            form={formId}
            name="price"
            aria-label={`Price of ${variant.sku} in USD`}
            inputMode="decimal"
            size={8}
            defaultValue={(variant.priceCents / 100).toFixed(2)}
            required
          />
        ) : (
          formatMoney(variant.priceCents)
        )}
      </td>
      <td className="num">{variant.availableStock}</td>
      <td>
        {editing ? (
          <form id={formId} className="row" action={submit} onSubmit={keepFields(submit)}>
            <button type="submit" className="btn btn-primary" disabled={pending}>
              {pending ? 'Saving…' : 'Save'}
            </button>
            <button
              type="button"
              className="btn"
              disabled={pending}
              onClick={() => {
                setError(null);
                setEditing(false);
              }}
            >
              Cancel
            </button>
          </form>
        ) : (
          <button
            ref={editRef}
            type="button"
            className="btn"
            aria-label={`Edit ${variant.sku}`}
            onClick={() => setEditing(true)}
          >
            Edit
          </button>
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </td>
    </tr>
  );
}
