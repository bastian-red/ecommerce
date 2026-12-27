/** Sent after the cart changes, so the count in the nav does not wait for a navigation. */
export const CART_CHANGED = 'shop:cart-changed';

export function announceCartChange(): void {
  window.dispatchEvent(new Event(CART_CHANGED));
}
