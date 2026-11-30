import { readFileSync } from "node:fs";
import { zipSync, strToU8 } from "fflate";
import { describe, expect, it } from "vitest";
import { parseExport } from "./parse/index";
import { readCost } from "./parse/cursor";

const fixture = (name: string) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url));

describe("ChatGPT export", () => {
  const parsed = parseExport("conversations.json", fixture("chatgpt.json"));

  it("walks current_node through parents and drops the side branch", () => {
    const texts = parsed.events.map((event) => event.prompt).join(" ");
    expect(texts).not.toContain("SIDE BRANCH");
    const models = parsed.events.map((event) => event.model);
    expect(models).toContain("gpt-5");
    expect(models).not.toContain("gpt-4o-mini");
    const email = parsed.events.filter((event) => event.conversationId === "conv-email");
    expect(email).toHaveLength(3);
    expect(email[0]?.timestamp.startsWith("2026-01-")).toBe(true);
    expect(email.find((event) => event.role === "assistant")?.modelTier).toBe("premium");
  });

  it("reads a string timestamp and does not invent tokens or cost", () => {
    const abandoned = parsed.events.filter((event) => event.conversationId === "conv-abandoned");
    expect(abandoned.length).toBe(2);
    expect(abandoned.every((event) => event.tokens == null && event.costUsd == null)).toBe(true);
    expect(parsed.issues).toEqual([]);
  });
});

describe("Claude export", () => {
  const parsed = parseExport("conversations.json", fixture("claude.json"));

  it("reads sender, timestamps, and a content array, and leaves model empty", () => {
    expect(parsed.issues).toEqual([]);
    const dns = parsed.events.filter((event) => event.conversationId === "claude-dns");
    expect(dns.map((event) => event.role)).toEqual(["user", "assistant", "user"]);
    expect(dns[0]?.title).toBe("Explain how DNS works");
    expect(dns[0]?.prompt).toContain("DNS");
    expect(
      dns.every((event) => event.model == null && event.tokens == null && event.costUsd == null),
    ).toBe(true);
    const bug = parsed.events.filter((event) => event.conversationId === "claude-bug");
    expect(bug).toHaveLength(1);
    expect(bug[0]?.prompt).toContain("TypeScript");
  });

  it("prefers content text blocks and still reads a plain text field", () => {
    const both = [
      {
        uuid: "both",
        name: "Both fields",
        created_at: "2026-02-04T15:00:00.000Z",
        chat_messages: [
          {
            sender: "human",
            created_at: "2026-02-04T15:00:00.000Z",
            text: "Real ask\nThis block is not supported on your current device yet.",
            content: [
              { type: "text", text: "Real ask" },
              { type: "thinking", thinking: "hidden" },
            ],
          },
        ],
      },
      {
        uuid: "plain",
        name: "Plain text only",
        created_at: "2026-02-04T16:00:00.000Z",
        chat_messages: [
          {
            sender: "human",
            created_at: "2026-02-04T16:00:00.000Z",
            text: "Only the text field",
          },
        ],
      },
    ];
    const parsed = parseExport("both.json", new TextEncoder().encode(JSON.stringify(both)));
    const prompts = parsed.events.map((event) => event.prompt);
    expect(prompts[0]).toBe("Real ask");
    expect(prompts.join(" ")).not.toContain("not supported");
    expect(prompts.join(" ")).not.toContain("hidden");
    expect(parsed.events[1]?.prompt).toBe("Only the text field");
  });
});

