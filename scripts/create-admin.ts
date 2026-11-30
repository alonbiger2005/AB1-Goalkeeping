/**
 * Create or reset an admin account.
 *   ADMIN_EMAIL=... ADMIN_NAME=... npm run admin:create
 * The password is read interactively (or from ADMIN_PASSWORD for automation) and stored as a bcrypt hash.
 */
import { config } from "dotenv";
import bcrypt from "bcryptjs";
import { Pool } from "pg";
import readline from "node:readline/promises";

config({ path: ".env.local" });
config();

async function main() {
  const email = (process.env.ADMIN_EMAIL ?? "").trim().toLowerCase();
  const name = process.env.ADMIN_NAME ?? "Admin";
  if (!email) throw new Error("Set ADMIN_EMAIL");
  let password = process.env.ADMIN_PASSWORD;
  if (!password) {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    password = await rl.question(`Password for ${email} (min 12 chars, letters + numbers): `);
    rl.close();
  }
  if (password.length < 12 || !/[a-zA-Z]/.test(password) || !/\d/.test(password)) throw new Error("Password too weak");
  const url = process.env.DATABASE_URL!;
  const pool = new Pool({ connectionString: url, ssl: /localhost|127\.0\.0\.1/.test(url) ? undefined : { rejectUnauthorized: false } });
  const hash = await bcrypt.hash(password, 12);
  await pool.query(
    `INSERT INTO admin_users (email, name, password_hash, role) VALUES ($1, $2, $3, 'owner')
     ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash, name = EXCLUDED.name`,
    [email, name, hash],
  );
  console.log(`Admin account ready for ${email}`);
  await pool.end();
}
main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
