'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { adminChangeStock } from '../app/actions';

/**
 * Restock and correct a variant's stock.
 *
 * The input is a delta, never an absolute count. Two admins setting "12" from
 * two tabs silently lose one edit; two admins adding "+5" and "+3" both land.
 * The API enforces the same thing, so this is the UI agreeing with the contract
 * rather than the UI being the rule.
 */
export function StockControls({ variantId, name }: { variantId: string; name: string }) {
  // Text, not a number: a number would turn an empty box into 0 and eat a lone minus.
  const [quantity, setQuantity] = useState('1');
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  function apply(kind: 'RESTOCK' | 'ADJUST') {
    setError(null);
    setSaved(false);
    const delta = Number(quantity);
    if (!Number.isInteger(delta) || delta === 0) {
      setError('Write how many units, as a whole number other than zero.');
      return;
    }
    // Restock used to drop the minus sign, so "-3" added three.
    if (kind === 'RESTOCK' && delta < 0) {
      setError('Restock only adds. Use Adjust to take units away.');
      return;
    }
    if (kind === 'ADJUST' && reason.trim() === '') {
      setError('Say why, so the ledger can explain this number later.');
      return;
    }
    startTransition(async () => {
      const result = await adminChangeStock(variantId, kind, delta, reason);
      if (result.error) setError(result.error);
      else {
        setReason('');
        setSaved(true);
        router.refresh();
      }
    });
  }

  return (
    <div>
      <div className="row">
        <input
          type="number"
          value={quantity}
          onChange={(event) => setQuantity(event.target.value)}
          style={{ width: 80 }}
          aria-label={`Quantity for ${name}`}
          data-testid={`stock-qty-${variantId}`}
        />
        <input
          type="text"
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          placeholder="Reason"
          style={{ width: 160 }}
          aria-label={`Reason for ${name}`}
          data-testid={`stock-reason-${variantId}`}
        />
        <button
          type="button"
          className="btn"
          onClick={() => apply('RESTOCK')}
          disabled={pending}
          aria-label={`Restock ${name}`}
          data-testid={`restock-${variantId}`}
        >
          Restock
        </button>
        <button
          type="button"
          className="btn"
          onClick={() => apply('ADJUST')}
          disabled={pending}
          aria-label={`Adjust ${name}`}
          data-testid={`adjust-${variantId}`}
        >
          Adjust
        </button>
        <span className="small muted" role="status">
          {saved ? 'Saved' : ''}
        </span>
      </div>
      {error && (
        <p className="error" role="alert" data-testid={`stock-error-${variantId}`}>
          {error}
        </p>
      )}
    </div>
  );
}
