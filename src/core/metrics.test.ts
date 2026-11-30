import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { assumptions } from "./assumptions";
import { buildSessions } from "./metrics/sessions";
import { currentStreak, longestStreak, quietStretch, walkFromHours } from "./metrics/activity";
import { pickComparisons } from "./metrics/comparisons";
import { buildReport } from "./metrics/report";
import { comparisonItems } from "./data/comparisons";
import { parseExport } from "./parse/index";
import type { DayCount, TabEvent } from "./types";

const fixture = (name: string) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url));

function event(partial: Partial<TabEvent> & Pick<TabEvent, "timestamp" | "source">): TabEvent {
  return {
    model: null,
    modelTier: "unknown",
    tokens: null,
    costUsd: null,
    costBasis: "unknown",
    conversationId: null,
    category: "other",
    taskComplexity: "unknown",
    outcome: "unknown",
    title: "",
    prompt: "",
    promptChars: 0,
    role: "user",
    ...partial,
  };
}

describe("hours", () => {
  it("uses the singular when the walk is one mile", () => {
    const walk = walkFromHours(1 / 3, assumptions);
    expect(walk.milesLabel).toBe("1 mile");
    expect(walk.pin).toContain("1 mile");
  });

  it("reads a tiny year in minutes, chats, and less than a mile", () => {
    const start = Date.UTC(2026, 5, 3, 14, 0);
    const events = [
      event({
        timestamp: new Date(start).toISOString(),
        source: "chatgpt",
        conversationId: "c1",
        title: "Quick email",
      }),
      event({
        timestamp: new Date(start + 40_000).toISOString(),
        source: "chatgpt",
        conversationId: "c1",
        role: "assistant",
        model: "GPT-4o",
      }),
    ];
    const report = buildReport(events, { now: new Date("2026-11-30T12:00:00Z") });
    expect(report.share.hours).toBe("2");
    expect(report.share.tools[0].hours).toBe("2m");
    expect(report.deep.hours.title).toBe("2 minutes, unpacked");
    expect(report.deep.activity.rows).toContainEqual(["Busiest day", "Jun 3 · 1 chat"]);
    expect(report.walk.milesLabel).toBe("Less than a mile");
    expect(report.deep.hours.note).toContain("2 minutes at 3 mph is less than a mile");
  });

  it("splits on the gap, then applies the floor and the cap", () => {
    const source = "chatgpt" as const;
    const events = [
      event({ source, timestamp: "2026-05-01T12:00:00.000Z", conversationId: "a" }),
      event({
        source,
        timestamp: "2026-05-01T12:10:00.000Z",
        conversationId: "a",
        role: "assistant",
      }),
      event({ source, timestamp: "2026-05-01T12:20:00.000Z", conversationId: "a" }),
      event({ source, timestamp: "2026-05-01T14:00:00.000Z", conversationId: "b" }),
    ];
    for (let minute = 0; minute <= 180; minute += 10) {
      const stamp = new Date(Date.UTC(2026, 5, 2, 12, minute)).toISOString();
      events.push(event({ source, timestamp: stamp, conversationId: "long" }));
    }
    const sessions = buildSessions(events, assumptions);
    expect(sessions.map((session) => session.minutes)).toEqual([
      20,
      assumptions.sessionFloorMinutes,
      assumptions.sessionCapMinutes,
    ]);
  });

  it("does not merge two products into one session", () => {
    const sessions = buildSessions(
      [
        event({ source: "chatgpt", timestamp: "2026-05-01T12:00:00.000Z" }),
        event({ source: "claude", timestamp: "2026-05-01T12:05:00.000Z" }),
      ],
      assumptions,
    );
    expect(sessions).toHaveLength(2);
    expect(sessions.reduce((sum, session) => sum + session.minutes, 0)).toBe(
      assumptions.sessionFloorMinutes * 2,
    );
  });
});

describe("streaks", () => {
  const days: DayCount[] = [
    { date: "2026-01-01", count: 1, inYear: true },
    { date: "2026-01-02", count: 1, inYear: true },
    { date: "2026-01-03", count: 0, inYear: true },
    { date: "2026-01-04", count: 2, inYear: true },
    { date: "2026-01-05", count: 2, inYear: true },
    { date: "2026-01-06", count: 2, inYear: true },
  ];

  it("finds the longest run and the quiet gap inside it", () => {
    expect(longestStreak(days).days).toBe(3);
    expect(quietStretch(days)?.days).toBe(1);
  });

  it("ends the current streak on the last active day of a past year", () => {
    const streak = currentStreak(days, { today: "2026-11-30", graceDays: 1, yearIsCurrent: false });
    expect(streak).toMatchObject({ days: 3, start: "2026-01-04", end: "2026-01-06" });
  });

  it("uses a one-day grace when the year is still going", () => {
    const streak = currentStreak(days, { today: "2026-01-03", graceDays: 1, yearIsCurrent: true });
    expect(streak).toMatchObject({ days: 2, end: "2026-01-02" });
    const live = currentStreak(days, { today: "2026-01-06", graceDays: 1, yearIsCurrent: true });
    expect(live.days).toBe(3);
    const missed = currentStreak(days, { today: "2026-01-08", graceDays: 1, yearIsCurrent: true });
    expect(missed.days).toBe(0);
  });
});

