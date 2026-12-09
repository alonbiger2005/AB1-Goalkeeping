import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page, type Route } from "@playwright/test";

/* eslint-disable @typescript-eslint/no-explicit-any */

const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==", "base64");

function chip(page: Page, name: string | RegExp) {
  return page.locator("#asChips").getByRole("button", { name, exact: typeof name === "string" });
}
function lastQuestion(page: Page) {
  return page.locator("#asLog .as-bot .as-text").last();
}
async function openAssistant(page: Page) {
  await page.locator("#asBtn").click();
  await expect(page.locator("#asPanel")).toBeVisible();
}
async function answer(page: Page, text: string) {
  await page.locator("#asInput").fill(text);
  await page.locator("#asInput").press("Enter");
}
async function startFill(page: Page) {
  await openAssistant(page);
  await chip(page, "Fill in this form").click();
}
const fixtureState = (page: Page) => page.evaluate(() => (window as any).__fixture.state);

/** Mocks /api/assistant. GET = health; POST is answered by `post`. */
async function mockBackend(page: Page, health: boolean, post?: (body: any, route: Route) => Promise<void> | void) {
  const posted: any[] = [];
  // AI is off by default; these tests turn it on by giving the widget an endpoint.
  await page.addInitScript(() => {
    let v: any = { endpoint: "/api/assistant" };
    Object.defineProperty(window, "siteAssistantConfig", { configurable: true, get: () => v, set: (x) => (v = { endpoint: "/api/assistant", ...x }) });
  });
  await page.route("**/api/assistant", async (route) => {
    const req = route.request();
    if (req.method() === "GET") return route.fulfill({ json: { ok: health } });
    const body = req.postDataJSON();
    posted.push(body);
    if (post) return post(body, route);
    return route.fulfill({ status: 500, json: { error: "not mocked" } });
  });
  return posted;
}

test.describe("widget shell", () => {
  test("opens, focuses the input, closes with Escape", async ({ page }) => {
    await page.goto("/");
    const btn = page.locator("#asBtn");
    await expect(btn).toBeVisible();
    await expect(btn).toHaveAttribute("aria-expanded", "false");
    await openAssistant(page);
    await expect(btn).toHaveAttribute("aria-expanded", "true");
    await expect(page.locator("#asInput")).toBeFocused();
    await expect(page.locator("#asLog")).toHaveAttribute("role", "log");
    await expect(page.locator("#asLog")).toHaveAttribute("aria-live", "polite");
    await expect(page.locator("#asLog")).toContainText("fill in a form with you");
    await expect(page.locator("#asNote")).toHaveCount(0);
    await expect(page.locator("#asSub")).toContainText("Find a training, book a session, or ask a question");
    await page.keyboard.press("Escape");
    await expect(page.locator("#asPanel")).toBeHidden();
    await expect(btn).toBeFocused();
    // Reopening keeps the conversation.
    await btn.click();
    await expect(page.locator("#asLog .as-bot")).toHaveCount(1);
  });

  for (const theme of ["dark", "light"]) {
    test(`has no serious accessibility issues (${theme} page)`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(`/?theme=${theme}`);
      await openAssistant(page);
      await chip(page, "Fill in this form").click();
      await expect(lastQuestion(page)).toContainText("Which session?");
      const results = await new AxeBuilder({ page: page as unknown as ConstructorParameters<typeof AxeBuilder>[0]["page"] }).include("#asRoot").analyze();
      const bad = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
      expect(bad.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
    });
  }

  test("exposes only window.siteAssistant", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("#asBtn")).toBeVisible();
    const api = await page.evaluate(() => {
      const sa = (window as any).siteAssistant;
      return { keys: Object.keys(sa).sort(), state: sa.state, hasRoot: !!document.getElementById("asRoot") };
    });
    expect(api.hasRoot).toBe(true);
    expect(api.keys).toEqual(expect.arrayContaining(["open", "close", "state", "configure", "buildPrompt"]));
    expect(api.state.mode).toBe("menu");
  });
});

