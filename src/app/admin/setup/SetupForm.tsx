"use client";
import { startTransition, useActionState } from "react";
import { createOwnerAction, type SetupState } from "./actions";

export function SetupForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState<SetupState, FormData>(createOwnerAction, null);
  return (
    <form
      action={action}
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
      className="mt-6 space-y-4"
    >
      <input type="hidden" name="token" value={token} />
      <label className="block">
        <span className="field-label">Your name</span>
        <input name="name" autoComplete="name" required defaultValue="Alon Biger" className="field" />
      </label>
      <label className="block">
        <span className="field-label">Email</span>
        <input name="email" type="email" autoComplete="username" required className="field" />
      </label>
      <label className="block">
        <span className="field-label">Password</span>
        <input name="password" type="password" autoComplete="new-password" required minLength={12} className="field" aria-describedby="pw-hint" />
        <span id="pw-hint" className="mt-1 block text-xs text-mute">
          At least 12 characters, with letters and numbers.
        </span>
      </label>
      <label className="block">
        <span className="field-label">Confirm password</span>
        <input name="confirm" type="password" autoComplete="new-password" required minLength={12} className="field" />
      </label>
      {state && !state.ok && (
        <p role="alert" className="rounded-md bg-danger/15 px-3 py-2 text-sm text-danger">
          {state.message}
        </p>
      )}
      <button type="submit" className="btn btn-primary w-full" disabled={pending}>
        {pending ? "Creating…" : "Create account & sign in"}
      </button>
    </form>
  );
}
