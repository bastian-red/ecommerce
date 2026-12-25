import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/client';

export * from './generated/client';

/** How long a query waits for a free connection, or for Postgres to answer at all. */
const CONNECTION_TIMEOUT_MS = 10_000;

/**
 * What every PrismaClient in this repo is constructed with.
 *
 * The `pg` driver ignores `schema` and `connection_limit` in the URL, which Prisma's
 * own engine used to read, and waits for a connection forever by default.
 *
 * Behind a transaction-mode pooler set `connection_limit=1` on serverless hosts, or
 * a burst of instances exhausts it. The driver keeps no prepared statements, so
 * `pgbouncer=true` is no longer needed.
 */
export function prismaOptions(url = process.env.DATABASE_URL): { adapter: PrismaPg } {
  if (!url) throw new Error('DATABASE_URL is not set');
  const params = new URL(url).searchParams;
  const limit = Number(params.get('connection_limit'));
  return {
    adapter: new PrismaPg(
      {
        connectionString: url,
        connectionTimeoutMillis: CONNECTION_TIMEOUT_MS,
        // The adapter drops time zone offsets, so the session has to be in UTC.
        options: '-c TimeZone=UTC',
        ...(limit > 0 && { max: limit }),
      },
      { schema: params.get('schema') ?? undefined },
    ),
  };
}

/**
 * Prove Postgres answers, or throw a sentence that says why. `$connect()` is not
 * enough: with the `pg` driver it opens nothing and succeeds without a database.
 */
export async function pingDatabase(prisma: Pick<PrismaClient, '$queryRaw'>): Promise<void> {
  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch (err) {
    const { code, meta } = err as {
      code?: string;
      meta?: { driverAdapterError?: { cause?: { originalMessage?: string; kind?: string } } };
    };
    const cause = meta?.driverAdapterError?.cause;
    throw new Error(
      `Cannot reach Postgres: ${cause?.originalMessage ?? cause?.kind ?? code ?? String(err)}`,
      { cause: err },
    );
  }
}

/** Postgres SQLSTATEs we branch on. */
export const PG_CHECK_VIOLATION = '23514';
export const PG_UNIQUE_VIOLATION = '23505';
export const PG_FOREIGN_KEY_VIOLATION = '23503';

/**
 * Names of the invariants declared in the _stock_invariants migration. Code that
 * catches a constraint violation looks for these, not for the wording around them.
 */
export const VARIANT_STOCK_CONSTRAINT = 'variant_stock_non_negative';
export const ONE_SUCCEEDED_PAYMENT_INDEX = 'payments_one_succeeded_per_order';

/**
 * The Postgres error behind a Prisma one. Prisma reports its own code (P2002, P2010)
 * and keeps the driver's under `meta`. A bare `pg` error is read as it is.
 */
function pgError(err: unknown): { code?: string; message: string } {
  const e = err as {
    code?: string;
    message?: string;
    meta?: { driverAdapterError?: { cause?: { originalCode?: string; originalMessage?: string } } };
  } | null;
  const cause = e?.meta?.driverAdapterError?.cause;
  return {
    code: cause?.originalCode ?? e?.code,
    message: cause?.originalMessage ?? e?.message ?? '',
  };
}

/**
 * True when the error is the stock CHECK constraint firing — i.e. something tried
 * to drive a variant's stock negative or reserve more than exists. This is the
 * last line of defence; the conditional UPDATEs in InventoryService are supposed
 * to make it unreachable, so seeing it means there is a bug to fix, not a case to
 * swallow.
 */
export function isStockInvariantViolation(err: unknown): boolean {
  const e = pgError(err);
  return e.code === PG_CHECK_VIOLATION && e.message.includes(VARIANT_STOCK_CONSTRAINT);
}

/**
 * True when a second SUCCEEDED payment was attempted for an order that already
 * has one. Callers treat this as "already paid" and acknowledge the webhook.
 */
export function isDuplicateSucceededPayment(err: unknown): boolean {
  const e = pgError(err);
  return e.code === PG_UNIQUE_VIOLATION && e.message.includes(ONE_SUCCEEDED_PAYMENT_INDEX);
}

export function isUniqueViolation(err: unknown): boolean {
  return pgError(err).code === PG_UNIQUE_VIOLATION;
}

let client: PrismaClient | undefined;

/**
 * Memoized singleton. Next.js hot-reload and repeated worker imports would
 * otherwise open a new pool per module instance and exhaust Postgres.
 */
export function getPrisma(): PrismaClient {
  if (!client) client = new PrismaClient(prismaOptions());
  return client;
}
