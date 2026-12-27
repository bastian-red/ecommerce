'use client';

import { MessagePage } from '@/components/message-page';

export default function ShopError({ retry }: { retry: () => void }) {
  return (
    <MessagePage title="This page did not load">
      <p className="muted">Your cart is safe. It is usually fixed by trying again in a moment.</p>
      <button type="button" className="btn btn-primary" onClick={retry}>
        Try again
      </button>
    </MessagePage>
  );
}
