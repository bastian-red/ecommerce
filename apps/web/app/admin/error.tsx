'use client';

/** Inside the console's layout, so the tabs stay reachable. */
export default function AdminError({ retry }: { retry: () => void }) {
  return (
    <>
      <h1>This page did not load</h1>
      <p className="muted">The API did not answer. Nothing was changed.</p>
      <button type="button" className="btn btn-primary" onClick={retry}>
        Try again
      </button>
    </>
  );
}
