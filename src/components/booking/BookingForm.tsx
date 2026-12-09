"use client";
import Link from "next/link";
import { useEffect, useMemo, useState, useTransition } from "react";
import { DateTime } from "luxon";
import { submitBooking, type FormState } from "@/app/actions/public";
import { formatUSD, playerRange } from "@/lib/pricing";

type Program = { id: string; slug: string; name: string; tagline: string | null; pricePerPlayerCents: number; minPlayers: number; maxPlayers: number };
type Season = { startDate: string; endDate: string; label: string };
type Location = { id: string; name: string; area: string; timezone: string; address?: string | null; notes: string | null; seasons?: Season[] };
type Slot = { start: string; end: string; localDate: string; localTime: string; timezone: string; capacity: number; seatsLeft: number };
type Avail =
  | { state: "ok"; slots: Slot[]; timezone: string; calendarMode: string }
  | { state: "paused" | "not_ready" | "calendar_unavailable"; message: string; slots: [] };

const AGE_GROUPS = ["U8 or younger", "U9–U10", "U11–U12", "U13–U14", "U15–U16", "U17–U19", "College / Adult"];
const LEVELS = ["New to goalkeeping", "Recreational", "Competitive club", "High school varsity", "Academy / ECNL / elite", "College / Adult"];
const ZONE_LABEL: Record<string, string> = { "America/Chicago": "Central Time", "America/New_York": "Eastern Time" };
const STEPS = ["Session", "Area", "Date & time", "Goalkeeper", "Parent", "Review"];
const WINDOW_DAYS = 31;
const fmtRange = (x: Season) =>
  `${DateTime.fromISO(x.startDate).toFormat("LLL d")} – ${DateTime.fromISO(x.endDate).toFormat(x.startDate.slice(0, 4) === x.endDate.slice(0, 4) ? "LLL d" : "LLL d, yyyy")}`;

const short = (p: Program) => p.name.replace(" Training", "");

