# Site assistant

A floating chat assistant (bottom right) that helps visitors get around the site and fill in forms by conversation. On this site it runs **offline only**: no AI service is contacted and no API credits are used. It answers from the site's own FAQ and published About / Career / Coaching content. The widget still contains a dormant AI layer that a host could turn on by setting `endpoint` or `ai`; this site sets neither and has no AI backend route.

| File | What it is |
| --- | --- |
| `public/assistant/assistant.js` | The whole widget: one IIFE, no dependencies. Its only global is `window.siteAssistant`. |
| `public/assistant/assistant.css` | Styles, all scoped to `#asRoot`, `#asBtn`, `#asPanel` and `.as-*`. |
| `src/lib/faq.ts` | The site's FAQ (shown on the Book page) and the assistant's answers about booking and about Alon, built from the database. |
| `src/app/(site)/layout.tsx` | Passes `programs`, `phone` and `faq` to the widget in `window.siteAssistantConfig`. |
| `tests/assistant/**`, `playwright.assistant.config.ts` | A self-contained test suite that needs no Next server or database. |

## Add it to a page

Add one script tag, as `src/app/(site)/layout.tsx` does:

```tsx
import Script from "next/script";

// inside the returned JSX
<Script src="/assistant/assistant.js" strategy="lazyOnload" />
```

No stylesheet tag is needed: the script adds `<link href="…/assistant.css">` next to its own `src`. Set `cssHref: false` when the CSS is inlined, as in the static preview. The widget stays invisible until its CSS has applied. Everything runs inside `try/catch`, so a failure never breaks the page.

The widget survives Next client-side navigation. It watches `popstate`, `hashchange` and polls `location.href` every 400 ms. If React removes its root node, it puts it back.

## Configuration

Set `window.siteAssistantConfig` before the script loads, or call `siteAssistant.configure(cfg)` at any time. Every key is optional.

```js
window.siteAssistantConfig = {
  title: "AB1 Assistant",
  greeting: "Hi! …",
  endpoint: null,               // AI backend; null (this site) = AI off, nothing is ever sent
  lang: "",                     // speech language; defaults to <html lang>
  cssHref: null,                // null = auto-detect, false = never inject, or a URL
  formSelectors: ["[data-assistant-form]", "form", "#booking-steps", "main"],
  buttons: null,                // { next?: selector, submit?: selector, back?: selector }
  avoid: [],                    // extra selectors the bubble must float above
  autoSendWords: 12,            // spoken answers this short are sent automatically…
  autoSendDelay: 800,           // …this many ms after the speaker pauses
  silenceTimeout: 120000,       // the mic stops after 2 minutes of silence
  phone: "(615) 767-3883",
  programs: null,               // [{ slug, name, price (cents), min, max }] — the only source of prices
  routes: [...],                // menu tree, see below
  faq: [...],                   // offline answers, see below
  siteFacts: [...],             // short facts used in the browser-side prompt
  navigate: null,               // function (href) { … } to replace the default navigation
  ai: null,                     // AI adapter, defaults to HTTP calls to `endpoint`
  speech: null,                 // speech adapter, defaults to the Web Speech API
};
```

The public API is `window.siteAssistant`:

- `open()`, `close()`, `toggle()`, `reset()`
- `fill()` starts filling the form on the current page.
- `scan()` returns the fields it found, which helps with debugging.
- `reposition()` places the bubble again.
- `configure(cfg)`
- `state`: `{ open, mode, question, field, history, ai, listening }`, where `mode` is one of `menu | navigate | fill | qa | done`.
- `defaults`: `{ routes, faq, siteFacts }`
- `buildPrompt(task, { messages, context })` returns `{ system, messages, content }`.
- `parseJson(text)`, `normaliseEmail(text)`, `version`

### Prices

The widget never hardcodes a price. The site layout passes the live programs from the database as `programs`. The "Prices" answer, the browser-side prompt and the "Book a session" sub-menu are all built from them. Without `programs`, the assistant says prices are per goalkeeper and points to the Book a Session page.

### Menu tree

`routes` is a list of `{ label, href?, children?, say?, fill? }`.

- An item with `children` opens a sub-menu.
- An item with `href` navigates there and says `say`.
- `fill: true` starts filling the form as soon as the new page has it, which is how the "Book a session" items open a program's questionnaire.
- Typed answers that match a chip label are accepted.

To extend the default menu or FAQ, read `siteAssistant.defaults` once the script has loaded and pass a new list to `configure`. `configure` replaces whole keys; it does not merge them:

```js
const sa = window.siteAssistant;
sa.configure({ routes: [...sa.defaults.routes, { label: "Camps", href: "/camps" }] });
```

### Navigation

`navigate(href)` is used for every menu item. By default:

1. An `href` starting with `#` sets `location.hash`.
2. For any other same-origin URL, it clicks a matching `<a href>` on the page so that Next's client router handles the change.
3. Otherwise it uses `window.next.router.push` if available, and then `location.assign`.

On a full page load, `sessionStorage["siteAssistant:v1"]` keeps only `{open, pending}`, never answers, so the conversation continues on the new page.

The static preview passes its own `navigate` and hash routes such as `#book/individual`.

### Offline FAQ

`faq` is a list of `{ match: RegExp | string, answer: string, chips?: (string | {label, href})[], label?: string }`. Entries that have a `label` appear as quick chips after "Ask a question". Typed questions are matched against the list in order and the first match answers. If nothing matches, the assistant points to the phone number.