describe("Cursor CSV", () => {
  const parsed = parseExport("usage.csv", fixture("cursor.csv"));

  it("keeps printed cost, refuses to price included rows, and uses Total Tokens", () => {
    expect(parsed.events).toHaveLength(4);
    const [included, metered, later, maxMode] = parsed.events;
    expect(included?.costBasis).toBe("included");
    expect(included?.costUsd).toBeNull();
    expect(included?.tokens).toBe(400);
    expect(included?.modelTier).toBe("standard");
    expect(metered?.costUsd).toBe(1.5);
    expect(metered?.costBasis).toBe("metered");
    expect(metered?.tokens).toBe(30);
    expect(metered?.modelTier).toBe("premium");
    expect(later?.costUsd).toBeNull();
    expect(maxMode?.model).toContain("sonnet");
    expect(maxMode?.modelTier).toBe("premium");
    expect(maxMode?.costUsd).toBeNull();
  });

  it("sums token columns only when there is no total", () => {
    const csv =
      "Date,Model,Input Tokens,Output Tokens,Cost\n2026-05-01T12:00:00.000Z,gpt-4o-mini,10,5,-\n";
    const parsed = parseExport("partial.csv", new TextEncoder().encode(csv));
    expect(parsed.events[0]?.tokens).toBe(15);
    expect(parsed.events[0]?.modelTier).toBe("fast");
    expect(parsed.events[0]?.costUsd).toBeNull();
  });

  it("reads a date-only cell and treats Included as unpriced, even beside Cost to you", () => {
    expect(readCost("Included")).toEqual({ costUsd: null, costBasis: "included" });
    const csv = [
      "Date,Kind,Model,Total Tokens,Cost,Cost to you",
      "2026-01-15,chat,claude-4.5-sonnet,100,Included,$0",
      "2026-01-15 15:04:05,chat,gpt-5,10,1.25,$1.25",
    ].join("\n");
    const parsed = parseExport("usage-included.csv", new TextEncoder().encode(csv));
    expect(parsed.issues).toEqual([]);
    expect(parsed.events).toHaveLength(2);
    expect(parsed.events[0]?.costBasis).toBe("included");
    expect(parsed.events[0]?.costUsd).toBeNull();
    expect(parsed.events[0]?.timestamp.startsWith("2026-01-15")).toBe(true);
    expect(parsed.events[1]?.costUsd).toBe(1.25);
    expect(parsed.events[1]?.costBasis).toBe("metered");
  });

  it("parses a quoted comma and treats a dash as included", () => {
    expect(readCost("-")).toEqual({ costUsd: null, costBasis: "included" });
    expect(readCost("$1.25")).toEqual({ costUsd: 1.25, costBasis: "metered" });
    const csv = 'Date,Model,Cost,Note\n"2026-05-01T12:00:00.000Z","gpt-5","2.00","hello, world"\n';
    const parsed = parseExport("quoted.csv", new TextEncoder().encode(csv));
    expect(parsed.events[0]?.costUsd).toBe(2);
    expect(parsed.events[0]?.model).toBe("gpt-5");
  });
});

describe("Claude Code JSONL", () => {
  const parsed = parseExport("session.jsonl", fixture("claude-code.jsonl"));

  it("reads the session, model, and input plus output tokens, skipping cache reads", () => {
    expect(parsed.events).toHaveLength(3);
    expect(parsed.events.every((event) => event.conversationId === "s1")).toBe(true);
    const assistant = parsed.events.find((event) => event.role === "assistant");
    expect(assistant?.model).toBe("claude-sonnet-4-5");
    expect(assistant?.modelTier).toBe("standard");
    expect(assistant?.tokens).toBe(1200);
    expect(assistant?.costUsd).toBeNull();
    expect(parsed.events[0]?.prompt).toContain("billing");
    expect(JSON.stringify(parsed.events)).not.toContain("/secret/project");
    expect(parsed.issues[0]?.message).toMatch(/Skipped 1/);
  });

  it("counts a streamed reply once and leaves out lines the person did not type", () => {
    const streamed = parseExport("streamed.jsonl", fixture("claude-code-streamed.jsonl"));
    expect(streamed.issues).toEqual([]);
    const opus = streamed.events.filter((event) => event.model === "claude-opus-4-5");
    expect(opus).toHaveLength(1);
    expect(opus[0]?.tokens).toBe(2300);
    const users = streamed.events.filter((event) => event.role === "user");
    expect(users).toHaveLength(1);
    expect(users[0]?.prompt).toBe("Add retry logic to the upload client");
    expect(streamed.events.filter((event) => event.role === "tool")).toHaveLength(1);
    expect(streamed.events.filter((event) => event.role === "other")).toHaveLength(2);
    expect(streamed.events.find((event) => event.model === "claude-haiku-4-5")?.tokens).toBe(550);
    expect(streamed.events.some((event) => event.model === "<synthetic>")).toBe(false);
    expect(JSON.stringify(streamed.events)).not.toContain("upload callers");
  });
});

describe("graceful failures", () => {
  it("reports an unrecognized JSON file without throwing", () => {
    const parsed = parseExport("notes.json", fixture("bad.json"));
    expect(parsed.events).toEqual([]);
    expect(parsed.issues[0]?.message).toMatch(/could not tell what this is/);
  });

  it("reports a CSV with no date column", () => {
    const parsed = parseExport("nope.csv", new TextEncoder().encode("Name,Value\nA,1\n"));
    expect(parsed.events).toEqual([]);
    expect(parsed.issues[0]?.message).toMatch(/date/i);
  });

  it("reads a ChatGPT zip in the browser and ignores other files inside it", () => {
    const zipped = zipSync({
      "conversations.json": fixture("chatgpt.json"),
      "chat.html": strToU8("<html>ignore</html>"),
      "folder/user.json": strToU8('{"id":"x"}'),
    });
    const parsed = parseExport("export.zip", zipped);
    expect(parsed.events.length).toBeGreaterThan(0);
    expect(parsed.events.every((event) => event.source === "chatgpt")).toBe(true);
  });

  it("reports a broken zip", () => {
    const parsed = parseExport("broken.zip", new TextEncoder().encode("not a zip"));
    expect(parsed.events).toEqual([]);
    expect(parsed.issues[0]?.message).toMatch(/ZIP|read/i);
  });
});
