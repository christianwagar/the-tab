import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { handleGuess, resetForTests, SCHEMA, storeInSupabase, type Env } from "./index";

const URL_ = new URL("https://the-tab.example/api/guess");
const NOW = new Date("2026-12-20T12:00:00Z");

function fakeEnv(limitOk = true) {
  const rows: unknown[][] = [];
  const execs: string[] = [];
  const env: Env = {
    ASSETS: { fetch: async () => new Response("asset") },
    DB: {
      exec: async (sql: string) => {
        execs.push(sql);
      },
      prepare: () => {
        let values: unknown[] = [];
        const statement = {
          bind: (...next: unknown[]) => {
            values = next;
            return statement;
          },
          run: async () => {
            rows.push(values);
          },
        };
        return statement;
      },
    },
    GUESS_LIMIT: { limit: async () => ({ success: limitOk }) },
  };
  return { env, rows, execs };
}

function post(body: unknown, headers: Record<string, string> = {}) {
  return new Request(URL_, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: URL_.origin, ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

// Made-up numbers only.
const GOOD = {
  year: 2026,
  guessHours: 123,
  actualHours: 247,
  guessChats: 900,
  actualChats: 1534,
  tools: ["cursor", "chatgpt", "cursor", "something-else"],
};

describe("POST /api/guess", () => {
  beforeEach(() => resetForTests());

  it("stores rounded numbers and known tools only", async () => {
    const { env, rows, execs } = fakeEnv();
    const response = await handleGuess(post(GOOD), env, URL_, NOW);
    expect(response.status).toBe(204);
    expect(execs).toHaveLength(1);
    expect(rows).toEqual([[2026, 120, 250, 900, 1530, "chatgpt,cursor"]]);
  });

  it("never stores the address, browser or time", async () => {
    const { env, rows } = fakeEnv();
    await handleGuess(
      post(
        { ...GOOD, ip: "203.0.113.9", userAgent: "x", at: "2026-12-20" },
        {
          "CF-Connecting-IP": "203.0.113.9",
          "User-Agent": "made-up-browser",
        },
      ),
      env,
      URL_,
      NOW,
    );
    expect(JSON.stringify(rows)).not.toMatch(/203\.0\.113|made-up-browser|2026-12-20/);
    expect(rows[0]).toHaveLength(6);
  });

  it("refuses a guess with nothing guessed, a future year, or junk", async () => {
    for (const body of [
      { ...GOOD, guessHours: null, guessChats: null },
      { ...GOOD, year: 2031 },
      { ...GOOD, actualHours: "lots" },
      [1, 2],
      "not json",
    ]) {
      const { env, rows } = fakeEnv();
      const response = await handleGuess(post(body), env, URL_, NOW);
      expect(response.status).toBe(400);
      expect(rows).toHaveLength(0);
    }
  });

  it("clamps huge numbers", async () => {
    const { env, rows } = fakeEnv();
    await handleGuess(post({ ...GOOD, guessHours: 1e9 }), env, URL_, NOW);
    expect(rows[0]?.[1]).toBe(10000);
  });

  it("turns away other sites, other methods, big bodies and too many tries", async () => {
    const other = fakeEnv();
    expect(
      (await handleGuess(post(GOOD, { Origin: "https://elsewhere.example" }), other.env, URL_, NOW))
        .status,
    ).toBe(403);
    expect(
      (await handleGuess(new Request(URL_, { method: "GET" }), other.env, URL_, NOW)).status,
    ).toBe(405);
    expect(
      (await handleGuess(post({ ...GOOD, pad: "x".repeat(4000) }), other.env, URL_, NOW)).status,
    ).toBe(413);
    const limited = fakeEnv(false);
    expect((await handleGuess(post(GOOD), limited.env, URL_, NOW)).status).toBe(429);
    expect(other.rows).toHaveLength(0);
    expect(limited.rows).toHaveLength(0);
  });

  it("makes the same table as the migration", () => {
    const sql = readFileSync(new URL("../migrations/0001_guesses.sql", import.meta.url), "utf8")
      .replace(/--[^\n]*\n/g, "")
      .replace(/\s+/g, " ")
      .replace(/\( /g, "(")
      .replace(/ \)/g, ")")
      .replace(/;$/, "")
      .trim();
    expect(SCHEMA).toBe(sql.replace(/;\s*$/, ""));
  });
});

describe("POST /api/guess with Supabase set", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("sends the cleaned row to Supabase instead of D1, with the publishable key only", async () => {
    const { env, rows } = fakeEnv();
    const sent: { url: string; init: RequestInit }[] = [];
    vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
      sent.push({ url, init });
      return new Response(null, { status: 201 });
    });
    const response = await handleGuess(
      post(GOOD),
      {
        ...env,
        SUPABASE_URL: "https://demo.supabase.example/",
        SUPABASE_KEY: "sb_publishable_test",
      },
      URL_,
      NOW,
    );
    expect(response.status).toBe(204);
    expect(rows).toEqual([]);
    expect(sent).toHaveLength(1);
    expect(sent[0]?.url).toBe("https://demo.supabase.example/rest/v1/tab_guesses");
    const headers = sent[0]?.init.headers as Record<string, string>;
    expect(headers.apikey).toBe("sb_publishable_test");
    expect(headers.Authorization).toBeUndefined();
    expect(JSON.parse(String(sent[0]?.init.body))).toEqual({
      year: 2026,
      guess_hours: 120,
      actual_hours: 250,
      guess_chats: 900,
      actual_chats: 1530,
      tools: ["chatgpt", "cursor"],
    });
  });

  it("says so when Supabase turns the row away", async () => {
    const { env } = fakeEnv();
    vi.stubGlobal("fetch", async () => new Response("no", { status: 401 }));
    const response = await handleGuess(
      post(GOOD),
      { ...env, DB: undefined, SUPABASE_URL: "https://demo.supabase.example", SUPABASE_KEY: "k" },
      URL_,
      NOW,
    );
    expect(response.status).toBe(502);
  });

  it("returns false when the network fails", async () => {
    const send = (async () => {
      throw new Error("offline");
    }) as unknown as typeof fetch;
    const share = {
      year: 2026,
      guessHours: 10,
      actualHours: 20,
      guessChats: null,
      actualChats: 30,
      tools: [],
    };
    expect(
      await storeInSupabase({ SUPABASE_URL: "https://x", SUPABASE_KEY: "k" }, share, send),
    ).toBe(false);
  });
});
