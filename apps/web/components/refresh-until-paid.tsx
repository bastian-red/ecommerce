'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

const EVERY_MS = 2_000;
const TRIES = 15;

/**
 * The gateway tells the API about a payment on its own schedule, so the shopper can be
 * back here first. This asks again for half a minute, then says what to do.
 */
export function RefreshUntilPaid() {
  const router = useRouter();
  const [tries, setTries] = useState(0);

  useEffect(() => {
    if (tries >= TRIES) return;
    const timer = setTimeout(() => {
      router.refresh();
      setTries(tries + 1);
    }, EVERY_MS);
    return () => clearTimeout(timer);
  }, [tries, router]);

  return (
    <p className="notice" role="status" data-testid="awaiting-webhook">
      {tries < TRIES
        ? 'Confirming your payment. This page updates by itself.'
        : 'Your payment is taking longer than usual to confirm. You do not need to pay again: we will email you when it lands.'}
    </p>
  );
}
