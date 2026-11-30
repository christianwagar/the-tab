import { describe, expect, it } from "vitest";
import { buildReport } from "./metrics/report";
import { writingTopicFor } from "./text";
import type { TabEvent } from "./types";

function chat(id: string, day: number, title: string): TabEvent[] {
  const base = {
    source: "chatgpt" as const,
    model: null,
    modelTier: "unknown" as const,
    tokens: null,
    costUsd: null,
    costBasis: "unknown" as const,
    conversationId: id,
    category: "other" as const,
    taskComplexity: "unknown" as const,
    outcome: "unknown" as const,
    title,
    prompt: "",
    promptChars: 0,
  };
  const start = Date.UTC(2026, 2, day, 15, 0);
  return [
    {
      ...base,
      timestamp: new Date(start).toISOString(),
      role: "user",
      prompt: title,
      promptChars: title.length,
    },
    { ...base, timestamp: new Date(start + 20 * 60_000).toISOString(), role: "assistant" },
    { ...base, timestamp: new Date(start + 40 * 60_000).toISOString(), role: "user" },
  ];
}

describe("writing topics", () => {
  it("matches whole words only", () => {
    expect(writingTopicFor("Draft a pitch email to a new prospect", "")).toBe("sales");
    expect(writingTopicFor("Reply to a customer about a refund", "")).toBe("customers");
    expect(writingTopicFor("Rewrite the leaderboard email", "")).toBeNull();
  });

  it("adds up hours per topic and hides topics with too few chats", () => {
    const events: TabEvent[] = [];
    for (let day = 1; day <= 6; day += 1)
      events.push(...chat(`s${day}`, day, "Rewrite this sales email"));
    for (let day = 10; day <= 12; day += 1)
      events.push(...chat(`c${day}`, day, "Rewrite this email to a customer"));
    const report = buildReport(events, { now: new Date("2026-11-30T12:00:00Z") });
    expect(report.writingTopics.map((topic) => topic.label)).toEqual(["Sales emails"]);
    expect(report.writingTopics[0]?.chats).toBe(6);
    expect(report.writingTopics[0]?.hours).toBeCloseTo(4, 5);
    const sheet = report.deep.persona;
    expect(sheet?.rows.some(([label]) => label === "Writing: sales emails")).toBe(true);
    expect(sheet?.note).toContain("Nothing you wrote is shown.");
  });
});
