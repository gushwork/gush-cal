import { defineConfig } from "drizzle-kit";

// The app's database is D1 (SQLite) on Gushwork Space. `npm run db:generate` writes a new SQL
// migration to migrations/ after a schema change; every deploy applies the ones the database
// hasn't had yet.
export default defineConfig({
  schema: "./lib/db/schema.ts",
  out: "./migrations",
  dialect: "sqlite",
});
