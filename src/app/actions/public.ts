"use server";

import { z } from "zod";
import { db, schema } from "@/db";
import { BookingError, bookingRequestSchema, cancelBookingByParent, createBookingRequest, getContact, manageUrl, respondToProposal } from "@/lib/bookings/service";
import { adminNotifyAddress, sendEmail } from "@/lib/email/send";
import { adminInquiry, googleCalendarLink } from "@/lib/email/templates";
import { rateLimit } from "@/lib/rate-limit";
import { clientIp, siteUrl } from "@/lib/request";

export type FormState = {
  ok: boolean;
  message: string;
  fieldErrors?: Record<string, string>;
  reference?: string;
  /** Booking was confirmed instantly (vs. waiting for the coach's approval). */
  confirmed?: boolean;
  /** "Add to Google Calendar" link for the parent's own calendar. */
  calendarLink?: string;
  /** The parent's private link to view or cancel this booking. */
  manageUrl?: string;
} | null;

const TOPICS = ["Private coaching", "Group training", "Soccer camps", "Club partnerships", "General question"] as const;

const inquirySchema = z.object({
  name: z.string().trim().min(2, "Please enter your name.").max(120),
  email: z.string().trim().toLowerCase().email("Please enter a valid email address.").max(200),
  phone: z.string().trim().max(30).optional().default(""),
  topic: z.enum(TOPICS, { message: "Please choose a topic." }),
  message: z.string().trim().min(10, "Please add a little more detail (at least 10 characters).").max(4000),
});

function fieldErrors(e: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of e.issues) {
    const k = String(issue.path[0] ?? "form");
    if (!out[k]) out[k] = issue.message;
  }
  return out;
}

export async function submitInquiry(_prev: FormState, formData: FormData): Promise<FormState> {
  // Honeypot: real visitors never fill this hidden field.
  if (formData.get("company_website")) return { ok: true, message: "Thanks! Your message has been sent." };
  const parsed = inquirySchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: "Please fix the highlighted fields.", fieldErrors: fieldErrors(parsed.error) };
  if (!(await rateLimit(`inquiry:${await clientIp()}`, 5, 3600))) {
    return { ok: false, message: "Too many messages from this connection. Please try again later or call/text instead." };
  }
  const i = parsed.data;
  await db().insert(schema.inquiries).values({ name: i.name, email: i.email, phone: i.phone || null, topic: i.topic, message: i.message });
  await sendEmail({ to: await adminNotifyAddress(), template: "admin_inquiry", replyTo: i.email, ...adminInquiry(siteUrl(), i) });
  return { ok: true, message: "Thanks! Your message has been sent. Alon will get back to you soon." };
}

export async function submitBooking(input: unknown): Promise<FormState> {
  const parsed = bookingRequestSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Please fix the highlighted fields.", fieldErrors: fieldErrors(parsed.error) };
  if (!(await rateLimit(`booking:${await clientIp()}`, 8, 3600))) {
    return { ok: false, message: "Too many requests from this connection. Please try again later or contact Alon directly." };
  }
  try {
    const b = await createBookingRequest(parsed.data);
    const confirmed = b.status === "confirmed";
    return {
      ok: true,
      message: confirmed ? "Booked" : "Request received",
      reference: b.reference,
      confirmed,
      calendarLink: confirmed ? googleCalendarLink(b, (await getContact()).name) : undefined,
      manageUrl: manageUrl(b),
    };
  } catch (e) {
    if (e instanceof BookingError) return { ok: false, message: e.message };
    console.error("[booking] create failed", e);
    return { ok: false, message: "Something went wrong submitting your request. Please try again or contact Alon directly." };
  }
}

export async function respondProposalAction(reference: string, token: string, accept: boolean): Promise<FormState> {
  if (!(await rateLimit(`proposal:${await clientIp()}`, 20, 3600))) return { ok: false, message: "Too many attempts. Please try again later." };
  const r = await respondToProposal(reference, token, accept);
  return { ok: r.ok, message: r.message };
}

export async function cancelBookingAction(reference: string, token: string): Promise<FormState> {
  if (!(await rateLimit(`cancel:${await clientIp()}`, 20, 3600))) return { ok: false, message: "Too many attempts. Please try again later." };
  const r = await cancelBookingByParent(reference, token);
  return { ok: r.ok, message: r.message };
}
