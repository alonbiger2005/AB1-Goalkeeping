import "server-only";
import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getSetting } from "@/lib/settings";
import { gmailSender, sendViaGmail } from "@/lib/google/gmail";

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

function resendConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
}

/** How emails go out: the coach's own Gmail (via the Google connection), Resend, or not at all. */
export async function emailProvider(): Promise<{ kind: "gmail"; from: string } | { kind: "resend"; from: string } | null> {
  const gmail = await gmailSender();
  if (gmail) return { kind: "gmail", from: gmail };
  if (resendConfigured()) return { kind: "resend", from: process.env.EMAIL_FROM! };
  return null;
}

export async function emailConfigured(): Promise<boolean> {
  return (await emailProvider()) !== null;
}

/**
 * Sends from the coach's own Gmail when the Google connection allows it (the
 * message really comes from their address, sent by Gmail itself); otherwise
 * through Resend from a verified domain. Every attempt is logged in
 * `email_log` and visible in the admin dashboard.
 */
export async function sendEmail(msg: OutgoingEmail): Promise<SendResult> {
  let result: SendResult;
  const provider = msg.to ? await emailProvider() : null;
  if (!msg.to) {
    result = { status: "failed", error: "No recipient address configured" };
  } else if (provider?.kind === "gmail") {
    try {
      const fromName = (await getSetting("profile")).name || "AB1 Goalkeeping";
      const sent = await sendViaGmail({ fromName, to: msg.to, subject: msg.subject, text: msg.text, html: msg.html, replyTo: msg.replyTo });
      result = { status: "sent", id: `gmail:${sent.id}` };
    } catch (e) {
      // Gmail refused (e.g. permission removed): fall back to Resend when it is set up.
      result = resendConfigured() ? await sendViaResend(msg) : { status: "failed", error: `Gmail: ${e instanceof Error ? e.message : String(e)}` };
    }
  } else if (provider?.kind === "resend") {
    result = await sendViaResend(msg);
  } else {
    result = { status: "skipped_no_provider", error: "Email not set up: connect Google (Gmail) in Admin → Calendar, or configure Resend" };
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