describe("categories, outcomes, and cost", () => {
  it("names writing vs coding from the title and the first prompt", () => {
    const report = buildReport(
      [
        event({
          source: "chatgpt",
          timestamp: "2026-06-01T12:00:00.000Z",
          conversationId: "w",
          title: "Rewrite the launch email",
          prompt: "Please rewrite this email",
          promptChars: 26,
          role: "user",
          model: "gpt-5",
          modelTier: "premium",
        }),
        event({
          source: "chatgpt",
          timestamp: "2026-06-01T12:01:00.000Z",
          conversationId: "w",
          role: "assistant",
          model: "gpt-5",
          modelTier: "premium",
        }),
        event({
          source: "chatgpt",
          timestamp: "2026-06-01T12:05:00.000Z",
          conversationId: "w",
          role: "user",
          promptChars: 0,
        }),
        event({
          source: "claude",
          timestamp: "2026-06-02T12:00:00.000Z",
          conversationId: "c",
          title: "Fix the parser bug",
          prompt: "Refactor this TypeScript function",
          promptChars: 34,
          role: "user",
        }),
        event({
          source: "claude",
          timestamp: "2026-06-02T12:02:00.000Z",
          conversationId: "c",
          role: "assistant",
        }),
        event({
          source: "claude",
          timestamp: "2026-06-02T12:06:00.000Z",
          conversationId: "c",
          role: "user",
        }),
      ],
      { now: new Date("2026-11-30T12:00:00.000Z") },
    );
    expect(report.personality.name).toBe("The Editor");
    expect(report.categories.map((category) => category.label)).toContain("Writing");
    expect(report.categories.map((category) => category.label)).toContain("Coding");
    expect(report.models.map((model) => model.name)).toContain("GPT-5");
    expect(report.models.find((model) => model.name === "GPT-5")?.mark).toBe("openai");
    expect(report.limits.some((line) => line.startsWith("Claude"))).toBe(true);
  });

  it("marks a one-turn chat abandoned and a near-duplicate as a re-ask", () => {
    const report = buildReport(
      [
        ...chat("one", "2026-07-01T12:00:00.000Z", "Draft the launch email", 1),
        ...chat("two", "2026-07-01T13:00:00.000Z", "Rewrite the launch email please", 2),
        ...chat("three", "2026-07-02T12:00:00.000Z", "Rewrite the launch email", 2),
      ],
      { now: new Date("2026-11-30T12:00:00.000Z") },
    );
    expect(report.funnel.started).toBe(3);
    expect(report.funnel.finished).toBe(2);
    expect(report.funnel.reaskCount).toBe(1);
    expect(report.funnel.useful).toBe(1);
    expect(report.right.available).toBe(true);
    expect(report.right.pct).toBeGreaterThan(0);
    expect(report.right.savings).toBeNull();
  });

  it("never invents a price for included Cursor rows", () => {
    const cursor = parseExport("usage.csv", fixture("cursor.csv")).events;
    const bare = buildReport(cursor, { now: new Date("2026-11-30T12:00:00.000Z") });
    expect(bare.totalSpend).toBe(1.5);
    expect(bare.costPerUseful).toBeNull();
    expect(bare.costNote).toMatch(/not repriced/i);
    expect(bare.right.savings).toBeNull();

    const withPlan = buildReport(cursor, {
      now: new Date("2026-11-30T12:00:00.000Z"),
      plans: { cursor: 20 },
    });
    expect(withPlan.totalSpend).toBe(21.5);
    expect(withPlan.funnel.available).toBe(false);
  });

  it("adds a plan price only for months that source was used", () => {
    const events = chat(
      "paid",
      "2026-08-04T15:00:00.000Z",
      "Summarize the research notes for me",
      2,
    );
    const report = buildReport(events, {
      now: new Date("2026-11-30T12:00:00.000Z"),
      plans: { chatgpt: 20, claude: 100 },
    });
    expect(report.totalSpend).toBe(20);
    expect(report.costPerUseful).toBe("$20.00");
    expect(report.tokensFootnote).toBeNull();
    expect(report.deep.value.rows).toContainEqual([
      "Cost per useful outcome",
      "$20.00 ÷ 1 = $20.00",
    ]);
  });
});

