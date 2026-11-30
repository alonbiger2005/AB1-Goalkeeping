"use client";
import { startTransition, useActionState } from "react";
import { submitInquiry, type FormState } from "@/app/actions/public";

const TOPICS = ["Private coaching", "Group training", "Soccer camps", "Club partnerships", "General question"];

export function ContactForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(submitInquiry, null);
  if (state?.ok) {
    return (
      <div role="status" className="card border-volt p-8">
        <p className="display text-4xl text-volt">Message sent</p>
        <p className="mt-3 text-white/80">{state.message}</p>
      </div>
    );
  }
  const err = state?.fieldErrors ?? {};
  return (
    <form
      action={action}
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
      className="card space-y-5 p-6 md:p-8" noValidate>
      {state && !state.ok && (
        <p role="alert" className="rounded-lg border border-danger/50 bg-danger/10 px-4 py-3 text-sm text-white">
          {state.message}
        </p>
      )}
      <div className="hidden" aria-hidden>
        <label>
          Leave empty <input name="company_website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field name="name" label="Your name" autoComplete="name" error={err.name} required />
        <Field name="email" label="Email" type="email" autoComplete="email" error={err.email} required />
        <Field name="phone" label="Phone (optional)" type="tel" autoComplete="tel" error={err.phone} />
        <div>
          <label htmlFor="topic" className="field-label">
            Topic
          </label>
          <select id="topic" name="topic" className="field" defaultValue="" required aria-invalid={Boolean(err.topic)} aria-describedby={err.topic ? "topic-err" : undefined}>
            <option value="" disabled>
              Choose a topic
            </option>
            {TOPICS.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
          {err.topic && (
            <p id="topic-err" className="mt-1.5 text-sm text-danger">
              {err.topic}
            </p>
          )}
        </div>
      </div>
      <div>
        <label htmlFor="message" className="field-label">
          Message
        </label>
        <textarea id="message" name="message" rows={6} className="field" required aria-invalid={Boolean(err.message)} aria-describedby={err.message ? "message-err" : undefined} />
        {err.message && (
          <p id="message-err" className="mt-1.5 text-sm text-danger">
            {err.message}
          </p>
        )}
      </div>
      <p className="text-xs text-mute">If you are writing about an athlete under 18, please write as their parent or guardian. Your details are only used to reply to you.</p>
      <button type="submit" className="btn btn-primary w-full sm:w-auto" disabled={pending}>
        {pending ? "Sending…" : "Send message"}
      </button>
    </form>
  );
}

function Field({ name, label, error, type = "text", autoComplete, required }: { name: string; label: string; error?: string; type?: string; autoComplete?: string; required?: boolean }) {
  return (
    <div>
      <label htmlFor={name} className="field-label">
        {label}
      </label>
      <input
        id={name}
        name={name}
        type={type}
        autoComplete={autoComplete}
        required={required}
        className="field"
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${name}-err` : undefined}
      />
      {error && (
        <p id={`${name}-err`} className="mt-1.5 text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
