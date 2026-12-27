import Link from 'next/link';
import { MessagePage } from '@/components/message-page';

export default function OrderNotFound() {
  return (
    <MessagePage title="We cannot show that order">
      <p className="muted">
        Open it from the link in your confirmation email, or sign in with the account that placed
        it.
      </p>
      <Link href="/login?next=/orders" className="btn btn-primary">
        Sign in
      </Link>
    </MessagePage>
  );
}
