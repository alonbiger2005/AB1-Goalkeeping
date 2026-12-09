import "server-only";
import { db } from "@/db";
import { safeEqual } from "@/lib/crypto";

/** The one-time setup link carries ADMIN_SETUP_TOKEN (an environment variable, ≥ 24 characters). */
export function setupTokenValid(token: string): boolean {
  const expected = process.env.ADMIN_SETUP_TOKEN ?? "";
  return expected.length >= 24 && token.length > 0 && safeEqual(token, expected);
}

export async function adminExists(): Promise<boolean> {
  return Boolean(await db().query.adminUsers.findFirst({ columns: { id: true } }));
}
