import { describe, expect, it } from "vitest";
import { moments, modelKey, momentsIn, weekCount } from "./data/moments";
import { exampleReport } from "./example";
import {
  busiestMoment,
  comeback,
  farewells,
  storyDeep,
  storyItems,
  storyMonths,
  yearCounts,
} from "./story";
import type { DayCount } from "./types";

const day = (date: string, count: number): DayCount => ({ date, count, inYear: true });

describe("moments", () => {
  it("dates every moment and links a source page", () => {
    for (const moment of moments) {
      expect(moment.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(moment.source.url).toMatch(/^https:\/\//);
      expect(moment.detail.length).toBeGreaterThan(0);
      if (moment.kind === "farewell") expect(moment.models?.length).toBeGreaterThan(0);
    }
  });

  it("keeps one year in date order", () => {
    const dates = momentsIn(2026).map((moment) => moment.date);
    expect(dates).toEqual([...dates].sort());
    expect(momentsIn(1999)).toEqual([]);
  });

  it("counts the Monday-to-Sunday week around a date", () => {
    // Jun 12, 2026 is a Friday: the week runs Mon Jun 8 to Sun Jun 14.
    const daily = [
      day("2026-06-07", 50),
      day("2026-06-08", 3),
      day("2026-06-14", 4),
      day("2026-06-15", 9),
    ];
    expect(weekCount(daily, "2026-06-12")).toBe(7);
    expect(weekCount([{ date: "2026-06-10", count: 5, inYear: false }], "2026-06-12")).toBe(0);
  });

  it("matches model names however a file spells them", () => {
    expect(modelKey("GPT-4o")).toBe(modelKey("gpt 4o"));
    expect(modelKey("Claude Opus 4.1")).not.toBe(modelKey("Claude Opus 4"));
  });
});

describe("story", () => {
  it("counts the year's launches, moments and retirements", () => {
    const counts = yearCounts(2026);
    const items = storyItems(2026);
    expect(counts.releases + counts.moments + counts.farewells).toBe(items.length);
    expect(counts.moments).toBeGreaterThan(0);
    expect(yearCounts(1999)).toEqual({ releases: 0, moments: 0, farewells: 0 });
  });

  it("adds up your hours month by month, next to what happened", () => {
    const monthlyHours = [1, 2, 0, 3, 0, 0, 0, 0, 0, 0, 0, 4];
    const months = storyMonths({ year: 2026, monthlyHours });
    expect(months.map((month) => month.total)).toEqual([1, 3, 3, 6, 6, 6, 6, 6, 6, 6, 6, 10]);
    expect(months[5]?.items.map((item) => item.label)).toContain("Fable 5 pulled");
  });

  it("finds the moment you were busiest around, and none when you were away", () => {
    const daily = [day("2026-06-11", 12), day("2026-05-12", 2)];
    expect(busiestMoment({ year: 2026, daily })?.item.label).toBe("Fable 5 pulled");
    expect(busiestMoment({ year: 2026, daily: [day("2026-03-03", 5)] })).toBeNull();
  });

  it("shows your time with a retired model only on an exact match", () => {
    const models = [
      { name: "gpt-4o", hours: 6 },
      { name: "Claude Opus 4.1", hours: 2 },
    ] as Parameters<typeof farewells>[0]["models"];
    const gone = farewells({ year: 2026, models });
    const yours = (label: string) => gone.find((entry) => entry.moment.label === label)?.yours;
    expect(yours("GPT-4o leaves ChatGPT")).toBe(6);
    expect(yours("Opus 4.1 retires")).toBe(2);
    expect(yours("Opus 4 and Sonnet 4 retire")).toBeNull();
  });

  it("tells a pull and a return as one comeback", () => {
    expect(comeback(2026)).toEqual({ name: "Fable 5", gone: "2026-06-12", back: "2026-07-01" });
    expect(comeback(1999)).toBeNull();
  });

  it("gives every story card a Dig deeper sheet with sources", () => {
    const deep = storyDeep(exampleReport());
    expect(deep.year.rows.length).toBeGreaterThan(0);
    expect(deep.montage.rows.some(([, value]) => value.includes("anthropic.com"))).toBe(true);
    expect(deep.memoriam.rows.length).toBe(yearCounts(2026).farewells);
  });
});
