// Run database migrations during the Vercel build so the production
// database schema always matches the code. Without this step the live
// database stays empty and sign-in fails with "Table 'test.users'
// doesn't exist". Skips quietly when DATABASE_URL is not set (local builds).
//
// Statements that were already applied by an earlier partial run are
// skipped (table/column/index already exists), because MySQL DDL commits
// implicitly and a failed migration can leave earlier statements applied
// without a journal record.
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import mysql from "mysql2/promise";

const url = process.env.DATABASE_URL;
if (!url) {
  console.warn("[migrate] DATABASE_URL not set, skipping migrations.");
  process.exit(0);
}

const needsSsl =
  process.env.DATABASE_SSL === "true" || url.includes("tidbcloud.com");
const pool = mysql.createPool({
  uri: url,
  ...(needsSsl
    ? { ssl: { minVersion: "TLSv1.2", rejectUnauthorized: true } }
    : {}),
});

// Errors that mean "this statement was already applied earlier".
const ALREADY_APPLIED = new Set([
  "ER_TABLE_EXISTS_ERROR", // 1050 table already exists
  "ER_DUP_FIELDNAME", // 1060 duplicate column name
  "ER_DUP_KEYNAME", // 1061 duplicate key name
  "ER_CANT_DROP_FIELD_OR_KEY", // 1091 can't drop; check that it exists
  "ER_DUP_ENTRY", // 1062 duplicate entry (seed rows)
]);

try {
  console.log("[migrate] Applying database migrations...");
  await pool.query(
    "CREATE TABLE IF NOT EXISTS `__drizzle_migrations` (" +
      "`id` serial PRIMARY KEY, `hash` text NOT NULL, `created_at` bigint)",
  );
  const [rows] = await pool.query(
    "SELECT `created_at` FROM `__drizzle_migrations` ORDER BY `created_at` DESC LIMIT 1",
  );
  const lastApplied = rows.length ? Number(rows[0].created_at) : 0;

  const journal = JSON.parse(
    await readFile("./drizzle/meta/_journal.json", "utf8"),
  );
  let applied = 0;
  for (const entry of journal.entries) {
    if (entry.when <= lastApplied) continue;
    const sql = await readFile(`./drizzle/${entry.tag}.sql`, "utf8");
    const statements = sql
      .split("--> statement-breakpoint")
      .map((s) => s.trim())
      .filter(Boolean);
    for (const statement of statements) {
      try {
        await pool.query(statement);
      } catch (error) {
        if (ALREADY_APPLIED.has(error.code)) {
          console.warn(`[migrate] Skipping already-applied statement in ${entry.tag}: ${error.code}`);
          continue;
        }
        throw error;
      }
    }
    const hash = createHash("sha256").update(sql).digest("hex");
    await pool.query(
      "INSERT INTO `__drizzle_migrations` (`hash`, `created_at`) VALUES (?, ?)",
      [hash, entry.when],
    );
    applied += 1;
    console.log(`[migrate] Applied ${entry.tag}`);
  }
  console.log(`[migrate] Migrations applied successfully. (${applied} new)`);
} catch (error) {
  console.error("[migrate] Migration failed:", error);
  process.exitCode = 1;
} finally {
  await pool.end();
}
