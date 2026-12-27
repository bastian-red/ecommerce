import Link from 'next/link';

export default function AdminNotFound() {
  return (
    <>
      <h1>That product does not exist</h1>
      <Link href="/admin/products" className="btn">
        All products
      </Link>
    </>
  );
}
