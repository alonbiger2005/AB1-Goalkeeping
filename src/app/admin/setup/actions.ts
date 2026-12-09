"use server";

import { redirect } from "next/navigation";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { createSession } from "@/lib/auth/session";
import { hashPassword, passwordProblems } from "@/lib/auth/password";
import { setupTokenValid } from "@/lib/auth/setup";
import { rateLimit } from "@/lib/rate-limit";
import { clientIp } from "@/lib/request";

export type SetupState = { ok: boolean; message: string } | null;

/** One-time creation of the owner account. Works only with the ADMIN_SETUP_TOKEN and only while no admin exists. */
export async function createOwnerAction(_prev: SetupState, fd: FormData): Promise<SetupState> {
  const token = String(fd.get("token") ?? "");
  const name = String(fd.get("name") ?? "").trim().slice(0, 80);
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const password = String(fd.get("password") ?? "");
  const confirm = String(fd.get("confirm") ?? "");
  if (!(await rateLimit(`setup:${await clientIp()}`, 10, 15 * 60))) return { ok: false, message: "Too many attempts. Please wait 15 minutes." };
  if (!setupTokenValid(token)) return { ok: false, message: "This setup link isn't valid." };
  if (!name) return { ok: false, message: "Enter your name." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, message: "Enter a valid email address." };
  const weak = passwordProblems(password);
  if (weak) return { ok: false, message: weak };
  if (password !== confirm) return { ok: false, message: "The two passwords don't match." };
  const hash = await hashPassword(password);
  // Insert only if no admin exists yet (single statement, so two submits can't both succeed).
  const rows = await db().execute(sql`
    INSERT INTO admin_users (email, name, password_hash, role)
    SELECT ${email}, ${name}, ${hash}, 'owner'
    WHERE NOT EXISTS (SELECT 1 FROM admin_users)
    RETURNING id`);
  const id = (rows.rows?.[0] as { id?: string } | undefined)?.id;
  if (!id) return { ok: false, message: "The coach account already exists. Sign in instead." };
  await createSession({ id, email, name, role: "owner" });
  redirect("/admin");
}