test.describe("guided form filling", () => {
  test("fills the whole multi-step form by conversation", async ({ page }) => {
    await page.goto("/");
    await startFill(page);

    await expect(lastQuestion(page)).toHaveText("Which session?");
    await chip(page, /Small-Group Training/).click();
    await expect(page.locator('input[name="program"][value="small-group"]')).toBeChecked();
    await expect(lastQuestion(page)).toContainText("That's everything on this step");
    await chip(page, "Continue").click();

    await expect(lastQuestion(page)).toHaveText("Goalkeeper's name");
    await answer(page, "Jamie Doe");
    await expect(page.locator("#athleteName")).toHaveValue("Jamie Doe");

    await expect(lastQuestion(page)).toHaveText("Age group");
    await chip(page, "U11–U12").click();
    await expect(page.locator("#ageGroup")).toHaveValue("U11–U12");

    await expect(lastQuestion(page)).toHaveText("Focus areas");
    await chip(page, "Diving").click();
    await chip(page, "Crosses").click();
    await expect(chip(page, "Diving")).toHaveAttribute("aria-pressed", "true");
    await chip(page, "Done").click();
    await expect(page.locator('input[value="Diving"]')).toBeChecked();
    await expect(page.locator('input[value="Crosses"]')).toBeChecked();
    await expect(page.locator('input[value="Footwork"]')).not.toBeChecked();

    await expect(lastQuestion(page)).toHaveText("Training goals (optional)");
    await expect(page.locator("#asLog .as-bot").last().locator(".as-hint")).toContainText("e.g. improve diving technique");
    await answer(page, "Better footwork");
    await expect(page.locator("#goals")).toHaveValue("Better footwork");

    await expect(lastQuestion(page)).toHaveText("Photo of the goalkeeper (optional)");
    await chip(page, "Skip").click();
    await chip(page, "Continue").click();

    await expect(lastQuestion(page)).toHaveText("Parent / guardian name");
    await answer(page, "Pat Doe");
    await expect(lastQuestion(page)).toHaveText("Parent / guardian email");
    await answer(page, "not an email");
    await expect(lastQuestion(page)).toContainText("doesn't look like an e-mail");
    await answer(page, "pat@example.com");
    await expect(lastQuestion(page)).toHaveText("Contact phone");
    await answer(page, "615-555-0100");
    await chip(page, "Review booking").click();

    await expect(lastQuestion(page)).toContainText("I am the parent or legal guardian");
    await chip(page, "Yes").click();
    await expect(page.locator("#policy")).toBeChecked();

    const log = page.locator("#asLog");
    await expect(log).toContainText("Here's what's filled in:");
    await expect(log).toContainText("Goalkeeper's name: Jamie Doe");
    await expect(log).toContainText("Parent / guardian email: pat@example.com");
    await expect(log).toContainText("I won't send anything until you do");
    // The final submit is never clicked automatically.
    expect((await fixtureState(page)).booked).toBe(false);
    await chip(page, "Book session").click();
    await expect(page.getByRole("status")).toContainText("You're booked!");
    await expect(log).toContainText("You're booked!");

    const state = await fixtureState(page);
    expect(state).toMatchObject({
      program: "small-group",
      athleteName: "Jamie Doe",
      ageGroup: "U11–U12",
      focus: ["Diving", "Crosses"],
      goals: "Better footwork",
      guardianName: "Pat Doe",
      guardianEmail: "pat@example.com",
      guardianPhone: "615-555-0100",
      policy: true,
      booked: true,
    });
  });

  test("Back returns to the previous question and restores that field", async ({ page }) => {
    await page.goto("/?step=1");
    await startFill(page);
    await expect(lastQuestion(page)).toHaveText("Goalkeeper's name");
    await answer(page, "Jamie");
    await expect(lastQuestion(page)).toHaveText("Age group");
    // Typed answers that match a choice are accepted.
    await answer(page, "u11-u12");
    await expect(page.locator("#ageGroup")).toHaveValue("U11–U12");
    await expect(lastQuestion(page)).toHaveText("Focus areas");

    await chip(page, "Back").click();
    await expect(lastQuestion(page)).toHaveText("Age group");
    await expect(page.locator("#ageGroup")).toHaveValue("");
    expect((await fixtureState(page)).ageGroup).toBe("");

    await chip(page, "Back").click();
    await expect(lastQuestion(page)).toHaveText("Goalkeeper's name");
    await expect(page.locator("#athleteName")).toHaveValue("");
    expect((await fixtureState(page)).athleteName).toBe("");

    await answer(page, "Sam");
    await expect(page.locator("#athleteName")).toHaveValue("Sam");
    await expect(lastQuestion(page)).toHaveText("Age group");
  });

  test("Clear all asks first, then resets and restarts", async ({ page }) => {
    await page.goto("/?step=1");
    await startFill(page);
    await answer(page, "Jamie");
    await chip(page, "U9–U10").click();
    await expect(lastQuestion(page)).toHaveText("Focus areas");

    await chip(page, "Clear all").click();
    await expect(lastQuestion(page)).toContainText("Clear every answer");
    await chip(page, "No, keep my answers").click();
    await expect(page.locator("#athleteName")).toHaveValue("Jamie");
    await expect(lastQuestion(page)).toHaveText("Focus areas");

    await chip(page, "Clear all").click();
    await chip(page, "Yes, clear everything").click();
    await expect(page.locator("#athleteName")).toHaveValue("");
    await expect(page.locator("#ageGroup")).toHaveValue("");
    await expect(lastQuestion(page)).toHaveText("Goalkeeper's name");
    expect(await fixtureState(page)).toMatchObject({ athleteName: "", ageGroup: "" });
  });

  test("file questions upload into the form's own file input", async ({ page }) => {
    await page.goto("/?step=1");
    await startFill(page);
    await answer(page, "Jamie");
    await chip(page, "U9–U10").click();
    await chip(page, "Done").click(); // nothing picked = skip
    await chip(page, "Skip").click(); // goals
    await expect(lastQuestion(page)).toHaveText("Photo of the goalkeeper (optional)");
    await expect(page.locator("#asLog .as-drop")).toBeVisible();
    await page.locator("#asLog input[type=file]").setInputFiles({ name: "keeper.png", mimeType: "image/png", buffer: PNG });
    await expect(page.locator("#asLog img.as-thumb")).toBeVisible();
    const name = await page.evaluate(() => (document.getElementById("photo") as HTMLInputElement).files?.[0]?.name);
    expect(name).toBe("keeper.png");
    expect((await fixtureState(page)).photo).toBe("keeper.png");
    await expect(chip(page, "Continue")).toBeVisible();
  });

  test("Continue with a missing required answer re-asks it", async ({ page }) => {
    await page.goto("/?step=1");
    await startFill(page);
    await chip(page, "Next section").click(); // skip everything on this step
    await chip(page, "Continue").click();
    await expect(page.locator("#asLog")).toContainText("The form needs a fix first");
    await expect(lastQuestion(page)).toHaveText("Goalkeeper's name");
  });

  test("hash-routed host: configured routes navigate, then the form continues", async ({ page }) => {
    await page.goto("/hash.html");
    await openAssistant(page);
    await chip(page, "Book").click();
    await expect(lastQuestion(page)).toHaveText("Which program?");
    await chip(page, "Individual").click();
    await expect(page).toHaveURL(/#book\/individual$/);
    expect(await page.evaluate(() => (window as any).__navigated)).toEqual(["#book/individual"]);
    await expect(lastQuestion(page)).toHaveText("Goalkeeper's name");
    await answer(page, "Mia");
    await expect(page.locator("#kid")).toHaveValue("Mia");
    await expect(lastQuestion(page)).toHaveText("Preferred day");
    await answer(page, "sunday");
    await expect(page.locator("#when")).toHaveValue("Sunday");
    await expect(page.locator("#asLog")).toContainText("Preferred day: Sunday");
    await chip(page, "Send request").click();
    await expect(page.locator("#done")).toBeVisible();
    await expect(page.locator("#asLog")).toContainText("Request sent.");
  });
});

test.describe("React-controlled form (mirrors BookingForm)", () => {
  test("writes reach React state: radio cards, ARIA radios, calendar radios, select, text, checkbox", async ({ page, request }) => {
    const bundle = await request.get("/react-form.js");
    test.skip(!bundle.ok(), "esbuild is not installed, so the React fixture can't be bundled");
    await page.goto("/react.html");
    const reactState = async () => JSON.parse((await page.getByTestId("react-state").textContent()) ?? "{}");
    await expect(page.locator("#booking-steps")).toBeVisible();
    await startFill(page);

    // Step 0 is pre-filled (program + players), like /book?program=…
    await expect(lastQuestion(page)).toContainText("Everything on this step is already filled in");
    await chip(page, "Change an answer").click();
    await chip(page, "How many goalkeepers are you booking?").click();
    await chip(page, "2").click();
    await expect.poll(async () => (await reactState()).players).toBe(2);
    await chip(page, "Continue").click();

    // Calendar: disabled days are not offered; the time radios appear after a date is picked.
    await expect(lastQuestion(page)).toHaveText("Date");
    await expect(chip(page, /Monday, December 14/)).toHaveCount(0);
    await chip(page, /Wednesday, December 16/).click();
    await expect(lastQuestion(page)).toHaveText("Time");
    await chip(page, /10:30 AM/).click();
    await expect.poll(async () => (await reactState()).time).toBe("10:30 AM");
    await chip(page, "Continue").click();

    await expect(lastQuestion(page)).toHaveText("Goalkeeper's name");
    await answer(page, "Jamie Doe");
    await expect.poll(async () => (await reactState()).athleteName).toBe("Jamie Doe");
    await answer(page, "u13-u14");
    await expect.poll(async () => (await reactState()).ageGroup).toBe("U13–U14");
    // Back restores the React-controlled select.
    await chip(page, "Back").click();
    await expect(lastQuestion(page)).toHaveText("Age group");
    await expect.poll(async () => (await reactState()).ageGroup).toBe("");
    await chip(page, "U11–U12").click();
    await answer(page, "jamie at example dot com");
    await expect.poll(async () => (await reactState()).guardianEmail).toBe("jamie@example.com");
    await chip(page, "Review booking").click();

    await expect(lastQuestion(page)).toContainText("I am the parent or legal guardian");
    await answer(page, "yes");
    await expect.poll(async () => (await reactState()).policy).toBe(true);
    await expect(page.locator("#asLog")).toContainText("Time: 10:30 AM");
    expect((await reactState()).booked).toBe(false);
    await chip(page, "Book session").click();
    await expect(page.getByRole("status")).toContainText("You're booked!");
    expect(await reactState()).toMatchObject({ programId: "p2", players: 2, date: "2026-12-16", time: "10:30 AM", athleteName: "Jamie Doe", ageGroup: "U11–U12", policy: true, booked: true });
  });
});

test.describe("voice input", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as any;
      w.__sr = [];
      class MockRecognition {
        continuous = false;
        interimResults = false;
        lang = "";
        starts = 0;
        aborted = 0;
        results: any[] = [];
        onresult: any = null;
        onerror: any = null;
        onend: any = null;
        constructor() {
          w.__sr.push(this);
        }
        start() {
          this.starts++;
          if (w.__blockMic) setTimeout(() => this.onerror && this.onerror({ error: "not-allowed" }), 10);
        }
        stop() {
          if (this.onend) this.onend();
        }
        abort() {
          this.aborted++;
        }
        emit(text: string, isFinal: boolean) {
          const item = Object.assign([{ transcript: text, confidence: 0.9 }], { isFinal });
          const last = this.results[this.results.length - 1];
          if (last && !last.isFinal) this.results[this.results.length - 1] = item;
          else this.results.push(item);
          if (this.onresult) this.onresult({ resultIndex: this.results.length - 1, results: this.results.slice() });
        }
      }
      w.SpeechRecognition = MockRecognition;
      w.webkitSpeechRecognition = MockRecognition;
      w.__speak = (t: string, isFinal = true) => w.__sr[w.__sr.length - 1].emit(t, isFinal);
    });
  });

  test("one hands-free session: auto-send after a pause, spoken e-mail, long text waits", async ({ page }) => {
    await page.goto("/?step=2");
    await startFill(page);
    await expect(lastQuestion(page)).toHaveText("Parent / guardian name");
    await page.locator("#asMic").click();
    await expect(page.locator("#asMic")).toHaveAttribute("aria-pressed", "true");

    await page.evaluate(() => (window as any).__speak("Pat", false)); // interim words live in the input
    await expect(page.locator("#asInput")).toHaveValue("Pat");
    await page.evaluate(() => (window as any).__speak("Pat Doe", true));
    await expect(page.locator("#guardianName")).toHaveValue("Pat Doe"); // auto-sent ~800 ms after the pause

    await expect(lastQuestion(page)).toHaveText("Parent / guardian email");
    await page.evaluate(() => (window as any).__speak("pat dot doe at example dot com", false));
    await expect(page.locator("#asInput")).toHaveValue("pat.doe@example.com");
    await expect(page.locator("#guardianEmail")).toHaveValue("pat.doe@example.com");
    // The browser finalising the words we already sent must not leak into the next answer.
    await page.evaluate(() => (window as any).__speak("pat dot doe at example dot com", true));

    await expect(lastQuestion(page)).toHaveText("Contact phone");
    await page.evaluate(() => (window as any).__speak("615 555 0100", true));
    await expect(page.locator("#guardianPhone")).toHaveValue("615 555 0100");

    await expect(chip(page, "Review booking")).toBeVisible();
    const long = "my son has played for three years and would like to work on crosses and footwork";
    await page.evaluate((t) => (window as any).__speak(t, true), long);
    await page.waitForTimeout(1500);
    await expect(page.locator("#asInput")).toHaveValue(long);
    await expect(page.locator("#asLog .as-user", { hasText: long })).toHaveCount(0);

    const sessions = await page.evaluate(() => (window as any).__sr.map((r: any) => ({ starts: r.starts, continuous: r.continuous, interim: r.interimResults })));
    expect(sessions).toEqual([{ starts: 1, continuous: true, interim: true }]);

    // Closing the panel stops listening.
    await page.keyboard.press("Escape");
    await expect(page.locator("#asMic")).toHaveAttribute("aria-pressed", "false");
  });

  test("typing takes over from the microphone", async ({ page }) => {
    await page.goto("/?step=2");
    await startFill(page);
    await page.locator("#asMic").click();
    await page.locator("#asInput").pressSequentially("Pa");
    await page.evaluate(() => (window as any).__speak("ignored words", true));
    await page.waitForTimeout(1100);
    await expect(page.locator("#asInput")).toHaveValue("Pa");
    await page.locator("#asInput").pressSequentially("t Doe");
    await page.locator("#asInput").press("Enter");
    await expect(page.locator("#guardianName")).toHaveValue("Pat Doe");
  });

  test("a blocked microphone points to OS dictation", async ({ page }) => {
    await page.addInitScript(() => ((window as any).__blockMic = true));
    await page.goto("/");
    await openAssistant(page);
    await page.locator("#asMic").click();
    await expect(page.locator("#asLog")).toContainText("Windows + H");
    await expect(page.locator("#asLog")).toContainText("Fn twice");
    await expect(page.locator("#asMic")).toHaveAttribute("aria-pressed", "false");
  });

  test("mic is hidden where speech recognition is unsupported", async ({ page }) => {
    await page.addInitScript(() => {
      delete (window as any).webkitSpeechRecognition;
      delete (window as any).SpeechRecognition;
      Object.defineProperty(window, "webkitSpeechRecognition", { value: undefined, configurable: true });
      Object.defineProperty(window, "SpeechRecognition", { value: undefined, configurable: true });
    });
    await page.goto("/");
    await openAssistant(page);
    await expect(page.locator("#asMic")).toBeHidden();
  });

  test("a speech adapter replaces Web Speech", async ({ page }) => {
    await page.goto("/?step=2");
    await expect(page.locator("#asBtn")).toBeVisible();
    await page.evaluate(() => {
      const w = window as any;
      const h: any = {};
      w.__adapter = { calls: [] as string[], h };
      w.siteAssistant.configure({
        speech: {
          start: async () => w.__adapter.calls.push("start"),
          stop: async () => w.__adapter.calls.push("stop"),
          onPartial: (fn: any) => (h.partial = fn),
          onFinal: (fn: any) => (h.final = fn),
          onState: (fn: any) => (h.state = fn),
        },
      });
    });
    await startFill(page);
    await page.locator("#asMic").click();
    await page.evaluate(() => (window as any).__adapter.h.partial({ text: "Pat" }));
    await expect(page.locator("#asInput")).toHaveValue("Pat");
    await page.evaluate(() => (window as any).__adapter.h.final({ text: "Pat Doe" }));
    await expect(page.locator("#guardianName")).toHaveValue("Pat Doe");
    await page.evaluate(() => (window as any).__adapter.h.final({ text: "jane at example dot com" }));
    await expect(page.locator("#guardianEmail")).toHaveValue("jane@example.com");
    await page.locator("#asMic").click();
    expect(await page.evaluate(() => (window as any).__adapter.calls)).toEqual(["start", "stop"]);
  });
});

