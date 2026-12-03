import { describe, expect, it } from "vitest";
import { cleanGuess, parseShare, revealLine, roundForShare, shareFrom } from "./guess";
import { buildReport } from "./metrics/report";

describe("guess", () => {
  it("rounds to whole numbers under 10, then to the nearest 10", () => {
    expect(roundForShare(3.4)).toBe(3);
    expect(roundForShare(14)).toBe(10);
    expect(roundForShare(15)).toBe(20);
    expect(roundForShare(-5)).toBe(0);
    expect(roundForShare(Number.NaN)).toBe(0);
  });

  it("reads a typed guess or leaves it blank", () => {
    expect(cleanGuess("", 100)).toBeNull();
    expect(cleanGuess("abc", 100)).toBeNull();
    expect(cleanGuess("-3", 100)).toBeNull();
    expect(cleanGuess("42.6", 100)).toBe(43);
    expect(cleanGuess("999", 100)).toBe(100);
  });

  it("shares only rounded totals, the year and known tools", () => {
    const share = shareFrom(
      { year: 2026, hours: 212.4, chats: 2416, tools: [{ id: "claude" }, { id: "gemini" }] },
      { hours: 120, chats: null },
    );
    expect(share).toEqual({
      year: 2026,
      guessHours: 120,
      actualHours: 210,
      guessChats: null,
      actualChats: 2420,
      tools: ["claude", "gemini"],
    });
  });

  it("refuses a share with no guess or a bad year", () => {
    const base = { year: 2026, actualHours: 10, actualChats: 10, guessHours: 5, tools: [] };
    expect(parseShare(base, 2026)).not.toBeNull();
    expect(parseShare({ ...base, guessHours: null }, 2026)).toBeNull();
    expect(parseShare({ ...base, year: 1999 }, 2026)).toBeNull();
    expect(parseShare(null, 2026)).toBeNull();
  });

  it("says how close the guess was", () => {
    expect(revealLine(100, 212, "hours")).toBe(
      "You guessed 100 hours. It was 212. More than you thought.",
    );
    expect(revealLine(200, 212, "hours")).toBe("You guessed 200 hours. It was 212. Pretty close.");
    expect(revealLine(400, 212, "hours")).toBe(
      "You guessed 400 hours. It was 212. Less than you thought.",
    );
  });

  it("carries the guess into the report without changing anything else", () => {
    const report = buildReport([], { guess: { hours: 50, chats: null } });
    expect(report.guess).toEqual({ hours: 50, chats: null });
    expect(buildReport([]).guess).toBeNull();
  });
});
