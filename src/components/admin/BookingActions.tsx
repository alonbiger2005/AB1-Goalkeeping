"use client";
import { startTransition, useActionState, useState, type ReactNode } from "react";
import { bookingAction, type ActionState } from "@/app/admin/actions";
import { Feedback, Submit } from "./ui";

type Props = {
  id: string;
  status: string;
  paymentStatus: string;
  syncStatus: string;
  hasEvent: boolean;
  totalDollars: number;
  defaultWhen: string;
  zone: string;
  notes: string;
};

export function BookingActions(p: Props) {
  // One shared action state so the result stays visible even after the
  // submitting form disappears (e.g. "Approve" once a booking is confirmed).
  const [state, formAction] = useActionState<ActionState, FormData>(bookingAction, null);
  const [panel, setPanel] = useState<string | null>(null);
  const toggle = (k: string) => setPanel((v) => (v === k ? null : k));
  const isOpen = ["pending", "proposed"].includes(p.status);

  return (
    <div className="space-y-5">
      <Feedback state={state} />
      <div className="flex flex-wrap gap-2">
        {p.status === "pending" && (
          <ActForm formAction={formAction}>
            <Hidden id={p.id} op="approve" />
            <Submit>Approve & add to calendar</Submit>
          </ActForm>
        )}
        {isOpen && (
          <>
            <button type="button" className="min-h-10 rounded-md border border-line px-4 text-sm font-semibold hover:border-white" onClick={() => toggle("propose")} aria-expanded={panel === "propose"}>
              Propose different time
            </button>
            <button type="button" className="min-h-10 rounded-md border border-line px-4 text-sm font-semibold hover:border-white" onClick={() => toggle("decline")} aria-expanded={panel === "decline"}>
              Decline
            </button>
          </>
        )}
        {p.status === "confirmed" && (
          <>
            <button type="button" className="min-h-10 rounded-md border border-line px-4 text-sm font-semibold hover:border-white" onClick={() => toggle("reschedule")} aria-expanded={panel === "reschedule"}>
              Reschedule
            </button>
            <ActForm formAction={formAction} confirm="Mark this session as completed?">
              <Hidden id={p.id} op="complete" />
              <Submit variant="outline">Mark completed</Submit>
            </ActForm>
          </>
        )}
        {["confirmed", "completed", "cancelled"].includes(p.status) && (
          <button type="button" className="min-h-10 rounded-md border border-line px-4 text-sm font-semibold hover:border-white" onClick={() => toggle("payment")} aria-expanded={panel === "payment"}>
            Record payment
          </button>
        )}
        {["pending", "proposed", "confirmed"].includes(p.status) && (
          <button type="button" className="min-h-10 rounded-md border border-danger/60 px-4 text-sm font-semibold text-danger hover:bg-danger hover:text-white" onClick={() => toggle("cancel")} aria-expanded={panel === "cancel"}>
            Cancel booking
          </button>
        )}
        {(p.syncStatus === "error" || p.syncStatus === "conflict" || (p.status === "confirmed" && p.syncStatus === "not_connected")) && (
          <ActForm formAction={formAction}>
            <Hidden id={p.id} op="retry_calendar" />
            <Submit variant="outline">{p.syncStatus === "conflict" ? "Restore calendar event to booking time" : "Retry calendar sync"}</Submit>
          </ActForm>
        )}
        {p.syncStatus === "conflict" && (
          <ActForm formAction={formAction}>
            <Hidden id={p.id} op="ack_conflict" />
            <Submit variant="outline">Acknowledge (keep as is)</Submit>
          </ActForm>
        )}
      </div>

      {p.status === "pending" && (
        <ActForm formAction={formAction} className="rounded-lg border border-line p-4">
          <Hidden id={p.id} op="approve" />
          <p className="mb-2 text-sm text-mute">Availability is re-checked against your rules and Google Calendar before approving.</p>
          <Force />
          <div className="mt-3">
            <Submit variant="outline">Approve with override</Submit>
          </div>
        </ActForm>
      )}

      {panel === "propose" && (
        <ActForm formAction={formAction} className="space-y-3 rounded-lg border border-line p-4">
          <Hidden id={p.id} op="propose" />
          <label className="block">
            <span className="field-label">New time ({p.zone})</span>
            <input type="datetime-local" name="when" defaultValue={p.defaultWhen} className="field" required />
          </label>
          <label className="block">
            <span className="field-label">Message to parent (optional)</span>
            <textarea name="message" rows={2} className="field" />
          </label>
          <Force />
          <Submit>Send proposal</Submit>
        </ActForm>
      )}
      {panel === "reschedule" && (
        <ActForm formAction={formAction} className="space-y-3 rounded-lg border border-line p-4">
          <Hidden id={p.id} op="reschedule" />
          <label className="block">
            <span className="field-label">New time ({p.zone})</span>
            <input type="datetime-local" name="when" defaultValue={p.defaultWhen} className="field" required />
          </label>
          <p className="text-xs text-mute">Google Calendar is updated first; the booking only changes if that succeeds. The parent is emailed.</p>
          <Force />
          <Submit>Reschedule</Submit>
        </ActForm>
      )}
      {panel === "decline" && (
        <ActForm formAction={formAction} className="space-y-3 rounded-lg border border-line p-4">
          <Hidden id={p.id} op="decline" />
          <label className="block">
            <span className="field-label">Reason (optional, sent to the parent)</span>
            <textarea name="reason" rows={2} className="field" />
          </label>
          <Submit variant="danger">Decline request</Submit>
        </ActForm>
      )}
      {panel === "cancel" && (
        <ActForm formAction={formAction} className="space-y-3 rounded-lg border border-line p-4" confirm="Cancel this booking?">
          <Hidden id={p.id} op="cancel" />
          <label className="block">
            <span className="field-label">Reason (optional, sent to the parent)</span>
            <textarea name="reason" rows={2} className="field" />
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="notify" defaultChecked className="accent-[#c4f200]" /> Email the parent
          </label>
          <p className="text-xs text-mute">{p.hasEvent ? "The linked Google Calendar event will be removed." : "No calendar event is linked."}</p>
          <Submit variant="danger">Cancel booking</Submit>
        </ActForm>
      )}
      {panel === "payment" && (
        <ActForm formAction={formAction} className="grid gap-3 rounded-lg border border-line p-4 sm:grid-cols-2">
          <Hidden id={p.id} op="payment" />
          <p className="text-sm text-mute sm:col-span-2">Only record a payment after you have verified it in Venmo or Zelle.</p>
          <label className="block">
            <span className="field-label">Status</span>
            <select name="status" className="field" defaultValue="paid">
              <option value="paid">Paid</option>
              <option value="waived">Waived</option>
              <option value="refunded">Refunded</option>
              <option value="unpaid">Unpaid (undo)</option>
            </select>
          </label>
          <label className="block">
            <span className="field-label">Amount ($)</span>
            <input name="amount" type="number" step="0.01" min="0" defaultValue={p.totalDollars} className="field" />
          </label>
          <label className="block">
            <span className="field-label">Method</span>
            <select name="method" className="field" defaultValue="venmo">
              <option value="venmo">Venmo</option>
              <option value="zelle">Zelle</option>
              <option value="cash">Cash</option>
              <option value="other">Other</option>
            </select>
          </label>
          <label className="block">
            <span className="field-label">Note (e.g. Venmo or Zelle transaction ID)</span>
            <input name="note" className="field" />
          </label>
          <div className="sm:col-span-2">
            <Submit>Save payment</Submit>
          </div>
        </ActForm>
      )}

      <ActForm formAction={formAction} className="space-y-2">
        <Hidden id={p.id} op="notes" />
        <label className="block">
          <span className="field-label">Private notes</span>
          <textarea name="notes" rows={3} defaultValue={p.notes} className="field" />
        </label>
        <Submit variant="outline">Save notes</Submit>
      </ActForm>
    </div>
  );
}

function Hidden({ id, op }: { id: string; op: string }) {
  return (
    <>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="op" value={op} />
    </>
  );
}

function Force() {
  return (
    <label className="flex items-center gap-2 text-xs text-mute">
      <input type="checkbox" name="force" className="accent-[#c4f200]" /> Override availability rules / calendar busy time (never overlaps another booking)
    </label>
  );
}

function ActForm({
  formAction,
  children,
  className,
  confirm,
  onDone,
}: {
  formAction: (fd: FormData) => void;
  children: ReactNode;
  className?: string;
  confirm?: string;
  onDone?: () => void;
}) {
  return (
    <form
      action={formAction}
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        if (confirm && !window.confirm(confirm)) return;
        const fd = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
        startTransition(() => {
          formAction(fd);
          onDone?.();
        });
      }}
    >
      {children}
    </form>
  );
}
