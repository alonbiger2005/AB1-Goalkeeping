import type { Config } from "@netlify/functions";

/**
 * Daily fallback for Google Calendar: renews the push channel and reconciles
 * bookings by calling the site's own protected cron route.
 * 9:00 UTC ≈ 3–4 AM in Tennessee (shifts an hour with daylight saving).
 */
export default async () => {
  const base = Netlify.env.get("URL") ?? Netlify.env.get("SITE_URL");
  const secret = Netlify.env.get("CRON_SECRET");
  if (!base || !secret) {
    console.log("calendar-sync skipped: URL or CRON_SECRET missing");
    return;
  }
  const res = await fetch(`${base}/api/cron/calendar-sync`, { headers: { authorization: `Bearer ${secret}` } });
  console.log("calendar-sync", res.status, (await res.text()).slice(0, 500));
};

export const config: Config = { schedule: "0 9 * * *" };
