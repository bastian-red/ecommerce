'use client';

import { useEffect } from 'react';
import { clearCart } from '../app/actions';
import { announceCartChange } from '../lib/cart-event';

/**
 * Empty the cart once an order is confirmed paid.
 *
 * The cart cannot be cleared when checkout starts: the customer may cancel at
 * the gateway, and losing their basket at that point loses the sale. It cannot
 * be cleared by the webhook either, because a webhook knows about an order, not
 * about the browser's cart cookie.
 *
 * The confirmation page is the one moment both facts are in the same place: the
 * order is PAID and the caller holds the cart cookie. So it happens here, once,
 * on mount.
 */
export function ClearCartOnPaid() {
  useEffect(() => {
    // A reload or a trip through the history must not empty the next cart too. The state is
    // null so that the router takes the new address: it would write the old one back
    // when the action below returns.
    const url = new URL(window.location.href);
    url.searchParams.delete('paid');
    window.history.replaceState(null, '', url);
    void clearCart().then(announceCartChange);
  }, []);
  return null;
}
