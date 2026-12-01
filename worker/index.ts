/**
 * The Tab's Worker. It serves the static site, plus one route:
 * POST /api/guess stores an anonymous guess-vs-actual row in D1.
 *
 * Stored: year, guess and real hours and chats (rounded), which tools. Nothing else.
 * Not stored: IP, user agent, cookies, an id, or the time. The rate limiter keys on the
 * connecting address in memory only; it never reaches the database.
 */
import { parseShare } from "../src/core/guess";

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
  if (!env.DB) return reply(503, "Not set up yet.");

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
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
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
