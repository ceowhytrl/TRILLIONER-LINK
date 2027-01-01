// Run database migrations during the Vercel build so the production
// database schema always matches the code. Without this step the live
// database stays empty and sign-in fails with "Table 'test.users'
// doesn't exist". Skips quietly when DATABASE_URL is not set (local builds).
import mysql from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import { migrate } from "drizzle-orm/mysql2/migrator";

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

try {
  console.log("[migrate] Applying database migrations...");
  await migrate(drizzle(pool), { migrationsFolder: "./drizzle" });
  console.log("[migrate] Migrations applied successfully.");
} finally {
  await pool.end();
}
