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

  it('puts each new photo after the others, so the first stays the main one', async () => {
    const png = Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      Buffer.alloc(16),
    ]);
    const positions: number[] = [];
    for (const alt of ['front', 'back']) {
      const form = new FormData();
      form.append('file', new Blob([png], { type: 'image/png' }), `${alt}.png`);
      form.append('alt', alt);
      const response = await upload(form);
      expect(response.status).toBe(201);
      const image = (await response.json()) as { id: string; position: number };
      positions.push(image.position);
    }
    expect(positions).toEqual([0, 1]);

    const photos = await prisma.productImage.findMany({ where: { productId: product.productId } });
    for (const { id } of photos) {
      const removed = await fetch(`${API_BASE_URL}/admin/images/${id}`, {
        method: 'DELETE',
        headers: { authorization },
      });
      expect(removed.status).toBe(200);
    }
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

describe('admin summary', () => {
  it('counts every order, not the first page of them', async () => {
    const summary = async () =>
      (await (
        await fetch(`${API_BASE_URL}/admin/summary`, { headers: { authorization } })
      ).json()) as { awaitingFulfilment: number; revenueCents: number };
    const before = await summary();
    const email = `summary-${randomUUID()}@example.com`;
    await prisma.order.createMany({
      data: Array.from({ length: 101 }, () => ({
        number: `TEST-${randomUUID()}`,
        email,
        status: 'PAID' as const,
        subtotalCents: 100,
        taxCents: 0,
        shippingCents: 0,
        totalCents: 100,
        shippingName: 'A',
        shippingLine1: 'B',
        shippingCity: 'C',
        shippingPostalCode: 'D',
        shippingCountry: 'CL',
      })),
    });
    try {
      const after = await summary();
      expect(after.awaitingFulfilment - before.awaitingFulfilment).toBe(101);
      expect(after.revenueCents - before.revenueCents).toBe(10_100);
    } finally {
      await prisma.order.deleteMany({ where: { email } });
    }
  });
});