export function BookingForm({
  programs,
  locations,
  initialProgram,
  durationMinutes,
  venmoUsername,
  waiverRequired = false,
  autoConfirm = true,
}: {
  programs: Program[];
  locations: Location[];
  initialProgram?: string;
  durationMinutes: number;
  venmoUsername?: string;
  waiverRequired?: boolean;
  autoConfirm?: boolean;
}) {
  const [step, setStep] = useState(0);
  const [programId, setProgramId] = useState(programs.find((p) => p.slug === initialProgram)?.id ?? programs[0]?.id);
  const program = programs.find((p) => p.id === programId)!;
  // One booking = one goalkeeper: each family books and pays for their own.
  const players = 1;
  const [locationId, setLocationId] = useState(locations.length === 1 ? locations[0]?.id : undefined);
  const location = locations.find((l) => l.id === locationId);
  const [avail, setAvail] = useState<Avail | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [date, setDate] = useState<string | null>(null);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [details, setDetails] = useState({ guardianName: "", guardianEmail: "", guardianPhone: "", athleteName: "", ageGroup: "", experienceLevel: "", goals: "" });
  const [policyAccepted, setPolicyAccepted] = useState(false);
  const [waiverAccepted, setWaiverAccepted] = useState(false);
  const [result, setResult] = useState<FormState>(null);
  const [pending, start] = useTransition();
  const [reloadKey, setReloadKey] = useState(0);
  const [showErrors, setShowErrors] = useState(false);

  const go = (n: number) => {
    setShowErrors(false);
    setStep(n);
    document.getElementById("booking-steps")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const chooseProgram = (id: string) => {
    setProgramId(id);
    setSlot(null);
  };

  // The window of dates shown: starts today, or when Alon is next in this area.
  const today = location ? DateTime.now().setZone(location.timezone).toISODate()! : "";
  const firstSeasonDay = (l: Location | undefined) => {
    const next = (l?.seasons ?? []).find((x) => x.endDate >= today);
    return next && next.startDate > today ? next.startDate : today;
  };
  const [windowFrom, setWindowFrom] = useState<string | null>(null);
  const from = windowFrom ?? firstSeasonDay(location);

  // Live availability depends on the area, the dates AND the program (group sessions can be shared).
  const requestKey = `${location?.id}:${program?.id}:${from}:${reloadKey}`;
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const loading = Boolean(location) && loadedKey !== requestKey;

  useEffect(() => {
    if (!location || !program) return;
    let cancelled = false;
    const key = `${location.id}:${program.id}:${from}:${reloadKey}`;
    fetch(`/api/availability?locationId=${location.id}&programId=${program.id}&from=${from}&days=${WINDOW_DAYS}`, { cache: "no-store" })
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) throw new Error(data.error ?? "Could not load availability");
        return data as Avail;
      })
      .then((d) => {
        if (cancelled) return;
        setLoadError(null);
        setAvail(d);
      })
      .catch((e) => !cancelled && setLoadError(e.message))
      .finally(() => !cancelled && setLoadedKey(key));
    return () => {
      cancelled = true;
    };
  }, [location, program, from, reloadKey]);

  // Only times with enough spots for the goalkeepers being booked.
  const openSlots = (avail?.slots ?? []).filter((s) => s.seatsLeft >= players);
  const windowEnd = from ? DateTime.fromISO(from).plus({ days: WINDOW_DAYS - 1 }).toISODate()! : "";
  const countOn = (iso: string) => openSlots.filter((s) => s.localDate === iso).length;
  const months = from
    ? [...new Set([from, windowEnd].map((d) => d.slice(0, 7)))].map((ym) => DateTime.fromISO(`${ym}-01`))
    : [];
  const seasonsInWindow = (location?.seasons ?? []).filter((x) => x.endDate >= from && x.startDate <= windowEnd);
  const activeDate = date && openSlots.some((s) => s.localDate === date) ? date : (openSlots[0]?.localDate ?? null);
  const daySlots = openSlots.filter((s) => s.localDate === activeDate);
  const zone = location ? (ZONE_LABEL[location.timezone] ?? location.timezone) : "";
  const total = program ? program.pricePerPlayerCents : 0;
  const isGroup = program ? program.maxPlayers > 1 : false;

  const errors = useMemo(() => {
    const e: Record<string, string> = {};
    if (!details.athleteName.trim()) e.athleteName = "Required";
    if (!details.ageGroup) e.ageGroup = "Required";
    if (!details.experienceLevel) e.experienceLevel = "Required";
    if (details.guardianName.trim().length < 2) e.guardianName = "Required";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(details.guardianEmail.trim())) e.guardianEmail = "Enter a valid email";
    if (details.guardianPhone.replace(/\D/g, "").length < 7) e.guardianPhone = "Enter a phone number";
    return e;
  }, [details]);
  const stepValid = (keys: string[]) => keys.every((k) => !errors[k]);

  function submit() {
    if (!slot || !program || !location) return;
    start(async () => {
      const r = await submitBooking({
        ...details,
        programId: program.id,
        playerCount: players,
        locationId: location.id,
        startAt: slot.start,
        policyAccepted,
        waiverAccepted,
      });
      setResult(r);
      if (r && !r.ok && /no longer available|too soon|outside|fully booked|spots/i.test(r.message)) {
        setSlot(null);
        setReloadKey((k) => k + 1);
      }
    });
  }

  if (result?.ok) {
    const confirmed = result.confirmed;
    return (
      <div role="status" className="card mx-auto max-w-2xl overflow-hidden">
        <div className="bg-volt p-8 text-ink">
          <p className="font-display text-sm font-bold uppercase tracking-[0.2em]">{confirmed ? "Confirmed" : "Pending approval"}</p>
          <p className="display mt-2 text-5xl">{confirmed ? "You're booked!" : "Request received"}</p>
        </div>
        <div className="space-y-4 p-8">
          {slot && (
            <p className="text-lg">
              <strong>{program.name}</strong> · {DateTime.fromISO(slot.start).setZone(slot.timezone).toFormat("cccc, LLLL d 'at' h:mm a")} ({zone}) · {location?.name}
            </p>
          )}
          <p className="text-white/80">
            Your reference is <strong className="text-volt">{result.reference}</strong>.
          </p>
          {confirmed ? (
            <p className="text-white/80">
              A confirmation email is on its way to <strong>{details.guardianEmail}</strong>. Alon has been notified and the session is on his calendar.
            </p>
          ) : (
            <p className="text-white/80">
              <strong>Your session is not confirmed yet.</strong> Alon will review your request and you&apos;ll receive an email at{" "}
              <strong>{details.guardianEmail}</strong> once it&apos;s confirmed — or with a suggested alternative time.
            </p>
          )}
          <p className="text-white/80">Payment is collected after your training session via Venmo / Zelle. Nothing is due now.</p>
          <div className="flex flex-wrap gap-3 pt-2">
            {confirmed && result.calendarLink && (
              <a href={result.calendarLink} target="_blank" rel="noopener noreferrer" className="btn btn-primary">
                Add to Google Calendar
              </a>
            )}
            <Link href="/" className="btn btn-outline">
              Back to home
            </Link>
          </div>
          {result.manageUrl && (
            <p className="border-t border-line pt-4 text-sm text-white/70">
              Can&apos;t make it?{" "}
              <a href={result.manageUrl} className="font-semibold text-volt underline">
                View or cancel your booking
              </a>{" "}
              any time before the session. The link is also in your confirmation email.
            </p>
          )}
        </div>
      </div>
    );
  }

  const nextBtn = (label: string, enabled: boolean, onClick: () => void) => (
    <button type="button" className="btn btn-primary" data-assistant="next" disabled={!enabled} onClick={onClick}>
      {label}
    </button>
  );
  const backBtn = (to: number) => (
    <button type="button" className="btn btn-outline" data-assistant="back" onClick={() => go(to)}>
      Back
    </button>
  );

  return (
    <div id="booking-steps" data-assistant-form className="grid scroll-mt-28 gap-10 lg:grid-cols-12">
      <div className="lg:col-span-8">
        <ol className="mb-8 flex gap-1.5" aria-label="Booking steps">
          {STEPS.map((s, i) => (
            <li key={s} className="flex-1">
              <div className={`h-1.5 rounded-full ${i <= step ? "bg-volt" : "bg-line"}`} />
              <p className={`mt-2 hidden text-xs font-semibold uppercase tracking-wider sm:block ${i === step ? "text-volt" : "text-mute"}`} aria-current={i === step ? "step" : undefined}>
                <span className="sr-only">Step {i + 1}: </span>
                {s}
              </p>
            </li>
          ))}
        </ol>
        <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-mute sm:hidden">
          Step {step + 1} of {STEPS.length} · {STEPS[step]}
        </p>

        {step === 0 && (
          <fieldset>
            <legend className="display mb-6 text-4xl">Which session?</legend>
            <div className="grid gap-4 sm:grid-cols-3">
              {programs.map((p) => (
                <label key={p.id} className="card cursor-pointer p-5 transition-colors has-[:checked]:border-volt has-[:checked]:bg-volt/[0.06] has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-volt">
                  <input type="radio" name="program" value={p.id} data-assistant-label={`${p.name} · ${formatUSD(p.pricePerPlayerCents)}`} checked={programId === p.id} onChange={() => chooseProgram(p.id)} className="sr-only" />
                  <span className="block text-xs font-semibold uppercase tracking-wider text-mute">{playerRange(p)}</span>
                  <span className="display mt-1 block text-2xl">{p.name}</span>
                  <span className="mt-3 block font-display text-3xl font-extrabold italic text-volt">
                    {formatUSD(p.pricePerPlayerCents)}
                    <span className="ml-1 font-sans text-xs font-normal not-italic text-white/60">/ goalkeeper</span>
                  </span>
                </label>
              ))}
            </div>
            {isGroup && (
              <p className="mt-6 text-sm text-white/65">
                {short(program)} sessions hold up to {program.maxPlayers} goalkeepers. You book and pay for your own goalkeeper — other families can book the other spots in the same session.
              </p>
            )}
            <div className="mt-10 flex justify-end">{nextBtn("Continue", Boolean(program), () => go(1))}</div>
          </fieldset>
        )}

        {step === 1 && (
          <fieldset>
            <legend className="display mb-6 text-4xl">Where do you want to train?</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              {locations.map((l) => (
                <label key={l.id} className="card cursor-pointer p-5 has-[:checked]:border-volt has-[:checked]:bg-volt/[0.06] has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-volt">
                  <input
                    type="radio"
                    name="location"
                    data-assistant-label={l.name}
                    className="sr-only"
                    checked={locationId === l.id}
                    onChange={() => {
                      setLocationId(l.id);
                      setSlot(null);
                      setDate(null);
                      setWindowFrom(null);
                    }}
                  />
                  <span className="display block text-3xl">{l.name}</span>
                  <span className="text-sm text-white/60">
                    {l.area} · {ZONE_LABEL[l.timezone] ?? l.timezone}
                  </span>
                  {(l.seasons ?? []).length > 0 && (
                    <span className="mt-3 block space-y-0.5 text-sm">
                      {(l.seasons ?? []).slice(0, 2).map((x) => (
                        <span key={x.startDate} className="block">
                          <span className="font-semibold text-white">{fmtRange(x)}</span> <span className="text-mute">{x.label}</span>
                        </span>
                      ))}
                    </span>
                  )}
                  {l.address && (
                    <span className="mt-3 block text-sm text-white/85">
                      <span className="font-semibold text-volt">Field:</span> {l.address}
                    </span>
                  )}
                  {l.notes && <span className="mt-2 block text-sm text-mute">{l.notes}</span>}
                </label>
              ))}
            </div>
            <div className="mt-10 flex justify-between">
              {backBtn(0)}
              {nextBtn("Continue", Boolean(location), () => go(2))}
            </div>
          </fieldset>
        )}

        {step === 2 && location && (
          <div>
            <h2 className="display mb-6 text-4xl">Pick a date & time</h2>
            <div aria-live="polite" aria-busy={loading}>
              {loading && <p className="text-white/70">Checking live availability…</p>}
              {loadError && (
                <p role="alert" className="rounded-lg border border-danger/50 bg-danger/10 p-4">
                  {loadError}{" "}
                  <button type="button" className="underline" onClick={() => setReloadKey((k) => k + 1)}>
                    Try again
                  </button>
                </p>
              )}
              {!loading && avail && avail.state !== "ok" && <p className="rounded-lg border border-warn/50 bg-warn/10 p-4">{avail.message}</p>}
              {!loading && avail?.state === "ok" && (
                <>
                  <div className="flex items-center justify-between gap-3">
                    <p className="field-label !mb-0">Date</p>
                    <div className="flex gap-2">
                      <button type="button" className="btn btn-outline !px-3 !py-1.5 text-xs" disabled={from <= today} onClick={() => setWindowFrom(DateTime.fromISO(from).minus({ days: WINDOW_DAYS }).toISODate()! < today ? today : DateTime.fromISO(from).minus({ days: WINDOW_DAYS }).toISODate()!)}>
                        ← Earlier
                      </button>
                      <button type="button" className="btn btn-outline !px-3 !py-1.5 text-xs" onClick={() => setWindowFrom(DateTime.fromISO(windowEnd).plus({ days: 1 }).toISODate()!)}>
                        Later dates →
                      </button>
                    </div>
                  </div>
                  {seasonsInWindow.length > 0 && (
                    <p className="mt-2 text-sm text-white/70">
                      Alon is in {location.name}: {seasonsInWindow.map((x) => `${fmtRange(x)}${x.label ? ` (${x.label.toLowerCase()})` : ""}`).join(", ")}.
                    </p>
                  )}
                  <div className="mt-4 grid gap-6 sm:grid-cols-2" role="radiogroup" aria-label="Date">
                    {months.map((m) => {
                      const lead = m.weekday - 1;
                      const cells = Array.from({ length: lead + m.daysInMonth! }, (_, i) => (i < lead ? null : m.plus({ days: i - lead })));
                      return (
                        <div key={m.toISODate()}>
                          <p className="mb-2 font-display text-lg font-bold uppercase tracking-wide">{m.toFormat("LLLL yyyy")}</p>
                          <div className="grid grid-cols-7 gap-1 text-center text-[11px] uppercase text-mute" aria-hidden>
                            {["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((d) => (
                              <span key={d}>{d}</span>
                            ))}
                          </div>
                          <div className="mt-1 grid grid-cols-7 gap-1">
                            {cells.map((d, i) => {
                              if (!d) return <span key={i} />;
                              const iso = d.toISODate()!;
                              const inWindow = iso >= from && iso <= windowEnd;
                              const count = inWindow ? countOn(iso) : 0;
                              const selected = activeDate === iso;
                              return (
                                <label
                                  key={iso}
                                  className={`flex h-11 flex-col items-center justify-center rounded-md border text-sm font-semibold transition-colors ${
                                    count === 0
                                      ? "cursor-not-allowed border-transparent text-white/25"
                                      : selected
                                        ? "cursor-pointer border-volt bg-volt text-ink"
                                        : "cursor-pointer border-volt/50 text-white hover:border-volt has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-volt"
                                  }`}
                                >
                                  <input
                                    type="radio"
                                    name="date"
                                    value={iso}
                                    className="sr-only"
                                    disabled={count === 0}
                                    checked={selected}
                                    aria-label={`${d.toFormat("cccc, LLLL d")}${count ? `, ${count} time${count > 1 ? "s" : ""} available` : ", no availability"}`}
                                    onChange={() => {
                                      setDate(iso);
                                      setSlot(null);
                                    }}
                                  />
                                  {d.day}
                                  {count > 0 && <span className={`mt-0.5 h-1 w-1 rounded-full ${selected ? "bg-ink" : "bg-volt"}`} aria-hidden />}
                                </label>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  {openSlots.length === 0 ? (
                    <p className="mt-4 rounded-lg border border-line p-4 text-white/75">
                      No open times on these dates in this area. Try “Later dates”, the other area, or{" "}
                      <Link href="/contact" className="text-volt underline">
                        contact Alon
                      </Link>
                      .
                    </p>
                  ) : (
                    activeDate && (
                      <div className="mt-6">
                        <p className="field-label">
                          Available times — {DateTime.fromISO(activeDate).toFormat("cccc, LLLL d")} ({zone})
                        </p>
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup" aria-label="Time">
                          {daySlots.map((s) => (
                            <label
                              key={s.start}
                              className={`cursor-pointer rounded-lg border px-2 py-3 text-center font-semibold transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-volt ${slot?.start === s.start ? "border-volt bg-volt text-ink" : "border-line hover:border-white"}`}
                            >
                              <input type="radio" name="time" value={s.start} data-assistant-label={s.capacity > 1 ? `${s.localTime} (${s.seatsLeft} of ${s.capacity} spots left)` : s.localTime} className="sr-only" checked={slot?.start === s.start} onChange={() => setSlot(s)} />
                              {s.localTime}
                              {s.capacity > 1 && (
                                <span className={`block text-xs font-normal ${slot?.start === s.start ? "text-ink/70" : "text-white/60"}`}>
                                  {s.seatsLeft} of {s.capacity} spots left
                                </span>
                              )}
                            </label>
                          ))}
                        </div>
                        <p className="mt-3 text-sm text-mute">
                          {durationMinutes}-minute session. Times shown in {zone} for {location.name}.
                        </p>
                      </div>
                    )
                  )}
                </>
              )}
            </div>
            <div className="mt-10 flex justify-between">
              {backBtn(1)}
              {nextBtn("Continue", Boolean(slot), () => go(3))}
            </div>
          </div>
        )}

        {step === 3 && (
          <div>
            <h2 className="display mb-6 text-4xl">About the goalkeeper</h2>
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField id="athleteName" label="Goalkeeper's name" autoComplete="off" value={details.athleteName} onChange={(v) => setDetails({ ...details, athleteName: v })} error={showErrors ? errors.athleteName : undefined} />
              <SelectField id="ageGroup" label="Age group" options={AGE_GROUPS} value={details.ageGroup} onChange={(v) => setDetails({ ...details, ageGroup: v })} error={showErrors ? errors.ageGroup : undefined} />
              <SelectField id="experienceLevel" label="Experience level" options={LEVELS} value={details.experienceLevel} onChange={(v) => setDetails({ ...details, experienceLevel: v })} error={showErrors ? errors.experienceLevel : undefined} />
            </div>
            <div className="mt-5">
              <label htmlFor="goals" className="field-label">
                Training goals (optional)
              </label>
              <textarea id="goals" rows={4} className="field" maxLength={1000} value={details.goals} onChange={(e) => setDetails({ ...details, goals: e.target.value })} placeholder="e.g. improve diving technique, distribution, confidence on crosses…" />
            </div>
            <div className="mt-10 flex justify-between">
              {backBtn(2)}
              {nextBtn("Continue", true, () => {
                setShowErrors(true);
                if (stepValid(["athleteName", "ageGroup", "experienceLevel"])) go(4);
              })}
            </div>
          </div>
        )}

        {step === 4 && (
          <div>
            <h2 className="display mb-6 text-4xl">Parent / guardian contact</h2>
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField id="guardianName" label="Parent / guardian name" autoComplete="name" value={details.guardianName} onChange={(v) => setDetails({ ...details, guardianName: v })} error={showErrors ? errors.guardianName : undefined} />
              <TextField id="guardianEmail" label="Parent / guardian email" type="email" autoComplete="email" value={details.guardianEmail} onChange={(v) => setDetails({ ...details, guardianEmail: v })} error={showErrors ? errors.guardianEmail : undefined} hint="Your confirmation email is sent here." />
              <TextField id="guardianPhone" label="Contact phone" type="tel" autoComplete="tel" value={details.guardianPhone} onChange={(v) => setDetails({ ...details, guardianPhone: v })} error={showErrors ? errors.guardianPhone : undefined} />
            </div>
            <div className="mt-10 flex justify-between">
              {backBtn(3)}
              {nextBtn("Review booking", true, () => {
                setShowErrors(true);
                if (stepValid(["guardianName", "guardianEmail", "guardianPhone"])) go(5);
              })}
            </div>
          </div>
        )}

        {step === 5 && slot && location && (
          <div>
            <h2 className="display mb-6 text-4xl">Review & book</h2>
            <dl className="card divide-y divide-line">
              {[
                ["Session", `${program.name} · 1 goalkeeper`],
                ["When", `${DateTime.fromISO(slot.start).setZone(slot.timezone).toFormat("cccc, LLLL d, yyyy 'at' h:mm a")} (${zone})`],
                ["Where", location.address ? `${location.name} — ${location.address}` : location.name],
                ["Goalkeeper", `${details.athleteName} · ${details.ageGroup} · ${details.experienceLevel}`],
                ["Parent / guardian", `${details.guardianName} · ${details.guardianEmail} · ${details.guardianPhone}`],
                ...(details.goals ? [["Notes", details.goals]] : []),
                ["Price", `${formatUSD(total)} for your goalkeeper — paid after the session via Venmo / Zelle`],
              ].map(([k, v]) => (
                <div key={k} className="grid gap-1 px-5 py-4 sm:grid-cols-3">
                  <dt className="text-sm text-mute">{k}</dt>
                  <dd className="font-medium sm:col-span-2">{v}</dd>
                </div>
              ))}
            </dl>
            <label className="mt-6 flex cursor-pointer items-start gap-3">
              <input type="checkbox" className="mt-1 h-5 w-5 accent-[#c4f200]" checked={policyAccepted} onChange={(e) => setPolicyAccepted(e.target.checked)} />
              <span className="text-sm text-white/80">
                I am the parent or legal guardian of the goalkeeper (or the athlete is 18 or older), and I agree to the{" "}
                <Link href="/privacy" target="_blank" className="text-volt underline">
                  privacy notice
                </Link>
                .{autoConfirm ? "" : " I understand this is a request and is not confirmed until approved."}
              </span>
            </label>
            {waiverRequired && (
              <label className="mt-4 flex cursor-pointer items-start gap-3">
                <input type="checkbox" className="mt-1 h-5 w-5 accent-[#c4f200]" checked={waiverAccepted} onChange={(e) => setWaiverAccepted(e.target.checked)} />
                <span className="text-sm text-white/80">
                  I have read and agree to the{" "}
                  <Link href="/waiver" target="_blank" className="text-volt underline">
                    participation waiver
                  </Link>{" "}
                  on behalf of the goalkeeper(s).
                </span>
              </label>
            )}
            {result && !result.ok && (
              <p role="alert" className="mt-6 rounded-lg border border-danger/50 bg-danger/10 p-4">
                {result.message}
                {result.fieldErrors && <span className="mt-1 block text-sm text-white/70">{Object.values(result.fieldErrors).join(" ")}</span>}
              </p>
            )}
            <div className="mt-10 flex justify-between">
              {backBtn(4)}
              <button type="button" className="btn btn-primary" data-assistant="submit" disabled={!policyAccepted || (waiverRequired && !waiverAccepted) || pending} onClick={submit}>
                {pending ? "Booking…" : autoConfirm ? "Book session" : "Send request"}
              </button>
            </div>
          </div>
        )}
        {step === 5 && !slot && (
          <p role="alert" className="rounded-lg border border-danger/50 bg-danger/10 p-4">
            {result?.message ?? "Please choose a time."}{" "}
            <button type="button" className="underline" onClick={() => go(2)}>
              Choose another time
            </button>
          </p>
        )}
      </div>

      <aside className="lg:col-span-4">
        <div className="card sticky top-28 p-6">
          <p className="eyebrow">Your session</p>
          <p className="display mt-2 text-3xl">{program?.name}</p>
          <dl className="mt-5 space-y-3 text-sm">
            {isGroup && (
              <div className="flex justify-between">
                <dt className="text-mute">Session size</dt>
                <dd className="font-semibold">Up to {program.maxPlayers} goalkeepers</dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="text-mute">Length</dt>
              <dd className="font-semibold">{durationMinutes} min</dd>
            </div>
            {location && (
              <div className="flex justify-between">
                <dt className="text-mute">Area</dt>
                <dd className="font-semibold">{location.name}</dd>
              </div>
            )}
            {slot && (
              <div className="flex justify-between gap-4">
                <dt className="text-mute">When</dt>
                <dd className="text-right font-semibold">
                  {DateTime.fromISO(slot.start).setZone(slot.timezone).toFormat("ccc LLL d, h:mm a")} <span className="text-mute">({zone})</span>
                </dd>
              </div>
            )}
          </dl>
          <div className="mt-6 flex items-end justify-between border-t border-line pt-5">
            <span className="text-sm text-mute">Your price (per goalkeeper)</span>
            <span className="display text-5xl text-volt" data-testid="price-total">
              {formatUSD(total)}
            </span>
          </div>
          <p className="mt-5 rounded-lg bg-volt/10 p-3 text-sm text-white/85">
            You pay only for your own goalkeeper, after the training session via Venmo{venmoUsername ? ` (@${venmoUsername})` : ""} / Zelle. Nothing is charged now.
          </p>
        </div>
      </aside>
    </div>
  );
}

function TextField({ id, label, value, onChange, error, type = "text", autoComplete, hint }: { id: string; label: string; value: string; onChange: (v: string) => void; error?: string; type?: string; autoComplete?: string; hint?: string }) {
  return (
    <div>
      <label htmlFor={id} className="field-label">
        {label}
      </label>
      <input id={id} type={type} autoComplete={autoComplete} className="field" value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-err` : hint ? `${id}-hint` : undefined} />
      {hint && !error && (
        <p id={`${id}-hint`} className="mt-1.5 text-xs text-mute">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-err`} className="mt-1.5 text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

function SelectField({ id, label, value, onChange, options, error }: { id: string; label: string; value: string; onChange: (v: string) => void; options: string[]; error?: string }) {
  return (
    <div>
      <label htmlFor={id} className="field-label">
        {label}
      </label>
      <select id={id} className="field" value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-err` : undefined}>
        <option value="">Select…</option>
        {options.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
      {error && (
        <p id={`${id}-err`} className="mt-1.5 text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