test.describe("AI layer (mocked backend)", () => {
  test("off by default: no endpoint, never contacts a backend", async ({ page }) => {
    const calls: string[] = [];
    page.on("request", (r) => { if (r.url().includes("/api/")) calls.push(r.url()); });
    await page.goto("/");
    await openAssistant(page);
    await chip(page, "Ask a question").click();
    await answer(page, "How do I pay for a session?");
    await expect(lastQuestion(page)).toContainText("Venmo or Zelle");
    await expect(page.locator("#asPanel")).not.toContainText(/\bAI\b/);
    expect(calls).toHaveLength(0);
  });

  test("health check off: no AI features, offline FAQ answers", async ({ page }) => {
    const posted = await mockBackend(page, false);
    await page.goto("/");
    await openAssistant(page);
    await expect(chip(page, "Fill in this form")).toBeVisible();
    await expect(chip(page, "Fill from a description")).toHaveCount(0);
    await answer(page, "How do I pay for a session?");
    await expect(lastQuestion(page)).toContainText("Venmo or Zelle");
    expect(posted).toHaveLength(0);
  });

  test("prices come only from the configured programs, never hardcoded", async ({ page }) => {
    await mockBackend(page, false);
    await page.goto("/");
    await openAssistant(page);
    await answer(page, "How much does it cost?");
    await expect(lastQuestion(page)).toContainText("Book a Session page shows the current rates");
    await expect(lastQuestion(page)).not.toContainText("$");
    await page.evaluate(() =>
      (window as any).siteAssistant.configure({ programs: [{ slug: "solo", name: "Solo", price: 8150, min: 1, max: 1 }, { slug: "trio", name: "Trio", price: 6000, min: 2, max: 3 }] }),
    );
    await answer(page, "How much does it cost?");
    await expect(lastQuestion(page)).toContainText("Solo $81.50 (1 goalkeeper), Trio $60 (2–3 goalkeepers)");
    const prompt = await page.evaluate(() => (window as any).siteAssistant.buildPrompt("qa", { messages: [{ role: "user", content: "hi" }] }).system);
    expect(prompt).toContain("Solo $81.50");
    await chip(page, "Main menu").click();
    await chip(page, "Book a session").click();
    await expect(chip(page, "Solo")).toBeVisible();
    await expect(chip(page, "Trio")).toBeVisible();
  });

  test("free-form questions go to the backend with page context only", async ({ page }) => {
    const posted = await mockBackend(page, true, (body, route) => route.fulfill({ json: { text: "There's a parking lot next to most fields." } }));
    await page.goto("/");
    await openAssistant(page);
    await expect(chip(page, "Fill from a description")).toBeVisible();
    await answer(page, "Is there parking near the field?");
    await expect(lastQuestion(page)).toHaveText("There's a parking lot next to most fields.");
    expect(posted).toHaveLength(1);
    expect(posted[0].task).toBe("qa");
    expect(posted[0].system).toBeUndefined();
    expect(posted[0].messages).toEqual([{ role: "user", content: "Is there parking near the field?" }]);
    expect(posted[0].context.path).toBe("/");
    expect(posted[0].context.fields[0]).toMatchObject({ label: "Which session?", type: "choice" });
    expect(JSON.stringify(posted[0].context)).not.toContain("value");
  });

  test("fill from a description: fenced JSON, only known fields, then continue", async ({ page }) => {
    const reply = 'Sure! Here you go:\n```json\n{"athleteName": "Sam Lee", "ageGroup": "U11–U12", "checks:focus": ["Diving", "Crosses"], "goals": "", "madeUp": "x"}\n```';
    const posted = await mockBackend(page, true, (body, route) => route.fulfill({ json: { text: reply } }));
    await page.goto("/?step=1");
    await openAssistant(page);
    await chip(page, "Fill from a description").click();
    await expect(page.locator("#asLog")).toContainText("sends your text to an AI service");
    await answer(page, "Hi! My son Sam Lee is in U11–U12 and wants to work on diving and crosses.");
    await expect(page.locator("#athleteName")).toHaveValue("Sam Lee");
    await expect(page.locator("#ageGroup")).toHaveValue("U11–U12");
    await expect(page.locator('input[value="Diving"]')).toBeChecked();
    await expect(page.locator('input[value="Crosses"]')).toBeChecked();
    await expect(page.locator("#goals")).toHaveValue("");
    await expect(page.locator("#asLog")).toContainText("I filled 3 fields");
    expect(posted[0].task).toBe("fill");
    expect(posted[0].context.fields.map((f: any) => f.id)).toEqual(["athleteName", "ageGroup", "checks:focus", "goals"]);
    await chip(page, "Continue").click();
    await expect(lastQuestion(page)).toHaveText("Training goals (optional)");
    // Back undoes the AI's last write like any other answer.
    await chip(page, "Back").click();
    await expect(page.locator('input[value="Crosses"]')).not.toBeChecked();
  });

  test("backend errors fall back to guided mode with one friendly line", async ({ page }) => {
    await mockBackend(page, true, (body, route) => route.fulfill({ status: 500, json: { error: "boom" } }));
    await page.goto("/?step=1");
    await openAssistant(page);
    await expect(chip(page, "Fill from a description")).toBeVisible();
    await answer(page, "Do you have parking?");
    await expect(page.locator("#asLog")).toContainText("isn't answering right now");
    await expect(lastQuestion(page)).toContainText("(615) 767-3883");
    await expect(chip(page, "Main menu")).toBeVisible();

    await chip(page, "Main menu").click();
    await chip(page, "Fill from a description").click();
    await answer(page, "Sam Lee, U11");
    await expect(page.locator("#asLog")).toContainText("couldn't reach the AI helper");
    await expect(lastQuestion(page)).toHaveText("Goalkeeper's name");
  });

  test("buildPrompt mirrors the server prompt for browser-side adapters", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("#asBtn")).toBeVisible();
    const out = await page.evaluate(() => {
      const sa = (window as any).siteAssistant;
      return {
        fill: sa.buildPrompt("fill", { messages: [{ role: "user", content: "Sam, U11" }], context: { fields: [{ id: "a", label: "Name", type: "text" }] } }),
        qa: sa.buildPrompt("qa", { messages: [{ role: "assistant", content: "hi" }, { role: "user", content: "Where?" }], context: { path: "/book" } }),
        json: sa.parseJson('```json\n{"a": 1}\n```'),
        email: sa.normaliseEmail("Jane underscore Doe at Example dot com."),
      };
    });
    expect(out.fill.system).toContain("ONLY a JSON object");
    expect(out.fill.messages[0].content).toContain('<fields>\n[{"id":"a","label":"Name","type":"text"}]');
    expect(out.fill.messages[0].content).toContain("Sam, U11");
    expect(out.qa.system).toContain("(615) 767-3883");
    expect(out.qa.system).toContain('"path":"/book"');
    expect(out.qa.messages).toEqual([{ role: "user", content: "Where?" }]);
    expect(out.json).toEqual({ a: 1 });
    expect(out.email).toBe("jane_doe@example.com");
  });
});

