"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { cancelBookingAction, type FormState } from "@/app/actions/public";

/** Parent cancels their own booking (two taps: Cancel booking → Yes, cancel it). */
export function CancelBooking({ reference, token }: { reference: string; token: string }) {
  const [asking, setAsking] = useState(false);
  const [state, setState] = useState<FormState>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  const cancel = () =>
    start(async () => {
      const r = await cancelBookingAction(reference, token);
      setState(r);
      // Reload to the cancelled state; the page keeps the confirmation message on screen.
      if (r?.ok) router.replace(`/booking/${encodeURIComponent(reference)}?t=${encodeURIComponent(token)}&done=cancelled`, { scroll: false });
    });
  return (
    <div className="card p-6">
      <p className="eyebrow">Can&apos;t make it?</p>
      <p className="mt-2 text-white/80">Cancel any time before the session starts. Alon is notified and the spot opens up for another goalkeeper.</p>
      {state && (
        <p role="status" className={`mt-4 rounded-lg p-3 text-sm ${state.ok ? "bg-volt/10" : "border border-danger/50 bg-danger/10"}`}>
          {state.message}
        </p>
      )}
      {!state?.ok && (
        <div className="mt-5 flex flex-wrap gap-3">
          {asking ? (
            <>
              <button type="button" className="btn border border-danger bg-danger/15 text-white hover:bg-danger/30" disabled={pending} onClick={cancel}>
                {pending ? "Cancelling…" : "Yes, cancel this session"}
              </button>
              <button type="button" className="btn btn-outline" disabled={pending} onClick={() => setAsking(false)}>
                Keep my booking
              </button>
            </>
          ) : (
            <button type="button" className="btn btn-outline" onClick={() => setAsking(true)}>
              Cancel booking
            </button>
          )}
        </div>
      )}
    </div>
  );
}
