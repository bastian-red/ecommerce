import jwt from 'jsonwebtoken';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  API_BASE_URL,
  cleanupProduct,
  createTestVariant,
  prisma,
  waitForApi,
  type TestVariant,
} from './helpers';

/** What an admin is told when the API refuses a request: a reason, never a 500. */

const SECRET = process.env.AUTH_SECRET ?? 'ci-secret-at-least-32-characters-long';
const authorization = `Bearer ${jwt.sign(
  { sub: randomUUID(), email: 'admin@example.com', role: 'ADMIN' },
  SECRET,
  { algorithm: 'HS256', expiresIn: '5m' },
)}`;

let product: TestVariant;

beforeAll(async () => {
  await waitForApi();
  product = await createTestVariant(1);
});

afterAll(async () => {
  await cleanupProduct(product.productId);
  await prisma.$disconnect();
});

function upload(form: FormData): Promise<Response> {
  return fetch(`${API_BASE_URL}/admin/products/${product.productId}/images`, {
    method: 'POST',
    headers: { authorization },
    body: form,
  });
}

describe('admin refusals', () => {
  it('refuses a file that is not the image it claims to be', async () => {
    const form = new FormData();
    form.append('file', new Blob(['<script>'], { type: 'image/webp' }), 'fake.webp');
    form.append('alt', 'fake');
    const response = await upload(form);
    expect(response.status).toBe(400);
    expect(((await response.json()) as { message: string }).message).toContain('not a valid');
  });

  it('refuses an upload without a file', async () => {
    const form = new FormData();
    form.append('alt', 'nothing');
    expect((await upload(form)).status).toBe(400);
  });

  it('reports a taken slug as a conflict', async () => {
    const { slug } = await prisma.product.findUniqueOrThrow({ where: { id: product.productId } });
    const response = await fetch(`${API_BASE_URL}/admin/products`, {
      method: 'POST',
      headers: { authorization, 'content-type': 'application/json' },
      body: JSON.stringify({ slug, title: 'Copy' }),
    });
    expect(response.status).toBe(409);
  });
});
