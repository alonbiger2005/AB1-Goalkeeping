/**
 * Minimal, protocol-faithful mock of Google OAuth 2.0 + Calendar API v3 and
 * Resend, used by integration and end-to-end tests (no real credentials).
 *
 * Implements the endpoints and response shapes the app uses, plus a
 * /__control API for failure injection (expired tokens, revoked grants,
 * 5xx/429 errors, external calendar edits).
 */
import http from "node:http";
import { randomUUID } from "node:crypto";

type Ev = {
  id: string;
  status: "confirmed" | "cancelled";
  summary?: string;
  description?: string;
  location?: string;
  start: { dateTime: string; timeZone?: string };
  end: { dateTime: string; timeZone?: string };
  transparency?: string;
  extendedProperties?: { private?: Record<string, string> };
  calendarId: string;
};

export type MockState = {
  events: Map<string, Ev>;
  validAccess: Set<string>;
  refreshTokens: Set<string>;
  revoked: boolean;
  failures: { pattern: string; status: number; remaining: number; body?: string }[];
  channels: Map<string, { resourceId: string; address: string; token?: string }>;
  calls: { method: string; path: string }[];
  emails: { to: string[]; subject: string; html: string; text: string; from: string; reply_to?: string }[];
  account: string;
  /** When true, the OAuth grant includes gmail.send (the coach allowed sending email). */
  gmailScope: boolean;
  gmail: { raw: string; from: string; to: string; subject: string; replyTo?: string; text: string; html: string }[];
};

export function createState(account = "coach@example.com"): MockState {
  return { events: new Map(), validAccess: new Set(), refreshTokens: new Set(), revoked: false, failures: [], channels: new Map(), calls: [], emails: [], account, gmailScope: false, gmail: [] };
}

function idToken(email: string) {
  const b = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  return `${b({ alg: "none" })}.${b({ email, email_verified: true, sub: "123" })}.sig`;
}

async function body(req: http.IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(c as Buffer);
  return Buffer.concat(chunks).toString("utf8");
}

const overlaps = (s1: number, e1: number, s2: number, e2: number) => s1 < e2 && s2 < e1;
const SCOPE = "openid https://www.googleapis.com/auth/userinfo.email https://www.googleapis.com/auth/calendar.events https://www.googleapis.com/auth/calendar.readonly";

