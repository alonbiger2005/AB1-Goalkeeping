import { asc, gte } from "drizzle-orm";
import { DateTime } from "luxon";
import { addOverride, addSeason, deleteOverride, deleteSeason, resetSeasonsToSchoolCalendar, saveBookingSettings, saveLocation } from "@/app/admin/actions";
import { DaysOffCalendar, PLACE_COLOR } from "@/components/admin/DaysOffCalendar";
import { Badge, Field, Panel, PageTitle, Toggle } from "@/components/admin/primitives";
import { AdminForm, Submit } from "@/components/admin/ui";
import { WeeklyEditor } from "@/components/admin/WeeklyEditor";
import { db, schema } from "@/db";
import { zoneLabel } from "@/lib/scheduling/availability";
import { placeForLocationName, SCHOOL_CALENDAR_SOURCE } from "@/lib/scheduling/school-calendar";
import { getSetting } from "@/lib/settings";

export const metadata = { title: "Availability" };

export default async function AvailabilityPage() {
  const today = DateTime.now().setZone("America/Chicago").minus({ days: 1 }).toISODate()!;
  const [settings, locations, rules, overrides, seasons] = await Promise.all([
    getSetting("booking"),
    db().select().from(schema.locations).orderBy(asc(schema.locations.sortOrder)),
    db().select().from(schema.availabilityRules),
    db().select().from(schema.availabilityOverrides).where(gte(schema.availabilityOverrides.date, today)).orderBy(asc(schema.availabilityOverrides.date)),
    db().select().from(schema.locationSeasons).orderBy(asc(schema.locationSeasons.startDate)),
  ]);
  const isDayOff = (o: (typeof overrides)[number]) => o.kind === "block" && !o.startTime && !o.locationId;
  const daysOff = overrides.filter(isDayOff).map((o) => o.date);
  const otherOverrides = overrides.filter((o) => !isDayOff(o));
  const seasonViews = seasons.map((x) => {
    const loc = locations.find((l) => l.id === x.locationId);
    return { id: x.id, place: loc ? placeForLocationName(loc.name) : null, locationName: loc?.name ?? "?", startDate: x.startDate, endDate: x.endDate, label: x.label };
  });
  const upcomingSeasons = seasonViews.filter((x) => x.endDate >= today);
  const fmt = (d: string) => DateTime.fromISO(d).toFormat("ccc LLL d, yyyy");
  const locName = (id: string | null) => (id ? (locations.find((l) => l.id === id)?.name ?? "?") : "All locations");

  return (
    <>
      <PageTitle
        title="Availability"
        description="A time is offered to families only when you are in that location that day, it fits your weekly hours, it isn't a day off, it is free on your Google Calendar, and it respects the booking rules."
      />

      <div className="mb-6 grid gap-6 xl:grid-cols-[1fr_1.4fr]">
        <Panel
          title="Where you are"
          description={`Your weekly hours for a location only apply on these dates. Pre-filled from the ${SCHOOL_CALENDAR_SOURCE}: Knoxville during the school year, Brentwood / Nashville over winter break, spring break and summer.`}
        >
          <ul className="max-h-80 divide-y divide-line overflow-y-auto text-sm">
            {upcomingSeasons.length === 0 && <li className="py-2 text-mute">No dates set — each location&apos;s weekly hours apply every week.</li>}
            {upcomingSeasons.map((x) => (
              <li key={x.id} className="flex items-center justify-between gap-3 py-2">
                <span className="flex items-center gap-2">
                  <span className="inline-block h-3 w-3 shrink-0 rounded-sm" style={{ backgroundColor: x.place ? PLACE_COLOR[x.place] : "#555" }} />
                  <span>
                    <strong>{x.locationName}</strong> · {fmt(x.startDate)} – {fmt(x.endDate)}
                    {x.label && <span className="text-mute"> · {x.label}</span>}
                  </span>
                </span>
                <form action={deleteSeason}>
                  <input type="hidden" name="id" value={x.id} />
                  <button className="text-xs text-mute hover:text-danger" type="submit">
                    Remove
                  </button>
                </form>
              </li>
            ))}
          </ul>
          <AdminForm action={addSeason} className="mt-4 grid gap-3 border-t border-line pt-4 sm:grid-cols-2" resetOnSuccess>
            <Field label="Location">
              <select name="locationId" className="field" required defaultValue="">
                <option value="" disabled>
                  Choose…
                </option>
                {locations.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Label (optional)">
              <input name="label" className="field" placeholder="e.g. Thanksgiving" />
            </Field>
            <Field label="From">
              <input name="startDate" type="date" className="field" required />
            </Field>
            <Field label="To (inclusive)">
              <input name="endDate" type="date" className="field" required />
            </Field>
            <div className="sm:col-span-2">
              <Submit>Add dates</Submit>
            </div>
          </AdminForm>
          <AdminForm action={resetSeasonsToSchoolCalendar} className="mt-3" confirm="Replace all dates above with the UT Knoxville calendar dates?">
            <Submit variant="outline">Reset to UT Knoxville calendar</Submit>
          </AdminForm>
        </Panel>
        <Panel title="Days off" description="Red days can't be booked at any location. Great for trips, e.g. Dec 24 – Jan 2: press on the 24th and drag to the 2nd.">
          <DaysOffCalendar initialOff={daysOff} seasons={seasonViews} />
        </Panel>
      </div>

      <h2 className="display mb-4 mt-10 text-3xl">Weekly hours</h2>
      <div className="grid gap-6 xl:grid-cols-2">
        {locations.map((l) => (
          <Panel key={l.id} title={l.name} description={`${l.area} · ${zoneLabel(l.timezone)}${l.active ? "" : " · INACTIVE"}`}>
            <WeeklyEditor locationId={l.id} zone={zoneLabel(l.timezone)} initial={rules.filter((r) => r.locationId === l.id)} />
          </Panel>
        ))}
      </div>

      <h2 className="display mb-4 mt-10 text-3xl">Rules &amp; exceptions</h2>
      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="Booking rules">
          <AdminForm action={saveBookingSettings} className="space-y-4">
            <Toggle name="bookingsEnabled" label="Accept online booking requests" defaultChecked={settings.bookingsEnabled} hint="Turn off to temporarily pause booking." />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Session length (minutes)" hint={!settings.sessionDurationMinutes ? "Required — online booking stays closed until set." : undefined}>
                <input name="sessionDurationMinutes" type="number" min={15} max={240} step={5} defaultValue={settings.sessionDurationMinutes ?? ""} className="field" placeholder="e.g. 60" />
              </Field>
              <Field label="Break between sessions (min)">
                <input name="bufferMinutes" type="number" min={0} max={240} defaultValue={settings.bufferMinutes} className="field" />
              </Field>
              <Field label="Minimum notice (hours)">
                <input name="minNoticeHours" type="number" min={0} max={720} defaultValue={settings.minNoticeHours} className="field" />
              </Field>
              <Field label="Book up to (days ahead)">
                <input name="maxAdvanceDays" type="number" min={1} max={365} defaultValue={settings.maxAdvanceDays} className="field" />
              </Field>
              <Field label="Max sessions per day">
                <input name="maxSessionsPerDay" type="number" min={1} max={20} defaultValue={settings.maxSessionsPerDay} className="field" />
              </Field>
              <Field label="Start times every (min)">
                <select name="slotIntervalMinutes" defaultValue={settings.slotIntervalMinutes} className="field">
                  {[15, 30, 60].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <Toggle
              name="autoConfirm"
              label="Confirm bookings instantly"
              defaultChecked={settings.autoConfirm}
              hint="On: a booking is confirmed the moment a family books — it goes straight onto your Google Calendar and both of you get an email. Off: each booking waits for your approval."
            />
            <Toggle
              name="calendarRequired"
              label="Require Google Calendar"
              defaultChecked={settings.calendarRequired}
              hint="Recommended. When on, no times are offered and nothing can be confirmed unless your calendar can be checked."
            />
            <Field label="Message shown while booking is paused">
              <textarea name="pausedMessage" rows={2} defaultValue={settings.pausedMessage} className="field" />
            </Field>
            <Submit>Save rules</Submit>
          </AdminForm>
        </Panel>

        <Panel title="Block part of a day / add extra time">
          <AdminForm action={addOverride} className="grid gap-3 sm:grid-cols-2" resetOnSuccess>
            <Field label="Type">
              <select name="kind" className="field" defaultValue="block">
                <option value="block">Block (unavailable)</option>
                <option value="extra">Extra availability</option>
              </select>
            </Field>
            <Field label="Date">
              <input name="date" type="date" className="field" required />
            </Field>
            <Field label="Start (blank = whole day)">
              <input name="startTime" type="time" className="field" />
            </Field>
            <Field label="End">
              <input name="endTime" type="time" className="field" />
            </Field>
            <Field label="Location">
              <select name="locationId" className="field" defaultValue="">
                <option value="">All locations</option>
                {locations.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Note (private)">
              <input name="note" className="field" />
            </Field>
            <div className="sm:col-span-2">
              <Submit>Add</Submit>
            </div>
          </AdminForm>
          <ul className="mt-5 divide-y divide-line text-sm">
            {otherOverrides.length === 0 && <li className="py-2 text-mute">No upcoming time changes.</li>}
            {otherOverrides.map((o) => (
              <li key={o.id} className="flex items-center justify-between gap-3 py-2.5">
                <span>
                  <Badge value={o.kind === "block" ? "cancelled" : "confirmed"} label={o.kind === "block" ? "blocked" : "extra"} />{" "}
                  <strong>{DateTime.fromISO(o.date).toFormat("ccc LLL d, yyyy")}</strong> · {o.startTime ? `${o.startTime}–${o.endTime}` : "all day"} · {locName(o.locationId)}
                  {o.note && <span className="text-mute"> · {o.note}</span>}
                </span>
                <form action={deleteOverride}>
                  <input type="hidden" name="id" value={o.id} />
                  <button className="text-xs text-mute hover:text-danger" type="submit">
                    Remove
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </Panel>
      </div>


      <h2 className="display mb-4 mt-10 text-3xl">Training locations</h2>
      <div className="grid gap-6 xl:grid-cols-3">
        {[...locations, null].map((l) => (
          <Panel key={l?.id ?? "new"} title={l ? l.name : "Add location"}>
            <AdminForm action={saveLocation} className="space-y-3" resetOnSuccess={!l}>
              {l && <input type="hidden" name="id" value={l.id} />}
              <Field label="Name">
                <input name="name" defaultValue={l?.name} className="field" required />
              </Field>
              <Field label="Area">
                <input name="area" defaultValue={l?.area} className="field" required />
              </Field>
              <Field label="Time zone">
                <select name="timezone" defaultValue={l?.timezone ?? "America/Chicago"} className="field">
                  <option value="America/Chicago">Central (Brentwood / Nashville / Franklin)</option>
                  <option value="America/New_York">Eastern (Knoxville)</option>
                </select>
              </Field>
              <Field label="Public field / address (optional)" hint="Shown to families. Leave blank to confirm per booking.">
                <input name="address" defaultValue={l?.address ?? ""} className="field" />
              </Field>
              <Field label="Notes shown to families">
                <input name="notes" defaultValue={l?.notes ?? ""} className="field" />
              </Field>
              <Toggle name="active" label="Active (bookable)" defaultChecked={l?.active ?? true} />
              <Submit>{l ? "Save" : "Add location"}</Submit>
            </AdminForm>
          </Panel>
        ))}
      </div>
    </>
  );
}
