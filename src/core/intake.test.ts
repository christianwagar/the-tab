import { readFileSync } from "node:fs";
import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { bundleJson, decodeTabFragment, encodeTabFragment, planHandoff } from "./bundle";
import { detectExport, intakeFiles } from "./parse/intake";
import { parseExport } from "./parse/index";

const fixture = (name: string) =>
  new Uint8Array(readFileSync(new URL(`./fixtures/${name}`, import.meta.url)));

describe("zip detection", () => {
  it("reads a ChatGPT export zip as ChatGPT", () => {
    const zipped = zipSync({
      "conversations.json": fixture("chatgpt.json"),
      "chat.html": strToU8("<html>ignore</html>"),
    });
    const detected = detectExport("chatgpt-export.zip", zipped);
    expect(detected.source).toBe("chatgpt");
    expect(detected.events.length).toBeGreaterThan(0);
    expect(detected.events.every((event) => event.source === "chatgpt")).toBe(true);
  });

  it("reads a Claude export zip as Claude", () => {
    const zipped = zipSync({
      "users/conversations.json": fixture("claude.json"),
      "users.json": strToU8('{"email":"person@example.com"}'),
    });
    const detected = detectExport("claude-data.zip", zipped);
    expect(detected.source).toBe("claude");
    expect(detected.events.every((event) => event.source === "claude")).toBe(true);
  });

  it("keeps going when a zip will not open", () => {
    const detected = detectExport("broken.zip", new TextEncoder().encode("not a zip"));
    expect(detected.source).toBe("unknown");
    expect(detected.events).toEqual([]);
    expect(detected.issues[0]?.message).toMatch(/ZIP|read/i);
  });

  it("names both products inside one zip", () => {
    const zipped = zipSync({
      "conversations.json": fixture("chatgpt.json"),
      "usage.csv": fixture("cursor.csv"),
    });
    const detected = detectExport("together.zip", zipped);
    expect(detected.source).toBe("mixed");
    expect(new Set(detected.events.map((event) => event.source))).toEqual(
      new Set(["chatgpt", "cursor"]),
    );
  });
});

describe("source auto-detect", () => {
  it("names each loose file, and skips one it does not know", () => {
    const intake = intakeFiles([
      {
        name: "chatgpt-export.zip",
        bytes: zipSync({ "conversations.json": fixture("chatgpt.json") }),
      },
      { name: "claude.zip", bytes: zipSync({ "conversations.json": fixture("claude.json") }) },
      { name: "usage.csv", bytes: fixture("cursor.csv") },
      { name: "session.jsonl", bytes: fixture("claude-code.jsonl") },
      { name: "notes.json", bytes: fixture("bad.json") },
    ]);
    expect(intake.chips.map((chip) => `${chip.name} ${chip.count} ${chip.unit}`)).toEqual([
      "ChatGPT 2 chats",
      "Claude 2 chats",
      "Cursor 4 rows",
      "Claude Code 1 session",
    ]);
    expect(intake.events.length).toBeGreaterThan(0);
    expect(intake.issues.some((issue) => issue.file === "notes.json")).toBe(true);
    expect(intake.detections.find((item) => item.file === "usage.csv")?.source).toBe("cursor");
    expect(intake.detections.find((item) => item.file === "session.jsonl")?.source).toBe(
      "claude-code",
    );
  });

  it("does not throw away a good file when another file is bad", () => {
    const intake = intakeFiles([
      { name: "broken.zip", bytes: new TextEncoder().encode("nope") },
      { name: "usage.csv", bytes: fixture("cursor.csv") },
    ]);
    expect(intake.chips.map((chip) => chip.source)).toEqual(["cursor"]);
    expect(intake.issues.length).toBeGreaterThan(0);
  });

  it("reads a Tab file written for the drop zone", () => {
    const parsed = parseExport("usage.csv", fixture("cursor.csv"));
    const file = new TextEncoder().encode(bundleJson(parsed.events));
    const again = parseExport("tab-import.json", file);
    expect(again.issues).toEqual([]);
    expect(again.events).toHaveLength(parsed.events.length);
    expect(again.events[0]?.source).toBe("cursor");
    expect(again.events[0]?.costUsd).toBeNull();
  });
});

describe("link fragment", () => {
  it("round-trips events and does not invent a cost", () => {
    const parsed = parseExport("session.jsonl", fixture("claude-code.jsonl"));
    const decoded = decodeTabFragment(encodeTabFragment(parsed.events));
    expect(decoded.issues).toEqual([]);
    expect(decoded.events.map((event) => event.costUsd)).toEqual(
      parsed.events.map((event) => event.costUsd),
    );
    expect(decoded.events.map((event) => event.tokens)).toEqual(
      parsed.events.map((event) => event.tokens),
    );
    expect(decoded.events.map((event) => event.prompt)).toEqual(
      parsed.events.map((event) => event.prompt),
    );
  });

  it("writes a file when the link would be too long", () => {
    const parsed = parseExport("usage.csv", fixture("cursor.csv"));
    const handoff = planHandoff(parsed.events, 40);
    expect(handoff.kind).toBe("file");
    if (handoff.kind === "file") expect(handoff.json).toContain('"tab": 1');
  });

  it("reports a broken fragment without throwing", () => {
    const decoded = decodeTabFragment("not-a-real-payload");
    expect(decoded.events).toEqual([]);
    expect(decoded.issues[0]?.message).toMatch(/could not/i);
  });
});
