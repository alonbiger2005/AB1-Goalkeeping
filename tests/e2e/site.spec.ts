import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const MOCK = `http://localhost:${process.env.E2E_MOCK_PORT ?? 4555}`;
const PUBLIC = ["/", "/about", "/career", "/coaching", "/book", "/book?program=individual", "/media", "/contact", "/privacy"];

async function noConsoleErrors(page: Page, path: string) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() !== "error") return;
    const src = m.location().url || "";
    // Ignore messages raised inside third-party embeds (e.g. the YouTube player).
    if (/youtube|ytimg|googlevideo|doubleclick/.test(src) || /Permissions policy violation/.test(m.text())) return;
    errors.push(m.text());
  });
  const res = await page.goto(path);
  expect(res?.status(), `${path} status`).toBe(200);
  await page.waitForLoadState("networkidle");
  return errors;
}

test.describe("public pages", () => {
  for (const path of PUBLIC) {
    test(`${path} renders without errors and passes axe (serious/critical)`, async ({ page }) => {
      // Measure final colors, not frames of the scroll-reveal animation.
      await page.emulateMedia({ reducedMotion: "reduce" });
      const errors = await noConsoleErrors(page, path);
      expect(errors, errors.join("\n")).toEqual([]);
      await expect(page.locator("h1").first()).toBeVisible();
      const axe = await new AxeBuilder({ page: page as unknown as ConstructorParameters<typeof AxeBuilder>[0]["page"] }).withTags(["wcag2a", "wcag2aa"]).analyze();
      const bad = axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
      expect(bad.map((v) => `${v.id}: ${v.nodes.length} — ${v.nodes[0]?.target}`), "accessibility violations").toEqual([]);
    });
  }

  test("no horizontal overflow on a phone", async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });
    const page = await ctx.newPage();
    for (const path of PUBLIC) {
      await page.goto(path);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, `${path} overflows by ${overflow}px`).toBeLessThanOrEqual(0);
    }
    await ctx.close();
  });

  test("mobile navigation opens and navigates", async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const page = await ctx.newPage();
    await page.goto("/");
    await page.getByRole("button", { name: "Open menu" }).click();
    await expect(page.getByRole("navigation", { name: "Mobile" }).getByRole("link", { name: "Training" })).toHaveCount(0);
    await page.getByRole("navigation", { name: "Mobile" }).getByRole("link", { name: "Media" }).click();
    await expect(page).toHaveURL(/\/media$/);
    await ctx.close();
  });

  test("career sections show their photos and click-to-play highlight videos", async ({ page }) => {
    await page.goto("/career");
    await page.getByRole("tab", { name: /Maryville College/ }).click();
    const panel = page.locator("#career-panel");
    await expect(panel.getByRole("heading", { name: "Photos" })).toBeVisible();
    await expect(panel.getByRole("img", { name: /championship trophy/ })).toBeVisible();
    await expect(panel.locator("iframe")).toHaveCount(0); // player not loaded until requested
    await panel.getByRole("button", { name: /Play video/ }).first().click();
    await expect(panel.locator('iframe[src*="youtube-nocookie.com/embed/Y_Pau4uGvhI"]')).toHaveCount(1);
    await page.getByRole("tab", { name: /Ravenwood/ }).click();
    await expect(panel.getByRole("img", { name: /neon goalkeeper kit/ })).toBeVisible();
    await expect(panel.getByRole("img", { name: /catching a high ball/ })).toBeVisible();
    await expect(panel.getByRole("link", { name: "Williamson Herald", exact: true })).toHaveAttribute("href", /williamsonherald\.com/);
    await page.getByRole("tab", { name: /Dream FC/ }).click();
    await expect(panel.getByRole("img", { name: /pulling on his gloves in a white Dream FC/ })).toBeVisible();
    await expect(panel.getByRole("img", { name: /Dream FC starting lineup/ })).toBeVisible();
    await expect(panel.getByRole("img", { name: "Dream FC logo" })).toBeVisible();
    await page.getByRole("tab", { name: /Tennessee Soccer Club/ }).click();
    await expect(panel.getByRole("img", { name: /playing the ball out in Tennessee Soccer Club's yellow No\. 1 kit/ })).toBeVisible();
    await expect(panel.locator('img[src*="tsc-ustar-2023"]')).toHaveCount(0); // removed at the founder's request
    await expect(panel.getByRole("img", { name: /diving full stretch/ })).toBeVisible();
    await page.getByRole("tab", { name: /Youth Soccer/ }).click();
    await expect(panel.getByRole("img", { name: /2020–21 youth league \(Sharon\) champions plate/ })).toBeVisible();
    await expect(panel.getByRole("img", { name: "Youth Soccer — Israel logo" })).toBeVisible();
    await page.getByRole("tab", { name: /Ravenwood/ }).click();
    await expect(panel.getByRole("img", { name: /state runner-up trophy/ })).toBeVisible();
    // Removed at the founder's request; team graphic still awaiting approval stays hidden
    await expect(page.getByRole("tab", { name: /International Tour/ })).toHaveCount(0);
    await page.getByRole("tab", { name: /Maryville College/ }).click();
    await expect(panel.getByRole("img", { name: /commitment graphic/ })).toHaveCount(0);
  });

  test("career tabs: named Next/Previous, arrow keys, active tab visible on phones", async ({ page, browser }) => {
    await page.goto("/career");
    await page.getByRole("tab", { name: /Youth Soccer/ }).click();
    const panel = page.locator("#career-panel");
    const next = panel.getByRole("button", { name: /Next.*Tennessee Soccer Club/ });
    await next.click();
    await expect(panel.getByRole("heading", { level: 2 })).toHaveText(/Tennessee Soccer Club/i);
    // New stage starts on screen (not left at the bottom of a long panel)
    await expect.poll(async () => panel.evaluate((el) => Math.round(el.getBoundingClientRect().top))).toBeLessThan(200);
    await page.getByRole("tab", { selected: true }).focus();
    await page.keyboard.press("ArrowRight");
    await expect(panel.getByRole("heading", { level: 2 })).toHaveText(/Ravenwood/i);
    await expect(page.getByRole("tab", { selected: true })).toBeFocused();

    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const m = await ctx.newPage();
    await m.goto("/career");
    const active = m.getByRole("tab", { selected: true });
    await expect.poll(async () => active.evaluate((el) => { const r = el.getBoundingClientRect(); return r.left >= 0 && r.right <= window.innerWidth; })).toBe(true);
    await m.getByRole("tab", { name: /Dream FC/ }).tap();
    await expect(m.locator("#career-panel").getByRole("heading", { level: 2 })).toHaveText(/Dream FC/i);
    await ctx.close();
  });

  test("media filters narrow the gallery", async ({ page }) => {
    await page.goto("/media");
    const items = page.locator("li[data-category]");
    const all = await items.count();
    await page.getByRole("button", { name: "Goalkeeper Highlights" }).click();
    await expect.poll(async () => items.count()).toBeLessThan(all);
    await expect(page.getByRole("button", { name: "Goalkeeper Highlights" })).toHaveAttribute("aria-pressed", "true");
  });

  test("About highlights show the two most recent videos", async ({ page }) => {
    await page.goto("/about");
    const plays = page.getByRole("button", { name: /Play video/ });
    await expect(plays).toHaveCount(2);
    await expect(plays.nth(0)).toHaveAccessibleName(/Maryville College & Dream FC/);
    await expect(plays.nth(1)).toHaveAccessibleName(/Ravenwood/);
  });

  test("hero plays the save → logo film once, then rests on the logo with a replay", async ({ page }) => {
    await page.goto("/");
    const logo = page.getByRole("img", { name: /AB1 Goalkeeping logo — Alon Biger/ });
    await expect(logo).toBeVisible(); // static logo is always in the page
    const video = page.locator("video.hero-video");
    await expect(video).toHaveAttribute("src", "/media/animation/save-to-logo-hero.mp4");
    const replay = page.getByRole("button", { name: "Replay the save" });
    await expect(replay).toBeVisible({ timeout: 10_000 }); // appears when the film ends
    await expect(video).toHaveCSS("opacity", "0");
    await replay.click();
    await expect(video).toHaveCSS("opacity", "1");
  });

  test("on a phone the hero film waits until it is scrolled into view, then plays", async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const page = await ctx.newPage();
    await page.goto("/");
    const video = page.locator("video.hero-video");
    await page.waitForTimeout(1500);
    // below the fold: not started yet, so it can't finish unseen
    expect(await video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBe(0);
    await expect(video).toHaveAttribute("data-phase", "waiting");
    await video.scrollIntoViewIfNeeded();
    await expect(video).toHaveAttribute("data-phase", "playing");
    await expect(page.getByRole("button", { name: "Replay the save" })).toBeVisible({ timeout: 10_000 });
    await ctx.close();
  });

  test("reduced motion never autoplays the hero film but offers a button", async ({ browser }) => {
    const ctx = await browser.newContext({ reducedMotion: "reduce" });
    const page = await ctx.newPage();
    await page.goto("/");
    await expect(page.getByRole("img", { name: /AB1 Goalkeeping logo — Alon Biger/ })).toBeVisible();
    const video = page.locator("video.hero-video");
    const watch = page.getByRole("button", { name: "Watch the save" });
    await expect(watch).toBeVisible();
    await expect(video).toHaveCSS("opacity", "0");
    await watch.click();
    await expect(video).toHaveAttribute("data-phase", "playing");
    await ctx.close();
  });

  test("cards lift on hover and the whole card is clickable", async ({ page }) => {
    await page.goto("/");
    // Highlight tile: hover lifts it; a click in its corner (not on the text) opens the source.
    const tile = page.locator('section[aria-label="Career highlights"] li').first();
    await tile.scrollIntoViewIfNeeded();
    await tile.hover();
    await expect(tile).toHaveCSS("transform", "matrix(1, 0, 0, 1, 0, -5)");
    const t = (await tile.boundingBox())!;
    const [popup] = await Promise.all([page.waitForEvent("popup"), page.mouse.click(t.x + t.width - 8, t.y + t.height - 8)]);
    expect(popup.url()).toContain("tssaasports.com");
    await popup.close();

    // Program card: clicking the price area books that program.
    const card = page.locator("#training article").first();
    await card.scrollIntoViewIfNeeded();
    const c = (await card.boundingBox())!;
    await page.mouse.click(c.x + 24, c.y + 24);
    await expect(page).toHaveURL(/\/book\?program=/);

    // Career tab: clicking the edge of the tab (not the name) selects it.
    await page.goto("/career");
    const tab = page.getByRole("tab").nth(1);
    const b = (await tab.boundingBox())!;
    await page.mouse.click(b.x + b.width - 6, b.y + b.height - 6);
    await expect(tab).toHaveAttribute("aria-selected", "true");

    // About career path: the whole row links to that stage.
    await page.goto("/about");
    const row = page.locator('ol a[href^="/career#"]').first();
    await row.scrollIntoViewIfNeeded();
    const r = (await row.boundingBox())!;
    await page.mouse.click(r.x + r.width - 8, r.y + r.height / 2);
    await expect(page).toHaveURL(/\/career#/);
  });

  test("contact links are clickable tel/sms/mailto", async ({ page }) => {
    await page.goto("/contact");
    await expect(page.locator('a[href="tel:+16157673883"]').first()).toBeVisible();
    await expect(page.locator('a[href="sms:+16157673883"]').first()).toBeVisible();
    await expect(page.locator('a[href^="mailto:"]').first()).toBeVisible();
  });

  test("navigation: About, Career, Coaching, Media, Contact, then Book a Session", async ({ page }) => {
    await page.goto("/");
    const labels = await page.getByRole("navigation", { name: "Main" }).getByRole("link").allInnerTexts();
    expect(labels.map((l) => l.trim().toLowerCase())).toEqual(["about", "career", "coaching", "media", "contact", "book a session"]);
  });

  test("career links from About and Home open the right stage, in view", async ({ page }) => {
    for (const [from, name, slug] of [
      ["/about", "Tennessee Soccer Club", "tennessee-soccer-club"],
      ["/about", "Dream FC", "dream-fc"],
      ["/", "Ravenwood High School", "ravenwood-high-school"],
    ] as const) {
      await page.goto(from);
      const link = page.locator(`main a[href="/career#${slug}"]`).first();
      await link.scrollIntoViewIfNeeded();
      await link.click();
      await expect(page).toHaveURL(new RegExp(`/career#${slug}$`));
      const title = page.locator("#career-panel h2");
      await expect(title).toHaveText(name);
      await expect(page.getByRole("tab", { selected: true })).toContainText(name);
      await expect(async () => {
        const top = (await title.boundingBox())!.y;
        expect(top).toBeGreaterThan(64); // below the sticky header
        expect(top).toBeLessThan(page.viewportSize()!.height * 0.75);
      }).toPass();
    }
    // A shared link opened directly, and an old id-style link, still select the stage.
    await page.goto("/career#maryville-college");
    await expect(page.locator("#career-panel h2")).toHaveText("Maryville College");
  });

  test("footer links open the new page at the top; Home on Home scrolls up", async ({ page }) => {
    await page.goto("/");
    await page.locator('footer a[href="/about"]').first().click();
    await expect(page).toHaveURL(/\/about$/);
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
    await page.goto("/");
    await page.locator('footer a[href="/"]').first().click();
    await expect.poll(() => page.evaluate(() => scrollY), { timeout: 5000 }).toBeLessThan(5);
  });

  test("/training now lives on Book a Session", async ({ page }) => {
    await page.goto("/training");
    await expect(page).toHaveURL(/\/book$/);
  });

  test("book page shows per-goalkeeper prices, where Alon trains when, and the pay-after-training notice", async ({ page }) => {
    await page.goto("/book");
    await expect(page.getByText("Payment is collected after your training session via Venmo / Zelle.").first()).toBeVisible();
    for (const t of ["$70", "$55", "$50"]) await expect(page.getByText(t, { exact: true }).first()).toBeVisible();
    // No multi-goalkeeper totals: each family pays for their own goalkeeper.
    for (const t of ["$110", "$165", "$200", "$250"]) await expect(page.getByText(t, { exact: true })).toHaveCount(0);
    await expect(page.getByText("What you'll pay")).toHaveCount(0);
    await expect(page.getByText("per goalkeeper").first()).toBeVisible();
    await expect(page.getByRole("heading", { name: "Knoxville", exact: true })).toBeVisible();
    await expect(page.getByText("During the school year").first()).toBeVisible();
    await expect(page.getByText("Winter break, spring break & summer").first()).toBeVisible();
    await expect(page.getByText(/stripe|credit card number/i)).toHaveCount(0);
  });

  test("booking is closed until the coach configures it", async ({ page }) => {
    await page.goto("/book");
    await page.getByRole("link", { name: "Book Individual" }).click();
    await expect(page).toHaveURL(/\/book\?program=individual/);
    await expect(page.getByText("Online scheduling opens soon")).toBeVisible();
  });

  test("admin is protected", async ({ page }) => {
    await page.goto("/admin/bookings");
    await expect(page).toHaveURL(/\/admin\/login$/);
    const api = await page.request.get("/api/cron/calendar-sync");
    expect(api.status()).toBe(401);
  });

  test("contact form submits an inquiry", async ({ page }) => {
    await page.goto("/contact");
    await page.getByLabel("Your name").fill("Jordan Parent");
    await page.getByLabel("Email").fill("jordan@example.com");
    await page.getByLabel("Topic").selectOption("Group training");
    await page.getByLabel("Message").fill("Do you run sessions for three keepers on weekends?");
    await page.getByRole("button", { name: "Send message" }).click();
    await expect(page.getByText("Message sent")).toBeVisible();
  });
});

test.describe.serial("coach + parent journey", () => {
  test("coach signs in, configures availability and connects Google Calendar", async ({ page }) => {
    await page.goto("/admin/login");
    await page.getByLabel("Email").fill("e2e-admin@example.com");
    await page.getByLabel("Password").fill("wrong-password-123");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByText("Incorrect email or password.")).toBeVisible();
    await page.getByLabel("Password").fill("E2eAdminPass2026");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
    await expect(page.getByText(/Setup checklist/)).toBeVisible();

    // Booking rules
    await page.goto("/admin/availability");
    await page.getByLabel("Session length (minutes)").fill("60");
    await page.getByRole("button", { name: "Save rules" }).click();
    await expect(page.getByText("Booking settings saved.")).toBeVisible();

    // Weekly hours for Brentwood: drag on the week calendar from Mon 4 PM to Sun 6:30 PM (4–7 PM every day).
    const panel = page.locator("section", { has: page.getByRole("heading", { name: "Brentwood / Nashville", exact: true }) }).first();
    const from = panel.locator('[data-d="0"][data-c="32"]');
    const to = panel.locator('[data-d="6"][data-c="37"]');
    await panel.getByTestId("week-grid").evaluate((el) => (el.scrollTop = 30 * 18)); // 3 PM at the top
    await to.scrollIntoViewIfNeeded();
    await from.scrollIntoViewIfNeeded();
    const a = (await from.boundingBox())!;
    const b = (await to.boundingBox())!;
    await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 8 });
    await page.mouse.up();
    await expect(panel.getByRole("list", { name: "Weekly hours" }).getByRole("listitem")).toHaveCount(7);
    await expect(panel.getByText("Mon 4 PM–7 PM")).toBeVisible();
    await panel.getByRole("button", { name: "Save weekly hours" }).click();
    await expect(panel.getByText("Weekly hours saved.")).toBeVisible();
    await page.reload();
    await expect(page.locator("section", { has: page.getByRole("heading", { name: "Brentwood / Nashville", exact: true }) }).first().getByText("Sun 4 PM–7 PM")).toBeVisible();

    // Days off: drag across three days in the month calendar (they turn red), then save.
    const { DateTime } = await import("luxon");
    const today = DateTime.now().setZone("America/Chicago");
    const offDays = [5, 6, 7].map((n) => today.plus({ days: n }).toISODate()!);
    const daysOff = page.locator("section", { has: page.getByRole("heading", { name: "Days off" }) }).first();
    await daysOff.locator(`[data-date="${offDays[2]}"]`).scrollIntoViewIfNeeded();
    const d1 = (await daysOff.locator(`[data-date="${offDays[0]}"]`).boundingBox())!;
    const d3 = (await daysOff.locator(`[data-date="${offDays[2]}"]`).boundingBox())!;
    await page.mouse.move(d1.x + 5, d1.y + 5);
    await page.mouse.down();
    await page.mouse.move(d3.x + 5, d3.y + 5, { steps: 6 });
    await page.mouse.up();
    for (const d of offDays) await expect(daysOff.locator(`[data-date="${d}"]`)).toHaveAttribute("aria-pressed", "true");
    await daysOff.getByRole("button", { name: "Save days off" }).click();
    await expect(daysOff.getByText("Days off saved (3 added, 0 removed).")).toBeVisible();
    // Where Alon is: the school-calendar dates are listed.
    await expect(page.getByText("Where you are")).toBeVisible();

    // Google Calendar OAuth through the real routes (mock consent screen redirects back)
    await page.goto("/admin/calendar");
    await page.getByRole("link", { name: "Connect Google (Calendar + Gmail)" }).click();
    await expect(page).toHaveURL(/\/admin\/calendar\?connected=1/);
    await expect(page.getByText("Google Calendar connected.")).toBeVisible();
    await expect(page.getByText("coach@example.com").first()).toBeVisible();
    await page.getByLabel("Add confirmed sessions to").selectOption("training@group.calendar.google.com");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByText("Calendar selected.")).toBeVisible();
  });

  let bookedTime = "";

  test("parent books a small-group spot for their goalkeeper: questionnaire → instantly confirmed", async ({ page }) => {
    // From the programs page, "Book Small-Group" opens the questionnaire.
    await page.goto("/book");
    await page.getByRole("link", { name: "Book Small-Group" }).click();
    await expect(page).toHaveURL(/\/book\?program=small-group/);
    await expect(page.getByTestId("price-total")).toHaveText("$55");
    await expect(page.getByText("You book and pay for your own goalkeeper")).toBeVisible();
    await page.getByRole("button", { name: "Continue" }).click();

    await page.locator("label", { hasText: "Brentwood / Nashville" }).click();
    await page.getByRole("button", { name: "Continue" }).click();

    // Month calendar: the days off are not bookable.
    await expect(page.getByText(/Available times/)).toBeVisible({ timeout: 15_000 });
    const { DateTime } = await import("luxon");
    const off = DateTime.now().setZone("America/Chicago").plus({ days: 6 }).toISODate()!;
    await expect(page.locator(`input[name="date"][value="${off}"]`)).toBeDisabled();

    // An existing private event on the coach's calendar must hide that time.
    const firstTime = page.locator('label:has(input[name="time"])').first();
    await expect(firstTime).toContainText("3 of 3 spots left");
    bookedTime = (await firstTime.innerText()).match(/\d+:\d\d (AM|PM)/)![0];
    await firstTime.click();
    await page.getByRole("button", { name: "Continue" }).click();

    await page.getByLabel("Goalkeeper's name").fill("Riley");
    await page.getByLabel("Age group").selectOption("U13–U14");
    await page.getByLabel("Experience level").selectOption("Competitive club");
    await page.getByRole("button", { name: "Continue" }).click();

    await page.getByLabel("Parent / guardian name").fill("Taylor Guardian");
    await page.getByLabel("Parent / guardian email").fill("taylor@example.com");
    await page.getByLabel("Contact phone").fill("615-555-0199");
    await page.getByRole("button", { name: "Review booking" }).click();
    await expect(page.getByText("Review & book")).toBeVisible();
    await expect(page.getByRole("button", { name: "Book session" })).toBeDisabled();
    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: "Book session" }).click();
    await expect(page.getByText("You're booked!")).toBeVisible();
    await expect(page.getByText(/confirmation email is on its way to taylor@example.com/)).toBeVisible();
    const gcal = page.getByRole("link", { name: "Add to Google Calendar" });
    await expect(gcal).toHaveAttribute("href", /^https:\/\/calendar\.google\.com\/calendar\/render\?action=TEMPLATE/);

    // On the coach's Google Calendar, with emails to the coach and the parent.
    const state = await (await page.request.get(`${MOCK}/__control/state`)).json();
    const ev = state.events.find((e: { summary?: string }) => e.summary === "AB1 Goalkeeping — Small-Group Training");
    expect(ev).toBeTruthy();
    expect(ev.calendarId).toBe("training@group.calendar.google.com");
    expect(ev.start.timeZone).toBe("America/Chicago");
    expect(ev.description).toContain("Session price: $55");
    const coach = state.emails.find((e: { subject: string }) => e.subject.startsWith("New booking: Taylor Guardian — Small-Group Training"));
    expect(coach.to).toEqual(["coach@example.com"]);
    expect(coach.text).toMatch(/^Alon, Taylor Guardian booked Small-Group Training for /);
    const parent = state.emails.find((e: { subject: string }) => e.subject.startsWith("Confirmed:"));
    expect(parent.to).toEqual(["taylor@example.com"]);
    expect(parent.text).toContain("Add to Google Calendar: https://calendar.google.com/");
  });

  test("the other small-group spots stay open; individual and group can't take that time", async ({ page }) => {
    await page.goto("/book?program=small-group");
    await page.getByRole("button", { name: "Continue" }).click();
    await page.locator("label", { hasText: "Brentwood / Nashville" }).click();
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.getByText(/Available times/)).toBeVisible({ timeout: 15_000 });
    const shared = page.locator('label:has(input[name="time"])').filter({ hasText: "2 of 3 spots left" }).first();
    await expect(shared).toContainText(bookedTime);
    const sharedDate = (await page.locator('input[name="date"]:checked').getAttribute("value"))!;

    for (const program of ["individual", "group"]) {
      await page.goto(`/book?program=${program}`);
      await page.getByRole("button", { name: "Continue" }).click();
      await page.locator("label", { hasText: "Brentwood / Nashville" }).click();
      await page.getByRole("button", { name: "Continue" }).click();
      await expect(page.getByText(/Available times/)).toBeVisible({ timeout: 15_000 });
      const day = page.locator(`input[name="date"][value="${sharedDate}"]`);
      if (await day.isEnabled()) await page.locator(`label:has(input[name="date"][value="${sharedDate}"])`).click();
      await expect(page.locator('label:has(input[name="time"])').filter({ hasText: new RegExp(`^${bookedTime}`) })).toHaveCount(0);
    }
  });

  test("the site assistant answers from the site's FAQ and Alon's published career, offline (no AI)", async ({ page }) => {
    const apiCalls: string[] = [];
    page.on("request", (r) => {
      if (r.url().includes("/api/assistant")) apiCalls.push(r.url());
    });
    const last = () => page.locator("#asLog .as-bot .as-text").last();
    const say = async (t: string) => {
      await page.locator("#asInput").fill(t);
      await page.locator("#asInput").press("Enter");
    };
    await page.goto("/");
    await page.locator("#asBtn").click();
    await page.locator("#asChips").getByRole("button", { name: "Ask a question", exact: true }).click();
    await say("What should my goalkeeper bring?");
    await expect(last()).toHaveText("Goalkeeper gloves, appropriate footwear for grass or turf, water, and weather-appropriate training clothes.");
    await say("Where did Alon play high school soccer?");
    await expect(last()).toContainText("Ravenwood High School");
    await say("Where is Alon from?");
    await expect(last()).toContainText("Kfar Saba");
    await say("Where are the sessions?");
    await expect(last()).toContainText("Smith Park");
    await say("How do I cancel?");
    await expect(last()).toContainText("View or cancel booking");
    await say("What coaching experience does he have?");
    await expect(last()).toContainText("Maryville College Soccer Camps");
    const panel = page.locator("#asPanel");
    await expect(panel).not.toContainText(/\bAI\b/);
    await expect(panel).not.toContainText("go only into this form");
    await expect(page.locator("#asChips").getByRole("button", { name: "About Alon", exact: true })).toBeVisible();
    expect(apiCalls).toHaveLength(0);
  });

  test("the site assistant fills the real booking questionnaire by conversation (never submits)", async ({ page }) => {
    const chip = (name: string | RegExp) => page.locator("#asChips").getByRole("button", { name, exact: typeof name === "string" });
    const last = () => page.locator("#asLog .as-bot .as-text").last();
    const say = async (t: string) => {
      await page.locator("#asInput").fill(t);
      await page.locator("#asInput").press("Enter");
    };
    await page.goto("/book?program=individual");
    await page.locator("#asBtn").click();
    await expect(page.locator("#asPanel")).toBeVisible();
    // Prices come from the database (the layout passes the live programs).
    await say("how much is a session?");
    await expect(last()).toContainText("Prices are per goalkeeper, per session: Individual Training $70");
    await chip("Main menu").click();
    await chip("Fill in this form").click();
    // Step 1: the program is already chosen → continue.
    await chip("Continue").click();
    await expect(last()).toContainText("Where do you want to train?");
    await chip(/Brentwood/).click();
    await expect(page.locator('input[name="location"]').first()).toBeChecked();
    await chip("Continue").click();
    // Date is pre-selected (first open day); the time is asked.
    await expect(last()).toContainText(/Time/);
    await chip(/\d:\d\d (AM|PM)/).first().click();
    await expect(page.locator('input[name="time"]:checked')).toHaveCount(1);
    await chip("Continue").click();
    await expect(last()).toHaveText("Goalkeeper's name");
    await say("Jordan");
    await expect(page.locator("#athleteName")).toHaveValue("Jordan");
    await expect(last()).toHaveText("Age group");
    await chip("U13–U14").click();
    await expect(last()).toHaveText("Experience level");
    await chip("Competitive club").click();
    await expect(page.locator("#experienceLevel")).toHaveValue("Competitive club");
    await chip("Skip").click(); // training goals are optional
    await chip("Continue").click();
    await expect(last()).toHaveText("Parent / guardian name");
    await say("Morgan Parent");
    await say("morgan at example dot com");
    await expect(page.locator("#guardianEmail")).toHaveValue("morgan@example.com");
    await say("615-555-0142");
    await chip("Review booking").click();
    await expect(page.getByText("Review & book")).toBeVisible();
    await expect(last()).toContainText("I am the parent or legal guardian");
    await chip("Yes").click();
    await expect(page.locator("#asLog")).toContainText("I won't send anything until you do");
    await expect(page.locator("#booking-steps").getByRole("button", { name: "Book session" })).toBeEnabled();
    await expect(page.getByText("You're booked!")).toHaveCount(0); // nothing submitted
  });

  test("coach sees the confirmed booking and records the payment after training", async ({ page }) => {
    await page.goto("/admin/login");
    await page.getByLabel("Email").fill("e2e-admin@example.com");
    await page.getByLabel("Password").fill("E2eAdminPass2026");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
    await page.goto("/admin/bookings?status=confirmed");
    await page.getByRole("link", { name: /\w{3} \w{3} \d+, \d+:\d\d (AM|PM)/ }).first().click();
    await expect(page.getByText("Taylor Guardian").first()).toBeVisible();

    // Record the Venmo / Zelle payment after training
    await page.getByRole("button", { name: "Mark completed" }).click({ trial: true });
    await page.getByRole("button", { name: "Record payment" }).click();
    await page.getByRole("button", { name: "Save payment" }).click();
    await expect(page.getByText("Payment marked paid.")).toBeVisible();
  });

  test("parent cancels their own booking: spot freed, calendar event removed, coach emailed", async ({ page }) => {
    const pick = async () => {
      await page.goto("/book?program=individual");
      await page.getByRole("button", { name: "Continue" }).click();
      const area = page.locator("label", { hasText: "Brentwood / Nashville" });
      await expect(area).toContainText("Field: Smith Park");
      await area.click();
      await page.getByRole("button", { name: "Continue" }).click();
      await expect(page.getByText(/Available times/)).toBeVisible({ timeout: 15_000 });
    };
    await pick();
    const date = (await page.locator('input[name="date"]:checked').getAttribute("value"))!;
    const slot = page.locator('label:has(input[name="time"])').first();
    const time = (await slot.innerText()).match(/\d+:\d\d (AM|PM)/)![0];
    await slot.click();
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByLabel("Goalkeeper's name").fill("Casey");
    await page.getByLabel("Age group").selectOption("U13–U14");
    await page.getByLabel("Experience level").selectOption("Competitive club");
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByLabel("Parent / guardian name").fill("Jordan Cancel");
    await page.getByLabel("Parent / guardian email").fill("jordan.cancel@example.com");
    await page.getByLabel("Contact phone").fill("615-555-0177");
    await page.getByRole("button", { name: "Review booking" }).click();
    await expect(page.getByText(/Smith Park \(Marcella Vivrette Smith Park\), 1825 Wilson Pike/)).toBeVisible();
    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: "Book session" }).click();
    await expect(page.getByText("You're booked!")).toBeVisible();

    // Cancel from the confirmation screen's private link.
    await page.getByRole("link", { name: "View or cancel your booking" }).click();
    await expect(page.getByRole("heading", { name: "Confirmed" })).toBeVisible();
    await page.getByRole("button", { name: "Cancel booking" }).click();
    await page.getByRole("button", { name: "Yes, cancel this session" }).click();
    await expect(page.getByText("Your booking is cancelled and the spot is open again.")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Cancelled" })).toBeVisible();

    const state = await (await page.request.get(`${MOCK}/__control/state`)).json();
    const coach = state.emails.find((e: { subject: string }) => e.subject.startsWith("Cancelled: Jordan Cancel — Individual Training"));
    expect(coach.to).toEqual(["coach@example.com"]);
    expect(coach.text).toMatch(/^Alon, Jordan Cancel canceled Individual Training for /);
    expect(coach.text).toContain("removed from your Google Calendar");
    const ev = state.events.find((e: { summary?: string; description?: string }) => e.summary === "AB1 Goalkeeping — Individual Training" && e.description?.includes("Jordan Cancel"));
    expect(ev?.status).toBe("cancelled");

    // The time is bookable again.
    await pick();
    const day = page.locator(`label:has(input[name="date"][value="${date}"])`);
    await day.click();
    await expect(page.locator('label:has(input[name="time"])').filter({ hasText: new RegExp(`^${time}`) })).toHaveCount(1);
  });
});

test("one-time coach setup link stays hidden without the token and once an account exists", async ({ request }) => {
  expect((await request.get("/admin/setup")).status()).toBe(404);
  expect((await request.get("/admin/setup?t=wrong-token-0123456789abcdef")).status()).toBe(404);
  // The e2e database already has a coach account, so even the right token shows nothing.
  expect((await request.get("/admin/setup?t=e2e-setup-token-0123456789abcdef")).status()).toBe(404);
});
