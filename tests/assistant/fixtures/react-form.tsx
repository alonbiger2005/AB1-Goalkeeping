/* React 19 fixture that mirrors the structure of src/components/booking/BookingForm.tsx:
 * controlled inputs, visually hidden radio cards, an ARIA radiogroup of buttons,
 * calendar radios with disabled days, one step in the DOM at a time, and a
 * final "Book session" button. Bundled on request by tests/assistant/server.mjs. */
import { useState } from "react";
import { createRoot } from "react-dom/client";

const PROGRAMS = [
  { id: "p1", name: "Individual Training", range: "1 goalkeeper", price: "$70", max: 1 },
  { id: "p2", name: "Small-Group Training", range: "2–3 goalkeepers", price: "$55", max: 3 },
];
const DAYS = [
  { iso: "2026-12-14", label: "Monday, December 14", count: 0 },
  { iso: "2026-12-15", label: "Tuesday, December 15", count: 2 },
  { iso: "2026-12-16", label: "Wednesday, December 16", count: 1 },
];
const TIMES = ["9:00 AM", "10:30 AM"];
const AGES = ["U9–U10", "U11–U12", "U13–U14"];

function App() {
  const [step, setStep] = useState(0);
  const [programId, setProgramId] = useState("p2");
  const [players, setPlayers] = useState(1);
  const [date, setDate] = useState<string | null>(null);
  const [time, setTime] = useState<string | null>(null);
  const [d, setD] = useState({ athleteName: "", ageGroup: "", guardianEmail: "" });
  const [policy, setPolicy] = useState(false);
  const [booked, setBooked] = useState(false);
  const program = PROGRAMS.find((p) => p.id === programId)!;

  const state = { step, programId, players, date, time, ...d, policy, booked };
  const btn = (label: string, enabled: boolean, onClick: () => void) => (
    <button type="button" disabled={!enabled} onClick={onClick}>
      {label}
    </button>
  );

  return (
    <div id="booking-steps">
      <pre data-testid="react-state" hidden>
        {JSON.stringify(state)}
      </pre>
      {booked ? (
        <div role="status">
          <p>You&apos;re booked!</p>
        </div>
      ) : step === 0 ? (
        <fieldset>
          <legend>Which session?</legend>
          {PROGRAMS.map((p) => (
            <label key={p.id} className="card">
              <input type="radio" name="program" value={p.id} className="sr-only" checked={programId === p.id} onChange={() => setProgramId(p.id)} />
              <span className="block">{p.range}</span>
              <span className="block">{p.name}</span>
              <span className="block">{p.price}</span>
            </label>
          ))}
          {program.max > 1 && (
            <div>
              <p id="players-label">How many goalkeepers are you booking?</p>
              <div role="radiogroup" aria-labelledby="players-label">
                {Array.from({ length: program.max }, (_, i) => i + 1).map((n) => (
                  <button key={n} type="button" role="radio" aria-checked={players === n} onClick={() => setPlayers(n)}>
                    {n}
                  </button>
                ))}
              </div>
            </div>
          )}
          {btn("Continue", true, () => setStep(1))}
        </fieldset>
      ) : step === 1 ? (
        <div>
          <h2>Pick a date &amp; time</h2>
          <div role="radiogroup" aria-label="Date">
            {DAYS.map((x) => (
              <label key={x.iso}>
                <input
                  type="radio"
                  name="date"
                  value={x.iso}
                  className="sr-only"
                  disabled={x.count === 0}
                  checked={date === x.iso}
                  aria-label={`${x.label}${x.count ? `, ${x.count} times available` : ", no availability"}`}
                  onChange={() => {
                    setDate(x.iso);
                    setTime(null);
                  }}
                />
                {x.iso.slice(-2)}
              </label>
            ))}
          </div>
          {date && (
            <div role="radiogroup" aria-label="Time">
              {TIMES.map((t) => (
                <label key={t}>
                  <input type="radio" name="time" value={t} className="sr-only" checked={time === t} onChange={() => setTime(t)} />
                  {t}
                  <span className="block">2 of 3 spots left</span>
                </label>
              ))}
            </div>
          )}
          {btn("Back", true, () => setStep(0))}
          {btn("Continue", Boolean(time), () => setStep(2))}
        </div>
      ) : step === 2 ? (
        <div>
          <h2>About the goalkeeper</h2>
          <label htmlFor="athleteName">Goalkeeper&apos;s name</label>
          <input id="athleteName" value={d.athleteName} onChange={(e) => setD({ ...d, athleteName: e.target.value })} />
          <label htmlFor="ageGroup">Age group</label>
          <select id="ageGroup" value={d.ageGroup} onChange={(e) => setD({ ...d, ageGroup: e.target.value })}>
            <option value="">Select…</option>
            {AGES.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
          <label htmlFor="guardianEmail">Parent / guardian email</label>
          <input id="guardianEmail" type="email" value={d.guardianEmail} onChange={(e) => setD({ ...d, guardianEmail: e.target.value })} />
          {btn("Back", true, () => setStep(1))}
          {btn("Review booking", true, () => setStep(3))}
        </div>
      ) : (
        <div>
          <h2>Review &amp; book</h2>
          <label>
            <input type="checkbox" checked={policy} onChange={(e) => setPolicy(e.target.checked)} /> I am the parent or legal guardian and I agree to the privacy notice.
          </label>
          {btn("Back", true, () => setStep(2))}
          {btn("Book session", policy, () => setBooked(true))}
        </div>
      )}
    </div>
  );
}

createRoot(document.getElementById("app")!).render(<App />);
