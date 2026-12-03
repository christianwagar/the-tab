/**
 * The Tab's Worker. It serves the static site, plus one route:
 * POST /api/guess stores an anonymous guess-vs-actual row.
 *
 * Where it goes: Supabase when SUPABASE_URL and SUPABASE_KEY are set (wrangler.jsonc vars),
 * otherwise D1. The Supabase table (supabase/tab_guesses.sql) lets the public key insert
 * and nothing else: no reads, updates or deletes.
 *
 * Stored: year, guess and real hours and chats (rounded), which tools. Nothing else.
 * Not stored: IP, user agent, cookies, an id, or the time. The rate limiter keys on the
 * connecting address in memory only; it never reaches the database.
 */
import { parseShare, type GuessShare } from "../src/core/guess";

interface D1Statement {
  bind(...values: unknown[]): D1Statement;
  run(): Promise<unknown>;
}

interface D1Like {
  prepare(sql: string): D1Statement;
  exec(sql: string): Promise<unknown>;
}

interface RateLimit {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

export interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
  DB?: D1Like;
  GUESS_LIMIT?: RateLimit;
  /** e.g. https://<ref>.supabase.co. With SUPABASE_KEY set, guesses go to Supabase instead of D1. */
  SUPABASE_URL?: string;
  /** The project's publishable key. Safe in public: the table allows insert only. */
  SUPABASE_KEY?: string;
}

const MAX_BODY = 2048;

/** Same table as migrations/0001_guesses.sql, made on first use so no manual step is needed. */
export const SCHEMA =
  "CREATE TABLE IF NOT EXISTS guesses (id INTEGER PRIMARY KEY AUTOINCREMENT, year INTEGER NOT NULL, guess_hours INTEGER, actual_hours INTEGER NOT NULL, guess_chats INTEGER, actual_chats INTEGER NOT NULL, tools TEXT NOT NULL)";
let tableReady = false;

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === "/api/guess") return handleGuess(request, env, url);
    return env.ASSETS.fetch(request);
  },
};

export async function handleGuess(
  request: Request,
  env: Env,
  url: URL,
  now = new Date(),
): Promise<Response> {
  if (request.method !== "POST") return reply(405, "Use POST.", { Allow: "POST" });
  const origin = request.headers.get("Origin");
  if (origin && origin !== url.origin) return reply(403, "Not from this site.");
  const supabase = Boolean(env.SUPABASE_URL && env.SUPABASE_KEY);
  if (!supabase && !env.DB) return reply(503, "Not set up yet.");

  if (env.GUESS_LIMIT) {
    const key = request.headers.get("CF-Connecting-IP") ?? "unknown";
    const { success } = await env.GUESS_LIMIT.limit({ key });
    if (!success) return reply(429, "Too many. Try again in a minute.");
  }

  const length = Number(request.headers.get("Content-Length") ?? "0");
  if (length > MAX_BODY) return reply(413, "Too big.");
  const text = await request.text();
  if (text.length > MAX_BODY) return reply(413, "Too big.");

  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return reply(400, "Not JSON.");
  }
  const share = parseShare(body, now.getUTCFullYear());
  if (!share) return reply(400, "Those numbers don't look right.");

  if (supabase) {
    const stored = await storeInSupabase(env, share);
    return stored ? done() : reply(502, "Couldn't add it right now.");
  }
  if (!env.DB) return reply(503, "Not set up yet.");
  if (!tableReady) {
    await env.DB.exec(SCHEMA);
    tableReady = true;
  }
  await env.DB.prepare(
    "INSERT INTO guesses (year, guess_hours, actual_hours, guess_chats, actual_chats, tools) VALUES (?, ?, ?, ?, ?, ?)",
  )
    .bind(
      share.year,
      share.guessHours,
      share.actualHours,
      share.guessChats,
      share.actualChats,
      share.tools.join(","),
    )
    .run();
  return done();
}

function done(): Response {
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
}

/** One insert through Supabase's REST API with the publishable key. Row-level security allows only this. */
export async function storeInSupabase(
  env: Pick<Env, "SUPABASE_URL" | "SUPABASE_KEY">,
  share: GuessShare,
  send: typeof fetch = fetch,
): Promise<boolean> {
  const base = (env.SUPABASE_URL ?? "").replace(/\/+$/, "");
  const key = env.SUPABASE_KEY ?? "";
  try {
    const response = await send(`${base}/rest/v1/tab_guesses`, {
      method: "POST",
      headers: {
        apikey: key,
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      },
      body: JSON.stringify({
        year: share.year,
        guess_hours: share.guessHours,
        actual_hours: share.actualHours,
        guess_chats: share.guessChats,
        actual_chats: share.actualChats,
        tools: share.tools,
      }),
    });
    return response.ok;
  } catch {
    return false;
  }
}

function reply(status: number, message: string, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...extra },
  });
}

/** For tests: forget that the table was made. */
export function resetForTests(): void {
  tableReady = false;
}
