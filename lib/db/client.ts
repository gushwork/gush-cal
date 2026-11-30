import { drizzle } from "drizzle-orm/d1";
import type { DrizzleD1Database } from "drizzle-orm/d1";
import { getDatabase } from "./d1";
import * as schema from "./schema";

export type AppDatabase = DrizzleD1Database<typeof schema>;

// One Drizzle wrapper per D1 binding object. The binding is only reachable inside a request,
// so the wrapper is made on first use there, never at import or build time.
const wrappers = new WeakMap<object, AppDatabase>();

export function getDb(): AppDatabase {
  const binding = getDatabase();
  let db = wrappers.get(binding);
  if (!db) {
    db = drizzle(binding, { schema });
    wrappers.set(binding, db);
  }
  return db;
}

/** @deprecated Prefer getDb() — kept for incremental migration */
export const db = new Proxy({} as AppDatabase, {
  get(_target, prop) {
    return Reflect.get(getDb(), prop);
  },
});