On this site the list comes from `assistantFaqs()` in `src/lib/faq.ts`:

- the Book page FAQ, word for word (payment, session length, confirmation, group sessions, locations, prices, who can book, what to bring);
- cancelling or changing a booking, open times and contact;
- questions about Alon, built from the published profile, career entries (only verified or founder-provided, never pending items) and coaching entries.

To add or change an answer, edit `src/lib/faq.ts`; the Book page and the assistant update together.

## How it finds form fields

There is no per-form code. The assistant reads the first visible container that matches `formSelectors` and asks about each field in it that is visible, enabled and empty. It handles inputs, textareas, selects, radio groups, checkbox groups, single checkboxes (asked as yes/no), file inputs, `role="radio"` groups and signature canvases.

It skips hidden, disabled, `aria-hidden` and `inert` fields, as well as `type=hidden|password|submit`. That is why the honeypot is never asked.

| Source | Used as |
| --- | --- |
| `<label for>`, a wrapping `<label>`, `aria-labelledby`, `aria-label` | The question |
| The nearest labelled `role="radiogroup"`, or the `<legend>` of a fieldset | The question for a radio or checkbox group |
| `aria-describedby`, `placeholder` | A small hint under the question |
| The nearest `fieldset`, `section` or `[data-assistant-section]` | The section, used by "Next section" |

Optional hooks, all of them attributes on the page:

- `data-assistant-form`: marks the form root and takes priority.
- `data-assistant-label` / `data-assistant-hint`: override the question or the hint. On a radio or checkbox option, `data-assistant-label` sets a short chip label (the booking form uses it so a location card becomes the chip "Brentwood / Nashville").
- `data-assistant-section`: marks a section boundary.
- `data-assistant="next" | "submit" | "back"`: marks a step's Continue, final submit and Back buttons.

  Without these, the buttons are recognised by their text: Continue/Next/Review, Book/Submit/Send…, Back.
- `data-assistant-signature` on a `<canvas>`: marks a signature field. `data-assistant-target="#hidden"` names the hidden input that should receive the PNG data URL.

Values are written the way React expects. For text, textarea and select, the native value setter from the prototype is used, followed by `input` and `change` events. Radios and checkboxes get `.click()`. Files are set through `DataTransfer`.

Before each question, the field's state is saved, so **Back** restores it. Each question has these controls:

- Skip, Back, Next section
- Clear all, which asks for confirmation first and only resets the current step
- Stop

Multi-step forms work one step at a time. When a step is done, the assistant offers **Continue**, clicks the step's own button, waits for the DOM to settle and asks about the next step. If the form marks fields `aria-invalid`, it asks those again. It never clicks the final submit button by itself: "Book session" is offered as a chip that the parent has to press.

**Recommended for the booking form:** add `data-assistant-form` to its root element, and `data-assistant="next"` / `data-assistant="submit"` to its buttons.

## AI on/off

AI is **off** on this site, by choice: the site has no AI backend and the widget's `endpoint` is `null`, so the assistant never contacts an AI service and uses no credits. It also shows no AI notices.

The widget keeps a dormant AI layer (free-form Q&A and "Fill from a description"). A host could turn it on by setting `endpoint` to a backend that answers `GET` with `{ ok: true }` and `POST { task, messages, context }` with `{ text }`, or by passing an `ai` adapter `{ available(), ask({ task, messages, context }) }`. That backend must keep its API key on the server. The test suite exercises this path against a mocked backend.

## Voice

The mic button uses `SpeechRecognition` / `webkitSpeechRecognition` and is hidden where neither is available.

- **One session.** The first tap starts one continuous session for the whole conversation, so permission is asked only once.
- **Hands-free.** Interim words appear in the input. A short answer (12 words or fewer) is sent 800 ms after the speaker pauses; longer text waits for Send. The mic keeps listening after each question.
- **Stopping.** It stops on a mic tap, when the panel closes, or after 2 minutes of silence. Typing takes over from speech.
- **Spoken e-mails.** These are normalised, so "jane at example dot com" becomes `jane@example.com`.
- **Blocked mic.** If permission is denied or the page policy blocks the mic, the widget suggests OS dictation (Windows + H, or Fn Fn on a Mac).

**Speech adapter (`speech`)**: `{ start(): Promise<void>, stop(): Promise<void>, onPartial(fn({text})), onFinal(fn({text})), onState(fn({state, reason})) }`. When one is given, it replaces Web Speech and keeps the same hands-free and auto-send behaviour.

`next.config.ts` sends `Permissions-Policy: microphone=(self)`, so the mic works on the site's own pages and stays blocked for embedded third-party frames.

## Privacy

- Nothing a visitor types leaves the browser through the assistant; answers go only into the page's own form.
- `sessionStorage` holds only whether the panel is open and any pending navigation, never answers.

## Tests

```bash
npx playwright test -c playwright.assistant.config.ts --trace off
```

The suite serves `tests/assistant/fixtures` from a small node server (port `ASSISTANT_TEST_PORT`, default 4790) and, for the dormant AI layer, mocks `/api/assistant` with `page.route`. It covers:

- open/close and accessibility (axe)
- guided multi-step fill, Back, Clear all and file upload
- a React-controlled form
- voice through a mocked SpeechRecognition and a speech adapter
- AI off by default (no requests), and the dormant AI paths against a mocked backend
- bubble placement and the phone layout
