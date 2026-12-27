'use client';

import type { CheckoutError } from '@shop/shared';
import Link from 'next/link';
import { useState, useTransition } from 'react';
import { startCheckout } from '../app/actions';
import { keepFields } from '../lib/submit-form';

/**
 * The checkout form.
 *
 * `INSUFFICIENT_STOCK` comes back as structured detail rather than a string, so
 * the customer is told exactly which item ran out and how many are left. "An
 * error occurred" on a checkout page is a customer who leaves.
 */
export function CheckoutForm({
  defaultEmail,
  defaultName,
  total,
  countries,
}: {
  defaultEmail: string;
  defaultName: string;
  total: string;
  countries: Array<{ code: string; name: string }>;
}) {
  const [error, setError] = useState<string | null>(null);
  const [details, setDetails] = useState<CheckoutError['details']>([]);
  const [pending, startTransition] = useTransition();

  function submit(formData: FormData) {
    setError(null);
    setDetails([]);
    startTransition(async () => {
      // On success this never returns: the action redirects to the gateway.
      const result = await startCheckout(formData);
      if (result?.checkoutError) {
        setError(result.checkoutError.message);
        setDetails(result.checkoutError.details);
      } else if (result?.error) {
        setError(result.error);
      }
    });
  }

  return (
    <form action={submit} onSubmit={keepFields(submit)}>
      <label htmlFor="email">Email</label>
      <input
        id="email"
        name="email"
        type="email"
        required
        autoComplete="email"
        defaultValue={defaultEmail}
        aria-describedby="email-hint"
        data-testid="checkout-email"
      />
      <span className="field-hint" id="email-hint">
        Your confirmation goes here.
      </span>

      <label htmlFor="name">Full name</label>
      <input
        id="name"
        name="name"
        required
        autoComplete="name"
        defaultValue={defaultName}
        data-testid="checkout-name"
      />

      <label htmlFor="line1">Address</label>
      <input
        id="line1"
        name="line1"
        required
        autoComplete="street-address"
        data-testid="checkout-line1"
      />

      <div className="row">
        <div className="grow">
          <label htmlFor="city">City</label>
          <input
            id="city"
            name="city"
            required
            autoComplete="address-level2"
            data-testid="checkout-city"
          />
        </div>
        <div className="grow">
          <label htmlFor="postalCode">Postal code</label>
          <input
            id="postalCode"
            name="postalCode"
            required
            autoComplete="postal-code"
            data-testid="checkout-postal"
          />
        </div>
      </div>

      <label htmlFor="country">Country</label>
      <select
        id="country"
        name="country"
        required
        autoComplete="country"
        defaultValue=""
        data-testid="checkout-country"
      >
        <option value="" disabled>
          Choose a country
        </option>
        {countries.map((country) => (
          <option key={country.code} value={country.code}>
            {country.name}
          </option>
        ))}
      </select>

      <button
        type="submit"
        className="btn btn-primary"
        style={{ marginTop: 24, width: '100%' }}
        disabled={pending}
        data-testid="place-order"
      >
        {pending ? 'Holding your pieces…' : `Continue to pay ${total}`}
      </button>

      {error && (
        <p className="error" role="alert" data-testid="checkout-error">
          {error}
        </p>
      )}
      {details.length > 0 && (
        <ul className="error" data-testid="stock-details">
          {details.map((detail) => (
            <li key={detail.variantId}>
              {detail.productTitle} ({detail.variantName}): asked for {detail.requested},{' '}
              {detail.available} left
            </li>
          ))}
        </ul>
      )}
      {details.length > 0 && (
        <Link href="/cart" className="btn">
          Change your cart
        </Link>
      )}
    </form>
  );
}
