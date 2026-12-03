// Applies pending SQL migrations to the hosted database before each build.
// Locally (no DATABASE_URL) the app migrates its embedded Postgres on boot.
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { migrate } from "drizzle-orm/neon-http/migrator";

const url = process.env.DATABASE_URL;
if (!url) {
  console.log("migrate: no DATABASE_URL, skipping");
  process.exit(0);
}

await migrate(drizzle(neon(url)), { migrationsFolder: "drizzle" });
console.log("migrate: database is up to date");
