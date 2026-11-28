import pg from "pg";

const { Client } = pg;
const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL is required to prepare the Quill auth schema.");
}

const connectionString = (() => {
  try {
    const url = new URL(databaseUrl);
    const sslmode = url.searchParams.get("sslmode");
    if (sslmode === "prefer" || sslmode === "require" || sslmode === "verify-ca") {
      url.searchParams.set("sslmode", "verify-full");
      return url.toString();
    }
  } catch {
    // Keep the original value so pg can report a useful connection error.
  }
  return databaseUrl;
})();

const client = new Client({ connectionString });

try {
  await client.connect();
  await client.query("BEGIN");

  // Safe, additive migration: preserve every existing user row.
  await client.query('ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "firebase_uid" text');
  await client.query('ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "phone" text');

  // A UNIQUE constraint allows multiple NULL values, which is correct for
  // existing accounts that have not linked a Firebase identity yet.
  await client.query(`
    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'users_firebase_uid_unique'
          AND conrelid = 'users'::regclass
      ) THEN
        ALTER TABLE "users"
          ADD CONSTRAINT "users_firebase_uid_unique" UNIQUE ("firebase_uid");
      END IF;
    END
    $$;
  `);

  await client.query("COMMIT");
  process.stdout.write("Quill auth schema is ready.\n");
} catch (error) {
  await client.query("ROLLBACK").catch(() => {});
  throw error;
} finally {
  await client.end();
}