export function startGoogleMock(port = 0, state = createState()): Promise<{ server: http.Server; url: string; state: MockState }> {
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url!, `http://localhost`);
    const path = url.pathname;
    const send = (status: number, data?: unknown, headers: Record<string, string> = {}) => {
      res.writeHead(status, { "Content-Type": "application/json", ...headers });
      res.end(data === undefined ? "" : JSON.stringify(data));
    };
    if (!path.startsWith("/__control")) state.calls.push({ method: req.method!, path });

    // ---- failure injection ----
    const f = state.failures.find((x) => x.remaining > 0 && new RegExp(x.pattern).test(`${req.method} ${path}`));
    if (f) {
      f.remaining--;
      return send(f.status, f.body ? JSON.parse(f.body) : { error: { code: f.status, message: "injected failure" } });
    }

    // ---- control API ----
    if (path === "/__control/reset") {
      Object.assign(state, createState(state.account), { gmailScope: state.gmailScope });
      return send(200, { ok: true });
    }
    if (path === "/__control/state") {
      return send(200, { events: [...state.events.values()], channels: [...state.channels.entries()], emails: state.emails, gmail: state.gmail, calls: state.calls, revoked: state.revoked });
    }
    if (path === "/__control/fail" && req.method === "POST") {
      state.failures.push(JSON.parse(await body(req)));
      return send(200, { ok: true });
    }
    if (path === "/__control/expire-access") {
      state.validAccess.clear();
      return send(200, { ok: true });
    }
    if (path === "/__control/revoke") {
      state.revoked = true;
      state.validAccess.clear();
      return send(200, { ok: true });
    }
    if (path === "/__control/external-event" && req.method === "POST") {
      const e = JSON.parse(await body(req));
      const id = e.id ?? `ext${randomUUID().replace(/-/g, "")}`;
      state.events.set(id, { id, status: "confirmed", summary: e.summary ?? "Private class", start: { dateTime: e.start }, end: { dateTime: e.end }, calendarId: "primary" });
      return send(200, { id });
    }
    if (path === "/__control/patch-event" && req.method === "POST") {
      const { id, ...patch } = JSON.parse(await body(req));
      const ev = state.events.get(id);
      if (!ev) return send(404, {});
      if (patch.status) ev.status = patch.status;
      if (patch.start) ev.start = { dateTime: patch.start };
      if (patch.end) ev.end = { dateTime: patch.end };
      return send(200, ev);
    }

    if (path === "/__control/gmail-scope" && req.method === "POST") {
      state.gmailScope = Boolean(JSON.parse(await body(req)).enabled);
      return send(200, { ok: true });
    }

    // ---- Gmail (send only) ----
    if (path === "/gmail/v1/users/me/messages/send" && req.method === "POST") {
      const token = (req.headers.authorization ?? "").replace(/^Bearer /, "");
      if (!state.validAccess.has(token)) return send(401, { error: { code: 401, message: "Invalid Credentials" } });
      if (!state.gmailScope) return send(403, { error: { code: 403, message: "Request had insufficient authentication scopes." } });
      const raw = Buffer.from(JSON.parse(await body(req)).raw, "base64url").toString("utf8");
      const [head, ...rest] = raw.split("\r\n\r\n");
      const h = (name: string) => {
        const m = new RegExp(`^${name}: (.*)$`, "mi").exec(head);
        if (!m) return undefined;
        return m[1].replace(/=\?UTF-8\?B\?([^?]+)\?=/g, (_, b64) => Buffer.from(b64, "base64").toString("utf8"));
      };
      const parts = rest.join("\r\n\r\n").split(/--ab1_[0-9a-f]+/);
      const decodePart = (ct: string) => {
        const part = parts.find((x) => x.includes(`Content-Type: ${ct}`));
        return part ? Buffer.from(part.split("\r\n\r\n")[1].replace(/\s+/g, ""), "base64").toString("utf8") : "";
      };
      state.gmail.push({ raw, from: h("From") ?? "", to: h("To") ?? "", subject: h("Subject") ?? "", replyTo: h("Reply-To"), text: decodePart("text/plain"), html: decodePart("text/html") });
      return send(200, { id: `gm_${state.gmail.length}`, threadId: `th_${state.gmail.length}`, labelIds: ["SENT"] });
    }

    // ---- Resend ----
    if (path === "/emails" && req.method === "POST") {
      if (req.headers.authorization !== "Bearer re_test_key") return send(401, { message: "bad key" });
      const e = JSON.parse(await body(req));
      state.emails.push(e);
      return send(200, { id: `email_${state.emails.length}` });
    }

    // ---- OAuth ----
    if (path === "/o/oauth2/v2/auth") {
      const redirect = new URL(url.searchParams.get("redirect_uri")!);
      redirect.searchParams.set("code", "mock-auth-code");
      redirect.searchParams.set("state", url.searchParams.get("state") ?? "");
      res.writeHead(302, { Location: redirect.toString() });
      return res.end();
    }
    if (path === "/token" && req.method === "POST") {
      const p = new URLSearchParams(await body(req));
      if (p.get("client_id") !== "test-client" || p.get("client_secret") !== "test-secret") return send(401, { error: "invalid_client" });
      if (p.get("grant_type") === "authorization_code") {
        if (p.get("code") !== "mock-auth-code") return send(400, { error: "invalid_grant" });
        state.revoked = false;
        const access = `at_${randomUUID()}`;
        const refresh = `rt_${randomUUID()}`;
        state.validAccess.add(access);
        state.refreshTokens.add(refresh);
        const scope = state.gmailScope ? `${SCOPE} https://www.googleapis.com/auth/gmail.send` : SCOPE;
        return send(200, { access_token: access, refresh_token: refresh, expires_in: 3599, scope, token_type: "Bearer", id_token: idToken(state.account) });
      }
      if (p.get("grant_type") === "refresh_token") {
        if (state.revoked || !state.refreshTokens.has(p.get("refresh_token")!)) return send(400, { error: "invalid_grant", error_description: "Token has been expired or revoked." });
        const access = `at_${randomUUID()}`;
        state.validAccess.add(access);
        return send(200, { access_token: access, expires_in: 3599, scope: SCOPE, token_type: "Bearer" });
      }
      return send(400, { error: "unsupported_grant_type" });
    }
    if (path === "/revoke") {
      state.revoked = true;
      return send(200, {});
    }

    // ---- Calendar API (requires bearer) ----
    if (path.startsWith("/calendar/v3")) {
      const token = (req.headers.authorization ?? "").replace("Bearer ", "");
      if (!state.validAccess.has(token)) return send(401, { error: { code: 401, message: "Invalid Credentials" } });
      const p = path.replace("/calendar/v3", "");
      let m: RegExpMatchArray | null;

      if (p === "/users/me/calendarList") {
        return send(200, {
          items: [
            { id: "primary", summary: state.account, primary: true, accessRole: "owner" },
            { id: "training@group.calendar.google.com", summary: "AB1 Training", accessRole: "owner" },
          ],
        });
      }
      if ((m = p.match(/^\/calendars\/([^/]+)$/))) {
        const id = decodeURIComponent(m[1]);
        return send(200, { id: id === "primary" ? state.account : id, summary: id === "primary" ? state.account : "AB1 Training", timeZone: "America/Chicago" });
      }
      if (p === "/freeBusy" && req.method === "POST") {
        const q = JSON.parse(await body(req));
        const min = Date.parse(q.timeMin);
        const max = Date.parse(q.timeMax);
        const calendars: Record<string, { busy: { start: string; end: string }[] }> = {};
        for (const item of q.items as { id: string }[]) {
          calendars[item.id] = {
            busy: [...state.events.values()]
              .filter((e) => e.status !== "cancelled" && e.transparency !== "transparent")
              .filter((e) => overlaps(Date.parse(e.start.dateTime), Date.parse(e.end.dateTime), min, max))
              // FreeBusy returns only busy windows — no titles/attendees.
              .map((e) => ({ start: new Date(e.start.dateTime).toISOString(), end: new Date(e.end.dateTime).toISOString() })),
          };
        }
        return send(200, { kind: "calendar#freeBusy", timeMin: q.timeMin, timeMax: q.timeMax, calendars });
      }
      if ((m = p.match(/^\/calendars\/([^/]+)\/events\/watch$/)) && req.method === "POST") {
        const ch = JSON.parse(await body(req));
        const resourceId = `res_${randomUUID()}`;
        state.channels.set(ch.id, { resourceId, address: ch.address, token: ch.token });
        return send(200, { kind: "api#channel", id: ch.id, resourceId, expiration: String(Date.now() + 7 * 24 * 3600 * 1000) });
      }
      if (p === "/channels/stop" && req.method === "POST") {
        const ch = JSON.parse(await body(req));
        state.channels.delete(ch.id);
        return send(204);
      }
      if ((m = p.match(/^\/calendars\/([^/]+)\/events$/))) {
        const calendarId = decodeURIComponent(m[1]);
        if (req.method === "POST") {
          const e = JSON.parse(await body(req));
          const id = e.id ?? randomUUID().replace(/-/g, "");
          if (!/^[a-v0-9]{5,1024}$/.test(id)) return send(400, { error: { code: 400, message: "Invalid resource id value." } });
          if (state.events.has(id) && state.events.get(id)!.status !== "cancelled") return send(409, { error: { code: 409, message: "The requested identifier already exists." } });
          const ev: Ev = { ...e, id, status: "confirmed", calendarId };
          state.events.set(id, ev);
          return send(200, ev);
        }
        if (req.method === "GET") {
          const min = Date.parse(url.searchParams.get("timeMin") ?? "1970-01-01");
          const max = Date.parse(url.searchParams.get("timeMax") ?? "2999-01-01");
          const items = [...state.events.values()].filter(
            (e) => e.status !== "cancelled" && overlaps(Date.parse(e.start.dateTime), Date.parse(e.end.dateTime), min, max),
          );
          return send(200, { items });
        }
      }
      if ((m = p.match(/^\/calendars\/([^/]+)\/events\/([^/]+)$/))) {
        const id = decodeURIComponent(m[2]);
        const ev = state.events.get(id);
        if (req.method === "GET") return ev ? send(200, ev) : send(404, { error: { code: 404, message: "Not Found" } });
        if (req.method === "PUT") {
          if (!ev) return send(404, { error: { code: 404, message: "Not Found" } });
          const e = JSON.parse(await body(req));
          const next = { ...ev, ...e, id, status: e.status ?? "confirmed" };
          state.events.set(id, next);
          return send(200, next);
        }
        if (req.method === "DELETE") {
          if (!ev || ev.status === "cancelled") return send(410, { error: { code: 410, message: "Resource has been deleted" } });
          ev.status = "cancelled";
          return send(204);
        }
      }
      return send(404, { error: { code: 404, message: `mock: no route ${req.method} ${p}` } });
    }
    send(404, { error: "mock: unknown path" });
  });
  return new Promise((resolve) =>
    server.listen(port, () => {
      const addr = server.address() as { port: number };
      resolve({ server, url: `http://localhost:${addr.port}`, state });
    }),
  );
}

// Allow running standalone for e2e: `tsx tests/mocks/google-mock.ts 4555`
if (process.argv[1]?.endsWith("google-mock.ts")) {
  const port = Number(process.argv[2] ?? 4555);
  startGoogleMock(port).then(({ url }) => console.log(`Google/Resend mock listening on ${url}`));
}
