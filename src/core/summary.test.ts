import { describe, expect, it } from "vitest";
import { exampleReport } from "./example";
import { buildSummary } from "./summary";
import type { TabReport } from "./types";

describe("buildSummary", () => {
  it("reads every headline from the report", () => {
    const report = exampleReport();
    const summary = buildSummary(report);
    expect(summary.hours).toEqual({ value: "212", unit: "hours" });
    expect(summary.hoursNote).toBe("186 of 365 days · 35 min a day");
    const byLabel = Object.fromEntries(summary.tiles.map((tile) => [tile.label, tile]));
    expect(byLabel["Your AI stack"]?.value).toBe("4");
    expect(byLabel["Your AI stack"]?.note).toBe("Claude is 44% of your time");
    expect(byLabel["Day by day"]?.value).toBe("2,416");
    expect(byLabel["Your year in 3D"]?.value).toBe("November");
    expect(byLabel["Your year in 3D"]?.months).toEqual(report.monthlyHours);
    expect(byLabel["AI personality"]?.note).toBe("Writing 41% · Coding 27% · Research 18%");
    expect(byLabel["Top model"]?.value).toBe("Claude Sonnet");
    expect(byLabel["Output vs outcome"]?.value).toBe("59%");
    expect(byLabel["Cost per useful outcome"]?.value).toBe("$1.30");
    expect(byLabel["Right model for the job"]?.value).toBe("34%");
    expect(byLabel["Right model for the job"]?.unit).toBe(
      "of premium-model spend went to simple tasks",
    );
    expect(summary.guessLines).toEqual([]);
  });

  it("says n/a instead of inventing a number when the files lack one", () => {
    const report: TabReport = {
      ...exampleReport(),
      example: false,
      tools: [],
      models: [],
      monthlyHours: Array.from({ length: 12 }, () => 0),
      funnel: { ...exampleReport().funnel, available: false },
      costPerUseful: null,
      totalSpendLabel: null,
      right: { ...exampleReport().right, available: false },
    };
    const values = buildSummary(report).tiles.map((tile) => [tile.label, tile.value]);
    expect(values).toEqual([
      ["Your AI stack", "0"],
      ["Day by day", "2,416"],
      ["Your year in 3D", "n/a"],
      ["AI personality", "The Editor"],
      ["Top model", "n/a"],
      ["Output vs outcome", "n/a"],
      ["Cost per useful outcome", "n/a"],
      ["Right model for the job", "n/a"],
    ]);
    for (const tile of buildSummary(report).tiles) {
      expect(`${tile.value} ${tile.unit} ${tile.note}`).not.toMatch(/NaN|undefined|Infinity/);
    }
  });

  it("keeps the walk and the pop-culture lines on the summary", () => {
    const report = exampleReport();
    const summary = buildSummary(report);
    expect(summary.compares.map((line) => line.sentence)).toEqual([
      report.walk.sentence,
      ...report.comparisons.map((line) => line.sentence),
    ]);
    expect(report.comparisons.length).toBeGreaterThan(0);
    expect(
      summary.compares.some(
        (line) => line.id !== "walk" && /watching|listening|riding|flying/.test(line.sentence),
      ),
    ).toBe(true);
  });

  it("does not invent a comparison when the report has none", () => {
    const report = exampleReport();
    const blank = {
      ...report,
      comparisons: [],
      walk: { ...report.walk, sentence: "" },
    };
    expect(buildSummary(blank).compares).toEqual([]);
  });

  it("adds the guess lines only for a real tab with a guess", () => {
    const report = { ...exampleReport(), example: false, guess: { hours: 100, chats: null } };
    expect(buildSummary(report).guessLines).toEqual([
      "You guessed 100 hours. It was 212. More than you thought.",
    ]);
  });
});
