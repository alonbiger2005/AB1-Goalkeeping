"use client";
import { startTransition, useActionState, useEffect, useRef, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import type { ActionState } from "@/app/admin/actions";

type Action = (prev: ActionState, fd: FormData) => Promise<ActionState>;

/** Form wrapper for admin server actions with inline success/error feedback. */
export function AdminForm({
  action,
  children,
  className = "",
  resetOnSuccess = false,
  confirm,
}: {
  action: Action;
  children: ReactNode;
  className?: string;
  resetOnSuccess?: boolean;
  confirm?: string;
}) {
  const [state, formAction] = useActionState<ActionState, FormData>(action, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok && resetOnSuccess) ref.current?.reset();
  }, [state, resetOnSuccess]);
  return (
    <form
      ref={ref}
      action={formAction}
      className={className}
      onSubmit={(e) => {
        // Submit manually so React does not auto-reset fields (keeps input on validation errors).
        e.preventDefault();
        if (confirm && !window.confirm(confirm)) return;
        const fd = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
        startTransition(() => formAction(fd));
      }}
    >
      {children}
      <Feedback state={state} />
    </form>
  );
}

export function Feedback({ state }: { state: ActionState }) {
  if (!state) return null;
  return (
    <div className="mt-3 space-y-2" aria-live="polite">
      <p role={state.ok ? "status" : "alert"} className={`rounded-md px-3 py-2 text-sm ${state.ok ? "bg-ok/15 text-ok" : "bg-danger/15 text-danger"}`}>
        {state.message}
      </p>
      {state.warning && <p className="rounded-md bg-warn/15 px-3 py-2 text-sm text-warn">{state.warning}</p>}
    </div>
  );
}

export function Submit({ children, variant = "primary", className = "" }: { children: ReactNode; variant?: "primary" | "outline" | "danger"; className?: string }) {
  const { pending } = useFormStatus();
  const styles = {
    primary: "bg-volt text-ink hover:bg-white",
    outline: "border border-line text-white hover:border-white",
    danger: "border border-danger/60 text-danger hover:bg-danger hover:text-white",
  };
  return (
    <button type="submit" disabled={pending} className={`inline-flex min-h-10 items-center justify-center rounded-md px-4 text-sm font-semibold transition-colors disabled:opacity-50 ${styles[variant]} ${className}`}>
      {pending ? "Working…" : children}
    </button>
  );
}
