// The app's database on Gushwork Space (D1, SQLite), as the platform's Database page gives it.
import type { D1Database } from "@cloudflare/workers-types";

export function getDatabase(binding = "DB"): D1Database {
  const env = (globalThis as Record<symbol, Record<string, unknown> | undefined>)[Symbol.for("gushwork.env")];
  const db = env?.[binding];
  if (!db) {
    throw new Error(
      `Database ${binding} is not available here. It exists only in production and previews (not in custom environments), while the app runs on Gushwork Space, inside a request (not during the build).`,
    );
  }
  return db as D1Database;
}
