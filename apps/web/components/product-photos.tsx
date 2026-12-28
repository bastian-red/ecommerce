'use client';

import type { Product, ProductImage } from '@shop/shared';
import { useRef, useState, useTransition } from 'react';
import { adminAddImage, adminDeleteImage } from '../app/actions';
import { MAX_PHOTO_BYTES, PHOTO_TOO_LARGE, PHOTO_TYPES } from '../lib/photo';
import { keepFields } from '../lib/submit-form';

export function ProductPhotos({ product }: { product: Product }) {
  const [error, setError] = useState<string | null>(null);
  const [added, setAdded] = useState(false);
  const [pending, startTransition] = useTransition();
  const form = useRef<HTMLFormElement>(null);

  function submit(formData: FormData) {
    setAdded(false);
    // Refused here first: over the limit the upload is cut before the API can say why.
    const file = formData.get('file');
    if (file instanceof File && file.size > MAX_PHOTO_BYTES) {
      setError(PHOTO_TOO_LARGE);
      return;
    }
    setError(null);
    startTransition(async () => {
      const result = await adminAddImage(product.id, formData).catch(() => ({
        error: 'The photo did not arrive. Try again.',
      }));
      if (result.error) {
        setError(result.error);
        return;
      }
      form.current?.reset();
      setAdded(true);
    });
  }

  return (
    <section>
      <h2>Photos</h2>
      {product.images.length === 0 ? (
        <p className="empty">No photos yet. The shop shows the first two letters of the title.</p>
      ) : (
        <>
          <p className="small">
            The first photo is the one shoppers see in the lists and the cart.
          </p>
          <ul className="photo-list">
            {product.images.map((image, index) => (
              <Photo key={image.id} product={product} image={image} number={index + 1} />
            ))}
          </ul>
        </>
      )}
      <form ref={form} className="card" action={submit} onSubmit={keepFields(submit)}>
        <h3 className="card-title">Add a photo</h3>
        <label htmlFor="photo-file">Photo</label>
        <input
          id="photo-file"
          name="file"
          type="file"
          accept={PHOTO_TYPES}
          required
          aria-describedby="photo-hint"
        />
        <span className="field-hint" id="photo-hint">
          JPEG, PNG, WebP or AVIF, up to 8 MB.
        </span>
        <label htmlFor="photo-alt">What it shows</label>
        <input
          id="photo-alt"
          name="alt"
          maxLength={200}
          required
          placeholder="Kiln mug in ash, from the side"
          aria-describedby="photo-alt-hint"
        />
        <span className="field-hint" id="photo-alt-hint">
          Read aloud to shoppers who cannot see it.
        </span>
        <button
          type="submit"
          className="btn btn-primary"
          style={{ marginTop: 16 }}
          disabled={pending}
        >
          {pending ? 'Adding…' : 'Add photo'}
        </button>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <p className="small" role="status">
          {added && 'Added. It is in the shop now.'}
        </p>
      </form>
    </section>
  );
}

/** Removing asks again: the file is deleted with it. */
function Photo({
  product,
  image,
  number,
}: {
  product: Product;
  image: ProductImage;
  number: number;
}) {
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <li>
      <img src={image.url} alt={image.alt || `${product.title}, photo ${number}`} />
      {asking ? (
        <div role="group" aria-label={`Remove photo ${number}?`}>
          <p className="small">Remove this photo? The file is deleted.</p>
          <div className="row">
            <button type="button" className="btn" autoFocus onClick={() => setAsking(false)}>
              Keep it
            </button>
            <button
              type="button"
              className="btn"
              disabled={pending}
              onClick={() =>
                startTransition(async () => {
                  const result = await adminDeleteImage(product.id, image.id);
                  if (result.error) setError(result.error);
                })
              }
            >
              {pending ? 'Removing…' : 'Remove photo'}
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          className="btn"
          aria-label={`Remove photo ${number}`}
          onClick={() => setAsking(true)}
        >
          Remove
        </button>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </li>
  );
}
