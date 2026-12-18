import "dotenv/config";
import { Pool } from "pg";
import { readFileSync } from "node:fs";

async function main() {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL!,
  });

  const sql = readFileSync(
    "drizzle/20261213151822_sloppy_thunderbolt/migration.sql",
    "utf8"
  );

  const statements = sql
    .split("--> statement-breakpoint")
    .map((s) => s.trim())
    .filter(Boolean);

  for (const stmt of statements) {
    try {
      await pool.query(stmt);
      console.log("OK :", stmt.split("\n")[0].slice(0, 70));
    } catch (err: any) {
      // Ignore "already exists" errors (local DB already has base schema).
      if (
        err.code === "42710" || // duplicate_object / duplicate_type
        err.code === "42P07" || // duplicate_table
        err.code === "42P01" || // duplicate_table (rename)
        err.code === "42P04" || // duplicate_database
        err.message.includes("already exists")
      ) {
        console.log("SKIP (déjà présent) :", stmt.split("\n")[0].slice(0, 70));
        continue;
      }
      console.error("ERREUR :", stmt.split("\n")[0].slice(0, 70));
      console.error(err.message);
    }
  }

  await pool.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
