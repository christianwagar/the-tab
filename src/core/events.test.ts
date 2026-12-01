import { describe, expect, it } from "vitest";
import { eventSourceRows, modelReleases, yearEvents, type YearEvent } from "./data/events";
import type { DayCount } from "./types";

const span = (first: string, last: string): DayCount[] => [
  { date: first, count: 1, inYear: true },
  { date: last, count: 2, inYear: true },
];

describe("yearEvents", () => {
  it("keeps only markers inside the days you have data for", () => {
    const events = yearEvents(span("2026-03-01", "2026-06-10"), modelReleases);
    expect(events.map((event) => event.date)).toEqual([
      "2026-03-05",
      "2026-03-31",
      "2026-04-23",
      "2026-05-19",
      "2026-06-09",
    ]);
  });

  it("adds calendar quarter ends and puts a release before a quarter end on the same day", () => {
    const sameDay: YearEvent = { date: "2026-09-30", label: "X", detail: "X", kind: "release" };
    const events = yearEvents(span("2026-09-01", "2026-10-01"), [sameDay]);
    expect(events.map((event) => [event.date, event.kind])).toEqual([
      ["2026-09-30", "release"],
      ["2026-09-30", "quarter"],
    ]);
    expect(events[1]?.detail).toBe("End of Q3 2026 (calendar quarter)");
  });

  it("pins the year's moments and retirements by default, next to the launches", () => {
    const kinds = yearEvents(span("2026-06-01", "2026-07-02")).map((event) => [
      event.date,
      event.kind,
    ]);
    expect(kinds).toEqual([
      ["2026-06-09", "release"],
      ["2026-06-12", "moment"],
      ["2026-06-15", "farewell"],
      ["2026-06-30", "quarter"],
      ["2026-07-01", "moment"],
    ]);
  });

  it("ignores padding days and returns nothing with no data", () => {
    expect(yearEvents([])).toEqual([]);
    expect(yearEvents([{ date: "2026-03-31", count: 0, inYear: false }])).toEqual([]);
  });
});

describe("modelReleases", () => {
  it("dates every release and links the maker's own page", () => {
    for (const release of modelReleases) {
      expect(release.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(release.source?.url).toMatch(/^https:\/\//);
    }
  });

  it("gives Dig deeper a short source for each release", () => {
    const rows = eventSourceRows(yearEvents(span("2026-02-01", "2026-02-28")));
    expect(rows).toEqual([
      ["Feb 5 · Claude Opus 4.6", "anthropic.com/…/claude-opus-4-6"],
      ["Feb 13 · GPT-4o leaves ChatGPT", "openai.com/…/retiring-gpt-4o-and-older-models"],
      ["Feb 19 · Claude 3.7 Sonnet retires", "platform.claude.com/…/model-deprecations"],
      ["Feb 19 · Gemini 3.1 Pro", "blog.google/…/gemini-3-1-pro"],
    ]);
  });
});
