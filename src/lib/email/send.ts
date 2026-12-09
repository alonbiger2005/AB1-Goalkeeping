import "server-only";
import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getSetting } from "@/lib/settings";

export type OutgoingEmail = {
  to: string;
  subject: string;
  html: string;
  text: string;
  template: string;
  bookingId?: string | null;
  replyTo?: string;
};

export type SendResult = { status: "sent" | "failed" | "skipped_no_provider"; id?: string; error?: string };

export function emailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
}

/**
 * Sends through Resend's REST API when configured. Never spoofs the founder's
 * personal address as the sender: EMAIL_FROM must be on a domain verified in
 * Resend; the founder's address is used as Reply-To. Every attempt is logged
 * in `email_log` and visible in the admin dashboard.
 */
export async function sendEmail(msg: OutgoingEmail): Promise<SendResult> {
  let result: SendResult;
  if (!msg.to) {
    result = { status: "failed", error: "No recipient address configured" };
  } else if (!emailConfigured()) {
    result = { status: "skipped_no_provider", error: "Email provider not configured (RESEND_API_KEY / EMAIL_FROM)" };
  } else {
    result = await sendViaResend(msg);
  }
  try {
    await db()
      .insert(schema.emailLog)
      .values({
        toAddress: msg.to || "(not configured)",
        subject: msg.subject,
        template: msg.template,
        status: result.status,
        providerId: result.id ?? null,
        error: result.error ?? null,
        bookingId: msg.bookingId ?? null,
      });
  } catch (e) {
    console.error("[email] failed to write email log", e);
  }
  if (result.status !== "sent") console.warn(`[email] ${msg.template} → ${result.status}: ${result.error ?? ""}`);
  return result;
}

async function sendViaResend(msg: OutgoingEmail, attempt = 1): Promise<SendResult> {
  const base = process.env.RESEND_API_BASE ?? "https://api.resend.com";
  try {
    const res = await fetch(`${base}/emails`, {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM,
        to: [msg.to],
        subject: msg.subject,
        html: msg.html,
        text: msg.text,
        reply_to: msg.replyTo ?? process.env.EMAIL_REPLY_TO ?? undefined,
      }),
    });
    if (res.ok) {
      const data = (await res.json()) as { id?: string };
      return { status: "sent", id: data.id };
    }
    const body = await res.text();
    if ((res.status === 429 || res.status >= 500) && attempt < 3) {
      await new Promise((r) => setTimeout(r, 400 * attempt));
      return sendViaResend(msg, attempt + 1);
    }
    return { status: "failed", error: `Resend ${res.status}: ${body.slice(0, 300)}` };
  } catch (e) {
    if (attempt < 3) return sendViaResend(msg, attempt + 1);
    return { status: "failed", error: e instanceof Error ? e.message : String(e) };
  }
}

/** Where founder notifications go: ADMIN_NOTIFY_EMAIL, else the public contact email, else the
 * owner's sign-in email (so a freshly set-up site still notifies the coach). */
export async function adminNotifyAddress(): Promise<string> {
  if (process.env.ADMIN_NOTIFY_EMAIL) return process.env.ADMIN_NOTIFY_EMAIL;
  const contact = (await getSetting("profile")).email;
  if (contact) return contact;
  const owner = await db().query.adminUsers.findFirst({ where: eq(schema.adminUsers.role, "owner"), orderBy: asc(schema.adminUsers.createdAt) });
  return owner?.email ?? "";
}
