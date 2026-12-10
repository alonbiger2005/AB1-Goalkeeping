import "server-only";
import { randomUUID } from "node:crypto";
import { GMAIL_SEND_SCOPE, GoogleApiError, getAccessToken, getConnection } from "@/lib/google/calendar";

const gmailApi = () => process.env.GOOGLE_GMAIL_API_BASE ?? "https://gmail.googleapis.com/gmail/v1";

/** The coach's Gmail address when the Google connection allows sending mail, else null. */
export async function gmailSender(): Promise<string | null> {
  const conn = await getConnection().catch(() => null);
  if (!conn || conn.status === "needs_reauth" || !conn.accountEmail) return null;
  return (conn.scopes ?? "").split(" ").includes(GMAIL_SEND_SCOPE) ? conn.accountEmail : null;
}

/** RFC 2047 encoded-word for non-ASCII header text (names, subjects). */
function header(text: string): string {
  return /^[\x20-\x7e]*$/.test(text) ? text : `=?UTF-8?B?${Buffer.from(text, "utf8").toString("base64")}?=`;
}

function displayAddress(name: string, email: string): string {
  return `${header(name.replace(/["\r\n]/g, ""))} <${email}>`;
}

const b64Lines = (text: string) => Buffer.from(text, "utf8").toString("base64").replace(/.{76}/g, "$&\r\n");

export function buildMime(m: { fromName: string; from: string; to: string; subject: string; text: string; html: string; replyTo?: string }): string {
  const boundary = `ab1_${randomUUID().replace(/-/g, "")}`;
  const clean = (v: string) => v.replace(/[\r\n]/g, " ");
  return [
    `From: ${displayAddress(m.fromName, m.from)}`,
    `To: ${clean(m.to)}`,
    ...(m.replyTo && m.replyTo.toLowerCase() !== m.from.toLowerCase() ? [`Reply-To: ${clean(m.replyTo)}`] : []),
    `Subject: ${header(clean(m.subject))}`,
    "MIME-Version: 1.0",
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    "",
    `--${boundary}`,
    "Content-Type: text/plain; charset=UTF-8",
    "Content-Transfer-Encoding: base64",
    "",
    b64Lines(m.text),
    `--${boundary}`,
    "Content-Type: text/html; charset=UTF-8",
    "Content-Transfer-Encoding: base64",
    "",
    b64Lines(m.html),
    `--${boundary}--`,
    "",
  ].join("\r\n");
}

/** Sends one message from the connected Gmail account. Throws on failure. */
export async function sendViaGmail(m: { fromName: string; to: string; subject: string; text: string; html: string; replyTo?: string }): Promise<{ id: string; from: string }> {
  const conn = await getConnection();
  if (!conn?.accountEmail) throw new Error("Google account is not connected");
  const raw = Buffer.from(buildMime({ ...m, from: conn.accountEmail })).toString("base64url");
  for (let attempt = 1; ; attempt++) {
    const token = await getAccessToken(conn, attempt > 1);
    const res = await fetch(`${gmailApi()}/users/me/messages/send`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ raw }),
    });
    const text = await res.text();
    if (res.ok) return { id: (JSON.parse(text) as { id: string }).id, from: conn.accountEmail };
    const retry = res.status === 401 || res.status === 429 || res.status >= 500;
    if (!retry || attempt >= 3) throw new GoogleApiError(res.status, text);
    await new Promise((r) => setTimeout(r, 400 * attempt));
  }
}
