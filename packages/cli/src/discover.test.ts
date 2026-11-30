import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { buildReport } from "../../../src/core/metrics/report";
import { parseExport } from "../../../src/core/parse/index";
import { findClaudeCodeLogs } from "./discover";
import { loadPaths, recapLines, runCli, type CliIo } from "./run";

const fixture = readFileSync(
  new URL("../../../src/core/fixtures/claude-code.jsonl", import.meta.url),
);
const cursor = readFileSync(new URL("../../../src/core/fixtures/cursor.csv", import.meta.url));
const temps: string[] = [];

afterEach(() => {
  for (const dir of temps.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe("Claude Code log discovery", () => {
  it("finds jsonl files under projects and honors CLAUDE_CONFIG_DIR", () => {
    const home = tempDir();
    const config = join(home, "custom-claude");
    mkdirSync(join(home, ".claude", "projects", "demo"), { recursive: true });
    writeFileSync(join(home, ".claude", "projects", "demo", "ignored.jsonl"), fixture);
    mkdirSync(join(config, "projects", "app", "subagents"), { recursive: true });
    writeFileSync(join(config, "projects", "app", "session.jsonl"), fixture);
    writeFileSync(join(config, "projects", "app", "subagents", "child.jsonl"), fixture);
    writeFileSync(join(config, "history.jsonl"), fixture);

    const found = findClaudeCodeLogs(home, { CLAUDE_CONFIG_DIR: config });
    expect(found.map((file) => file.slice(config.length + 1))).toEqual([
      "projects/app/session.jsonl",
      "projects/app/subagents/child.jsonl",
    ]);
    expect(found.some((file) => file.includes(`${home}/.claude`))).toBe(false);
  });

  it("uses ~/.claude/projects when CLAUDE_CONFIG_DIR is unset", () => {
    const home = tempDir();
    mkdirSync(join(home, ".claude", "projects", "demo"), { recursive: true });
    writeFileSync(join(home, ".claude", "projects", "demo", "session.jsonl"), fixture);
    const found = findClaudeCodeLogs(home, {});
    expect(found).toEqual([join(home, ".claude", "projects", "demo", "session.jsonl")]);
  });

  it("returns nothing when the folder is missing", () => {
    expect(findClaudeCodeLogs(tempDir(), {})).toEqual([]);
  });
});

describe("CLI summary", () => {
  it("prints a local recap and does not invent a cost", async () => {
    const home = tempDir();
    const projects = join(home, ".claude", "projects", "demo");
    mkdirSync(projects, { recursive: true });
    writeFileSync(join(projects, "session.jsonl"), fixture);
    const lines: string[] = [];
    const code = await runCli(["--quiet"], { ...silent(lines), home, cwd: home });
    expect(code).toBe(0);
    const recap = lines.join("");
    expect(recap).toContain("’26 — The Tab");
    expect(recap).toContain("Modeled, not metered.");
    expect(recap).toContain("Finding value in the volume.");
    expect(recap).toContain("Claude Code");
    expect(recap).not.toMatch(/\$\d/);

    const loaded = loadPaths([join(projects, "session.jsonl")]);
    const report = buildReport(
      parseExport("session.jsonl", loaded.files[0]?.bytes ?? new Uint8Array()).events,
    );
    expect(recapLines(report).join("\n")).toContain("Modeled, not metered.");
    expect(report.totalSpend).toBeNull();
  });

  it("adds a Cursor CSV passed on the command line", async () => {
    const home = tempDir();
    const csv = join(home, "usage.csv");
    writeFileSync(csv, cursor);
    const lines: string[] = [];
    const code = await runCli(["--quiet", "--no-scan", csv], { ...silent(lines), home, cwd: home });
    expect(code).toBe(0);
    expect(lines.join("")).toContain("Cursor");
  });

  it("writes a drop file instead of opening when asked not to prompt", async () => {
    const home = tempDir();
    const csv = join(home, "usage.csv");
    writeFileSync(csv, cursor);
    const lines: string[] = [];
    let written = "";
    const code = await runCli(["--no-scan", "usage.csv"], {
      ...silent(lines),
      isTTY: false,
      home,
      cwd: home,
      writeFile: (_file, text) => {
        written = text;
      },
    });
    expect(code).toBe(0);
    expect(written).toContain('"tab": 1');
    expect(written).toContain('"source": "cursor"');
    expect(lines.join("")).toContain("tab-import.json");
  });
});

function tempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "tab-cli-"));
  temps.push(dir);
  return dir;
}

function silent(lines: string[]): CliIo {
  return {
    stdout: (text) => lines.push(text),
    stderr: (text) => lines.push(text),
    isTTY: false,
    env: {},
    home: "/",
    cwd: "/",
    open: () => {
      throw new Error("should not open a browser");
    },
    ask: async () => "n",
  };
}
