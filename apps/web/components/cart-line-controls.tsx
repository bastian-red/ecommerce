'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { removeFromCart, setCartQuantity } from '../app/actions';
import { announceCartChange } from '../lib/cart-event';

/**
 * Quantity stepper for a cart line. Every change is a server round trip on
 * purpose: the price, the totals and the availability all live server-side, and
 * optimistically updating a total the server has not agreed to is how a cart
 * ends up showing a number the checkout then contradicts.
 */
export function CartLineControls({
  variantId,
  name,
  quantity,
  max,
}: {
  variantId: string;
  /** What the line is, so each button says which line it changes. */
  name: string;
  quantity: number;
  max: number;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  function change(next: number) {
    setError(null);
    startTransition(async () => {
      const result =
        next <= 0
          ? await removeFromCart(variantId)
          : await setCartQuantity(variantId, Math.min(next, Math.max(max, 1)));
      if (result.error) {
        setError(result.error);
        return;
      }
      announceCartChange();
      router.refresh();
    });
  }

  return (
    <div className="row">
      <div className="qty">
        <button
          type="button"
          className="btn"
          onClick={() => change(quantity - 1)}
          disabled={pending}
          aria-label={`Decrease quantity of ${name}`}
        >
          &minus;
        </button>
        <span className="value num" data-testid="line-quantity">
          {quantity}
        </span>
        <button
          type="button"
          className="btn"
          onClick={() => change(quantity + 1)}
          disabled={pending || quantity >= max}
          aria-label={`Increase quantity of ${name}`}
        >
          +
        </button>
      </div>
      <button
        type="button"
        className="btn btn-quiet"
        onClick={() => change(0)}
        disabled={pending}
        aria-label={`Remove ${name}`}
        data-testid="remove-line"
      >
        Remove
      </button>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
