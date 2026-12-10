import { calendarAction } from "@/app/admin/actions";
import { Badge, Panel, PageTitle } from "@/components/admin/primitives";
import { AdminForm, Submit } from "@/components/admin/ui";
import { calendarStatus, GOOGLE_SCOPES, listWritableCalendars, redirectUri } from "@/lib/google/calendar";
import { formatInZone } from "@/lib/scheduling/availability";

export const metadata = { title: "Google Calendar" };

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ connected?: string; error?: string }> }) {
  const sp = await searchParams;
  const st = await calendarStatus();
  let calendars: { id: string; summary: string; primary: boolean }[] = [];
  let listError: string | null = null;
  if (st.connected) {
    try {
      calendars = await listWritableCalendars();
    } catch (e) {
      listError = e instanceof Error ? e.message : String(e);
    }
  }
  const fmt = (d: Date | null) => (d ? formatInZone(d, "America/Chicago", "LLL d, yyyy h:mm a ZZZZ") : "—");
  return (
    <>
      <PageTitle title="Google Calendar & Gmail" description="Bookings are checked against your Google Calendar and confirmed sessions are added to it automatically. Booking emails are sent from your own Gmail. Event details are never shown publicly." />
      {sp.connected && <p className="mb-4 rounded-md bg-ok/15 px-4 py-3 text-ok">Google Calendar connected.</p>}
      {sp.error && (
        <p role="alert" className="mb-4 rounded-md bg-danger/15 px-4 py-3 text-danger">
          Connection failed: {sp.error === "not_configured" ? "Google OAuth credentials are not configured on the server." : sp.error}
        </p>
      )}
      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="Connection">
          <dl className="grid grid-cols-[10rem_1fr] gap-y-3 text-sm">
            <dt className="text-mute">Status</dt>
            <dd>
              <Badge value={st.connected ? "synced" : st.status === "not_connected" || st.status === "not_configured" ? "not_connected" : "error"} label={st.status.replace(/_/g, " ")} />
            </dd>
            <dt className="text-mute">Connected account</dt>
            <dd>{st.accountEmail ?? "—"}</dd>
            <dt className="text-mute">Selected calendar</dt>
            <dd>{st.calendarSummary ?? st.calendarId ?? "—"}</dd>
            <dt className="text-mute">Last successful sync</dt>
            <dd>{fmt(st.lastSyncAt)}</dd>
            <dt className="text-mute">Booking emails</dt>
            <dd>{st.gmailSending ? `Sent from ${st.accountEmail}` : st.status === "not_connected" || st.status === "not_configured" ? "Connect to send from your Gmail" : "Reconnect and allow “Send email on your behalf” to send from your Gmail"}</dd>
            <dt className="text-mute">Change notifications</dt>
            <dd>{st.watchExpiresAt ? `Active until ${fmt(st.watchExpiresAt)}` : "Not active (scheduled reconciliation only)"}</dd>
          </dl>
          {st.lastError && <p className="mt-4 rounded-md bg-danger/10 p-3 text-sm text-danger">{st.lastError}</p>}
          <div className="mt-6 flex flex-wrap gap-3">
            {st.configured ? (
              <a href="/api/google/oauth/start" className="inline-flex min-h-10 items-center rounded-md bg-volt px-4 text-sm font-semibold text-ink hover:bg-white">
                {st.status === "not_connected" ? "Connect Google (Calendar + Gmail)" : "Reconnect Google (Calendar + Gmail)"}
              </a>
            ) : (
              <p className="text-sm text-warn">Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to the server environment to enable the connection. See docs/GOOGLE_CALENDAR_SETUP.md.</p>
            )}
            {st.status !== "not_connected" && st.status !== "not_configured" && (
              <>
                <AdminForm action={calendarAction}>
                  <input type="hidden" name="op" value="sync" />
                  <Submit variant="outline">Sync now</Submit>
                </AdminForm>
                <AdminForm action={calendarAction} confirm="Disconnect Google Calendar? New requests cannot be checked or confirmed until you reconnect.">
                  <input type="hidden" name="op" value="disconnect" />
                  <Submit variant="danger">Disconnect</Submit>
                </AdminForm>
              </>
            )}
          </div>
        </Panel>
        <Panel title="Calendar for training sessions">
          {!st.connected ? (
            <p className="text-sm text-mute">Connect first to choose a calendar.</p>
          ) : listError ? (
            <p className="text-sm text-danger">{listError}</p>
          ) : (
            <AdminForm action={calendarAction} className="space-y-3">
              <input type="hidden" name="op" value="select" />
              <label className="block">
                <span className="field-label">Add confirmed sessions to</span>
                <select name="calendarId" defaultValue={st.calendarId ?? "primary"} className="field">
                  {calendars.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.summary}
                      {c.primary ? " (primary)" : ""}
                    </option>
                  ))}
                </select>
              </label>
              <p className="text-xs text-mute">Availability always checks both this calendar and your primary calendar for conflicts.</p>
              <Submit>Save</Submit>
            </AdminForm>
          )}
        </Panel>
        <Panel title="Technical details">
          <dl className="space-y-3 text-sm">
            <div>
              <dt className="text-mute">OAuth redirect URI (add to Google Cloud console)</dt>
              <dd className="mt-1 break-all font-mono text-xs">{redirectUri()}</dd>
            </div>
            <div>
              <dt className="text-mute">Requested scopes</dt>
              <dd className="mt-1 break-all font-mono text-xs">{GOOGLE_SCOPES.join(" ")}</dd>
            </div>
            <div>
              <dt className="text-mute">Privacy</dt>
              <dd className="mt-1">The public site only receives open time slots. Event titles, descriptions and attendees from your calendar are never sent to visitors.</dd>
            </div>
          </dl>
        </Panel>
      </div>
    </>
  );
}
