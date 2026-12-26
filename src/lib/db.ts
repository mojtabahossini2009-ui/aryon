
import { Pool, type PoolClient } from "pg";

declare global {
  // eslint-disable-next-line no-var
  var aryOnPgPool: Pool | undefined;
}

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error(
    "DATABASE_URL is not configured. Add it to .env.local."
  );
}

export const db =
  global.aryOnPgPool ??
  new Pool({
    connectionString,
    max: 5,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
    ssl:
      process.env.DATABASE_SSL === "true"
        ? { rejectUnauthorized: true }
        : undefined,
  });

if (process.env.NODE_ENV !== "production") {
  global.aryOnPgPool = db;
}

/**
 * Runs database operations inside a transaction
 * with a transaction-local authenticated user context.
 *
 * The userId must come from the verified server-side session,
 * never directly from client input.
 */
export async function withUserDb<T>(
  userId: string,
  operation: (client: PoolClient) => Promise<T>
): Promise<T> {
  if (!userId || typeof userId !== "string") {
    throw new Error("A valid authenticated user ID is required.");
  }

  const client = await db.connect();

  try {
    await client.query("BEGIN");

    await client.query(
      "SELECT set_config('app.user_id', $1, true)",
      [userId]
    );

    const result = await operation(client);

    await client.query("COMMIT");

    return result;
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch {
      // Preserve the original operation error.
    }

    throw error;
  } finally {
    client.release();
  }
}
