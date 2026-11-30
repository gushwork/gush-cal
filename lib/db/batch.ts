import type { BatchItem, BatchResponse } from "drizzle-orm/batch";
import type { AppDatabase } from "./client";

/**
 * Runs the statements as one D1 batch: all of them or none. D1 has no interactive transactions,
 * so this replaces `db.transaction(...)`. A unit-test stand-in without `batch` runs them one
 * after another, as the old transaction helpers fell back to the plain connection.
 */
export async function runBatch<U extends BatchItem<"sqlite">, T extends Readonly<[U, ...U[]]>>(
  conn: AppDatabase,
  statements: T,
): Promise<BatchResponse<T>> {
  if (typeof (conn as { batch?: unknown }).batch === "function") {
    return conn.batch(statements);
  }
  const results: unknown[] = [];
  for (const statement of statements) {
    results.push(await statement);
  }
  return results as BatchResponse<T>;
}