test.describe("placement", () => {
  const bottomOf = async (page: Page, sel: string) => {
    const b = await page.locator(sel).boundingBox();
    return b ? b.y + b.height : NaN;
  };

  test("the bubble floats above bottom-right bars and follows them", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("#asBtn")).toBeVisible();
    const bar = (await page.locator("#cookieBar").boundingBox())!;
    await expect.poll(() => bottomOf(page, "#asBtn")).toBeLessThanOrEqual(bar.y - 4);

    await page.locator("#acceptCookies").click();
    await expect.poll(() => bottomOf(page, "#asBtn")).toBeGreaterThan(770);

    await page.locator("#openModal").click();
    const action = (await page.locator("#actionBar").boundingBox())!;
    await expect.poll(() => bottomOf(page, "#asBtn")).toBeLessThanOrEqual(action.y - 4);

    await openAssistant(page);
    const panel = (await page.locator("#asPanel").boundingBox())!;
    const btn = (await page.locator("#asBtn").boundingBox())!;
    expect(panel.y + panel.height).toBeLessThanOrEqual(btn.y);
    expect(panel.y).toBeGreaterThanOrEqual(0);

    await page.keyboard.press("Escape");
    await page.locator("#modalCancel").click();
    await expect.poll(() => bottomOf(page, "#asBtn")).toBeGreaterThan(770);
  });

  test.describe("on a phone", () => {
    test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

    test("icon-only bubble and a bottom sheet with large tap targets", async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce" }); // measure the sheet, not its slide-in
      await page.goto("/");
      await page.locator("#acceptCookies").click();
      const btn = (await page.locator("#asBtn").boundingBox())!;
      expect(btn.width).toBeLessThanOrEqual(60);
      expect(btn.height).toBeGreaterThanOrEqual(48);
      const label = (await page.locator(".as-bubble-label").boundingBox())!;
      expect(label.width).toBeLessThanOrEqual(1);
      await expect(page.locator("#asBtn")).toHaveAccessibleName("Open the site assistant");

      await openAssistant(page);
      const sheet = (await page.locator("#asPanel").boundingBox())!;
      expect(sheet.x).toBe(0);
      expect(sheet.width).toBe(390);
      expect(Math.abs(sheet.height - 844 * 0.6)).toBeLessThan(4);
      expect(Math.abs(sheet.y + sheet.height - 844)).toBeLessThan(2);
      await expect(page.locator("#asBtn")).toBeHidden();
      for (const sel of ["#asChips .as-chip >> nth=0", ".as-mic", ".as-send", "[aria-label='Close assistant']"]) {
        const b = (await page.locator(sel).boundingBox())!;
        expect(b.height, sel).toBeGreaterThanOrEqual(40);
      }
    });
  });
});
