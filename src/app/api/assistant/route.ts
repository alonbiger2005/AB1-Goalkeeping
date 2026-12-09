import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { rateLimit } from "@/lib/rate-limit";
import { clientIp, siteUrl } from "@/lib/request";
import { getActivePrograms } from "@/lib/content";
import { DEFAULT_PROGRAMS } from "@/lib/pricing";
import { buildMessages, buildSystemPrompt, type ProgramFact } from "@/lib/assistant/prompt";

/**
 * Site assistant backend (see docs/ASSISTANT.md).
 *  GET  → { ok } health check: true only when ANTHROPIC_API_KEY is set.
 *  POST → { task, messages, context } → { text }
 *
 * The API key never leaves the server, the system prompt is built here (a
 * client-sent one is ignored), requests are size-capped and rate-limited per
 * IP, and request bodies are never logged (they can contain youth athlete info).
 */

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const ANTHROPIC_URL = "https://api.anthropic.com/v1/messages";
const ANTHROPIC_VERSION = "2026-10-21";
const DEFAULT_MODEL = "claude-haiku-5-5";
const MAX_BODY_BYTES = 24_000;
const MAX_CONTEXT_CHARS = 8_000;
const RATE_LIMIT = 20;
const RATE_WINDOW_SECONDS = 600;

const str = (max: number) => z.string().trim().max(max);

const body = z.object({
  task: z.enum(["qa", "fill"]),
  messages: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: str(4000).min(1) }))
    .min(1)
    .max(12),
  context: z
    .object({
      path: str(300).optional(),
      title: str(200).optional(),
      headings: z.array(str(160)).max(12).optional(),
      fields: z
        .array(
          z.object({
            id: str(120).min(1),
            label: str(240),
            type: str(30),
            options: z.array(str(160)).max(40).optional(),
            multiple: z.boolean().optional(),
            required: z.boolean().optional(),
          }),
        )
        .max(40)
        .optional(),
    })
    .default({}),
});

/* ------------------------------------------------------------------ CORS */

function allowedOrigin(): string {
  try {
    return new URL(siteUrl()).origin;
  } catch {
    return "";
  }
}

/** Same-origin requests (and non-browser clients) may omit Origin; any Origin
 * that is present must be the site's own. */
function originOk(req: NextRequest): boolean {
  const origin = req.headers.get("origin");
  if (origin && origin !== allowedOrigin()) return false;
  if (req.headers.get("sec-fetch-site") === "cross-site") return false;
  return true;
}

function headers(extra?: Record<string, string>): Record<string, string> {
  return {
    "Access-Control-Allow-Origin": allowedOrigin(),
    Vary: "Origin",
    "Cache-Control": "no-store",
    ...extra,
  };
}

function reply(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: headers() });
}

function fail(message: string, status: number) {
  return reply({ error: message }, status);
}

export async function OPTIONS(req: NextRequest) {
  if (!originOk(req)) return new NextResponse(null, { status: 403, headers: { Vary: "Origin" } });
  return new NextResponse(null, {
    status: 204,
    headers: headers({
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Max-Age": "600",
    }),
  });
}

/* ---------------------------------------------------------------- health */

export async function GET(req: NextRequest) {
  if (!originOk(req)) return fail("Forbidden", 403);
  return reply({ ok: Boolean(process.env.ANTHROPIC_API_KEY) });
}

/* -------------------------------------------------------------- programs */

let programCache: { at: number; list: ProgramFact[] } | null = null;

async function programFacts(): Promise<ProgramFact[]> {
  if (programCache && Date.now() - programCache.at < 5 * 60_000) return programCache.list;
  let list: ProgramFact[];
  try {
    list = (await getActivePrograms()).map((p) => ({
      name: p.name,
      slug: p.slug,
      pricePerPlayerCents: p.pricePerPlayerCents,
      minPlayers: p.minPlayers,
      maxPlayers: p.maxPlayers,
    }));
  } catch {
    list = DEFAULT_PROGRAMS.map((p) => ({ ...p }));
  }
  programCache = { at: Date.now(), list };
  return list;
}

/* ------------------------------------------------------------------ chat */

type AnthropicResponse = {
  content?: { type: string; text?: string }[];
  stop_reason?: string;
};

export async function POST(req: NextRequest) {
  if (!originOk(req)) return fail("Forbidden", 403);

  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return fail("The AI assistant is turned off.", 503);

  const raw = await req.text().catch(() => "");
  if (!raw || raw.length > MAX_BODY_BYTES) return fail("That message is too long.", 413);
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return fail("Invalid request.", 400);
  }
  const parsed = body.safeParse(json);
  if (!parsed.success) return fail("Invalid request.", 400);
  const { task, messages, context } = parsed.data;
  if (JSON.stringify(context).length > MAX_CONTEXT_CHARS) return fail("Invalid request.", 400);
  if (task === "fill" && !context.fields?.length) return fail("There are no open fields to fill.", 400);

  try {
    const ip = await clientIp();
    if (!(await rateLimit(`assistant:${ip}`, RATE_LIMIT, RATE_WINDOW_SECONDS))) {
      return fail("You've sent a lot of questions. Please wait a few minutes, or call or text (615) 767-3883.", 429);
    }
  } catch {
    // Fail closed: without the limiter we don't spend on the model.
    return fail("The AI assistant is busy right now.", 503);
  }

  const outgoing = buildMessages(task, messages, context);
  if (!outgoing.length) return fail("Invalid request.", 400);
  const system = buildSystemPrompt(task, context, task === "qa" ? await programFacts() : []);

  const effort = process.env.ASSISTANT_EFFORT ?? "low";
  let upstream: Response;
  try {
    upstream = await fetch(ANTHROPIC_URL, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": key,
        "anthropic-version": ANTHROPIC_VERSION,
      },
      body: JSON.stringify({
        model: process.env.ASSISTANT_MODEL || DEFAULT_MODEL,
        max_tokens: 2000,
        system,
        messages: outgoing,
        ...(effort ? { output_config: { effort } } : {}),
      }),
      signal: AbortSignal.timeout(25_000),
    });
  } catch {
    console.error("[assistant] upstream unreachable");
    return fail("The AI assistant is unavailable right now.", 502);
  }

  if (!upstream.ok) {
    // Log the status only — never request or response bodies.
    console.error("[assistant] upstream status", upstream.status);
    return fail(upstream.status === 429 || upstream.status === 529 ? "The AI assistant is busy right now." : "The AI assistant is unavailable right now.", 502);
  }

  let data: AnthropicResponse;
  try {
    data = (await upstream.json()) as AnthropicResponse;
  } catch {
    return fail("The AI assistant is unavailable right now.", 502);
  }
  if (data.stop_reason === "refusal") {
    return reply({ text: task === "fill" ? "{}" : `I can't help with that one. For questions, call or text (615) 767-3883.` });
  }
  const text = (data.content ?? [])
    .filter((b) => b.type === "text" && typeof b.text === "string")
    .map((b) => b.text)
    .join("")
    .trim();
  if (!text) return fail("The AI assistant is unavailable right now.", 502);
  return reply({ text });
}
