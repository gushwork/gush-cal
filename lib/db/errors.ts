/**
 * True for a unique-constraint violation: D1/SQLite's "UNIQUE constraint failed: …", or Postgres's
 * code 23505. Drizzle wraps the driver's error, so the error's `cause` chain is checked too.
 */
export function isUniqueViolation(err: unknown): boolean {
  let current: unknown = err;
  for (let depth = 0; depth < 5 && current !== null && typeof current === "object"; depth++) {
    const { code, message } = current as { code?: unknown; message?: unknown };
    if (code === "23505") return true;
    if (typeof message === "string" && /UNIQUE constraint failed/i.test(message)) return true;
    current = (current as { cause?: unknown }).cause;
  }
  return false;
}
