import type { OrderStatus } from '@shop/shared';

/** One wording and one badge per status, for the shopper and the console alike. */
export const ORDER_STATUS: Record<OrderStatus, { label: string; badge: string }> = {
  PENDING: { label: 'Awaiting payment', badge: 'badge-pending' },
  PAID: { label: 'Paid', badge: 'badge-paid' },
  FULFILLED: { label: 'Shipped', badge: 'badge-fulfilled' },
  CANCELLED: { label: 'Cancelled', badge: 'badge-cancelled' },
  EXPIRED: { label: 'Expired', badge: 'badge-expired' },
};
