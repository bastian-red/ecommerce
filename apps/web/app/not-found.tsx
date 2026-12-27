import Link from 'next/link';
import { MessagePage } from '@/components/message-page';
import { Nav } from '@/components/nav';

export default function NotFound() {
  return (
    <>
      <Nav />
      <MessagePage title="There is nothing at this address">
        <p className="muted">The link may be old, or the piece may no longer be for sale.</p>
        <Link href="/products" className="btn btn-primary">
          Browse the catalog
        </Link>
      </MessagePage>
    </>
  );
}
