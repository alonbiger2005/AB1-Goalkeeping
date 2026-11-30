"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { respondProposalAction, type FormState } from "@/app/actions/public";

export function ProposalResponse({ reference, token }: { reference: string; token: string }) {
  const [state, setState] = useState<FormState>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  const respond = (accept: boolean) =>
    start(async () => {
      const r = await respondProposalAction(reference, token, accept);
      setState(r);
      if (r?.ok) router.refresh();
    });
  return (
    <div className="mt-6">
      {state && (
        <p role="status" className={`mb-4 rounded-lg p-3 text-sm ${state.ok ? "bg-volt/10" : "border border-danger/50 bg-danger/10"}`}>
          {state.message}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <button type="button" className="btn btn-primary" disabled={pending} onClick={() => respond(true)}>
          Accept new time
        </button>
        <button type="button" className="btn btn-outline" disabled={pending} onClick={() => respond(false)}>
          Decline
        </button>
      </div>
    </div>
  );
}