describe("fixtures through the report", () => {
  it("parses every sample file and builds a report without throwing", () => {
    const events = [
      ...parseExport("conversations.json", fixture("chatgpt.json")).events,
      ...parseExport("claude.json", fixture("claude.json")).events,
      ...parseExport("usage.csv", fixture("cursor.csv")).events,
      ...parseExport("session.jsonl", fixture("claude-code.jsonl")).events,
    ];
    const report = buildReport(events, {
      now: new Date("2026-11-30T12:00:00.000Z"),
      plans: { chatgpt: 20 },
    });
    expect(report.year).toBe(2026);
    expect(report.hours).toBeGreaterThan(0);
    expect(report.tools.map((tool) => tool.name).sort()).toEqual([
      "ChatGPT",
      "Claude",
      "Claude Code",
      "Cursor",
    ]);
    expect(report.funnel.started).toBeGreaterThan(0);
    expect(report.share.perOutcome).not.toBe("Add price");
    const included = events.filter((event) => event.costBasis === "included");
    expect(included.every((event) => event.costUsd == null)).toBe(true);
  });
});

function chat(id: string, start: string, title: string, userTurns: number): TabEvent[] {
  const events: TabEvent[] = [];
  const startMs = new Date(start).getTime();
  for (let turn = 0; turn < userTurns; turn += 1) {
    events.push(
      event({
        source: "chatgpt",
        timestamp: new Date(startMs + turn * 60_000).toISOString(),
        conversationId: id,
        title,
        prompt: turn === 0 ? title : "",
        promptChars: turn === 0 ? title.length : 0,
        role: "user",
        model: "gpt-5",
        modelTier: "premium",
      }),
    );
    events.push(
      event({
        source: "chatgpt",
        timestamp: new Date(startMs + turn * 60_000 + 15_000).toISOString(),
        conversationId: id,
        title,
        role: "assistant",
        model: "gpt-5",
        modelTier: "premium",
      }),
    );
  }
  return events;
}

describe("comparisons", () => {
  it("leads with a well-known item whose count lands on a whole number", () => {
    const picks = pickComparisons((172 * 14) / 60, 2026, assumptions);
    expect(picks[0].sentence).toBe("That's like watching The Odyssey 14 times.");
    expect(picks[0].math).toBe("40 h ÷ 2 h 52 m = 14");
    expect(picks.length).toBeLessThanOrEqual(assumptions.comparisonCount);
  });

  it("says twice, marks rounded sources with about, and skips counts under the floor", () => {
    const picks = pickComparisons(3, 2026, assumptions);
    expect(picks.map((pick) => pick.sentence)).toContain("That's like watching Shrek twice.");
    expect(picks.find((pick) => pick.id === "iss-orbit")?.sentence).toContain("about twice");
    expect(picks.every((pick) => pick.times >= assumptions.comparisonTimes[0])).toBe(true);
    expect(pickComparisons(2 / 60, 2026, assumptions)).toEqual([]);
  });

  it("keeps any one kind to its share of the slots", () => {
    for (const hours of [3, 12, 85, 212, 900]) {
      const kinds = pickComparisons(hours, 2026, assumptions).map(
        (pick) => comparisonItems.find((item) => item.id === pick.id)?.kind,
      );
      for (const kind of new Set(kinds)) {
        expect(kinds.filter((value) => value === kind).length).toBeLessThanOrEqual(
          assumptions.comparisonMaxPerKind,
        );
      }
    }
  });

  it("gives every item a length and a source page", () => {
    for (const item of comparisonItems) {
      expect(item.minutes).toBeGreaterThan(0);
      expect(item.source.url).toMatch(/^https:\/\//);
    }
    expect(new Set(comparisonItems.map((item) => item.id)).size).toBe(comparisonItems.length);
  });

  it("shows the math and its source in Dig deeper", () => {
    const events = Array.from({ length: 12 * 5 }, (_, n) =>
      event({
        timestamp: new Date(
          Date.UTC(2026, 2, Math.floor(n / 5) + 1, 15, (n % 5) * 20),
        ).toISOString(),
        source: "chatgpt",
        conversationId: `c${Math.floor(n / 5)}`,
      }),
    );
    const report = buildReport(events, { now: new Date("2026-11-30T12:00:00Z") });
    expect(report.comparisons.length).toBeGreaterThan(0);
    const first = report.comparisons[0];
    expect(report.deep.hours.rows).toContainEqual([first.label, `${first.math} (${first.source})`]);
  });
});
