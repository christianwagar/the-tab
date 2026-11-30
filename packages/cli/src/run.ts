import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { bundleJson, planHandoff, type TabFile, type TabLink } from "../../../src/core/bundle";
import { formatDuration, shortDuration } from "../../../src/core/format";
import { buildReport } from "../../../src/core/metrics/report";
import { intakeFiles } from "../../../src/core/parse/intake";
import type { ParseIssue, TabEvent, TabReport } from "../../../src/core/types";
import { findClaudeCodeLogs } from "./discover";

export interface CliIo {
  stdout: (text: string) => void;
  stderr: (text: string) => void;
  isTTY: boolean;
  env: Record<string, string | undefined>;
  home: string;
  cwd: string;
  open: (url: string) => void;
  ask: (prompt: string) => Promise<string>;
  writeFile?: (path: string, text: string) => void;
}

export interface CliArgs {
  help: boolean;
  open: boolean;
  quiet: boolean;
  scan: boolean;
  out: string | null;
  paths: string[];
}

export function parseArgs(argv: string[]): CliArgs {
  const args: CliArgs = {
    help: false,
    open: false,
    quiet: false,
    scan: true,
    out: null,
    paths: [],
  };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index] ?? "";
    if (arg === "--help" || arg === "-h") args.help = true;
    else if (arg === "--open") args.open = true;
    else if (arg === "--quiet") args.quiet = true;
    else if (arg === "--no-scan") args.scan = false;
    else if (arg === "--out") {
      const next = argv[index + 1];
      if (!next) throw new Error("Pass a file name after --out.");
      args.out = next;
      index += 1;
    } else if (arg.startsWith("--out=")) args.out = arg.slice("--out=".length);
    else if (arg.startsWith("-")) throw new Error(`Unknown option ${arg}. Try tab --help.`);
    else args.paths.push(arg);
  }
  return args;
}

export function recapLines(report: TabReport): string[] {
  const tools = report.tools.map((tool) => `${tool.name} ${shortDuration(tool.hours)}`).join(" · ");
  return [
    "’26 — The Tab",
    `${report.year} · ${formatDuration(report.hours)} modeled · ${report.chats.toLocaleString("en-US")} ${report.chatNoun}`,
    tools || "No tools in this file.",
    "Finding value in the volume.",
    "Modeled, not metered. Nothing left this machine.",
  ];
}

export function loadPaths(paths: string[]): {
  files: { name: string; bytes: Uint8Array }[];
  issues: ParseIssue[];
} {
  const files: { name: string; bytes: Uint8Array }[] = [];
  const issues: ParseIssue[] = [];
  for (const file of paths) {
    try {
      files.push({ name: displayName(file), bytes: new Uint8Array(readFileSync(file)) });
    } catch {
      issues.push({ file: displayName(file), message: "Could not read this file." });
    }
  }
  return { files, issues };
}

export async function runCli(argv: string[], io: CliIo): Promise<number> {
  let args: CliArgs;
  try {
    args = parseArgs(argv);
  } catch (error) {
    io.stderr(`${error instanceof Error ? error.message : "Could not read those options."}\n`);
    return 1;
  }
  if (args.help) {
    io.stdout(`${HELP}\n`);
    return 0;
  }

  const discovered = args.scan ? findClaudeCodeLogs(io.home, io.env) : [];
  const paths = [
    ...discovered,
    ...args.paths.map((file) => (file.startsWith("/") ? file : join(io.cwd, file))),
  ];
  if (paths.length === 0) {
    io.stdout(
      "No Claude Code logs in ~/.claude/projects. Pass a Cursor CSV, a chat export, or a .jsonl file. Try tab --help.\n",
    );
    return 0;
  }

  const loaded = loadPaths(paths);
  const intake = intakeFiles(loaded.files);
  const issues = [...loaded.issues, ...intake.issues];
  if (intake.events.length === 0) {
    io.stderr(`${issues.map(formatIssue).join("\n")}\nNothing usable in those files.\n`);
    return 1;
  }

  const report = buildReport(intake.events);
  io.stdout(`${recapLines(report).join("\n")}\n`);
  if (issues.length > 0) io.stdout(`${issues.map(formatIssue).join("\n")}\n`);

  if (args.quiet && !args.open && !args.out) return 0;

  const handoff = planHandoff(intake.events);
  if (args.out) writeJson(io, args.out, intake.events);

  if (args.open) {
    openOrExplain(io, handoff, intake.events, Boolean(args.out));
    return 0;
  }
  if (args.quiet) return 0;
  if (!io.isTTY) {
    if (!args.out) writeJson(io, join(io.cwd, "tab-import.json"), intake.events);
    return 0;
  }

  io.stdout(
    "\nOpen your tab in the browser? The year rides in the address fragment (#data=). It is not sent to the server.\n",
  );
  const answer = (await io.ask("Open it? [y/N] ")).trim().toLowerCase();
  if (answer === "y" || answer === "yes") {
    openOrExplain(io, handoff, intake.events, Boolean(args.out));
    return 0;
  }
  if (!args.out) writeJson(io, join(io.cwd, "tab-import.json"), intake.events);
  return 0;
}

function openOrExplain(
  io: CliIo,
  handoff: TabLink | TabFile,
  events: TabEvent[],
  alreadyWritten: boolean,
): void {
  if (handoff.kind === "link") {
    io.stdout(`Opening the page. The fragment stays on this device.\n`);
    io.open(handoff.url);
    return;
  }
  io.stdout(`${handoff.reason}\n`);
  if (!alreadyWritten) writeJson(io, join(io.cwd, "tab-import.json"), events);
}

function writeJson(io: CliIo, file: string, events: TabEvent[]): void {
  const write = io.writeFile ?? writeFileSync;
  write(file, bundleJson(events));
  io.stdout(`Wrote ${file}. Drop that file on the page.\n`);
}

function displayName(file: string): string {
  const parts = file.split(/[/\\]/).filter(Boolean);
  return parts.slice(-2).join("/");
}

function formatIssue(issue: ParseIssue): string {
  return `${issue.file}: ${issue.message}`;
}

const HELP = `tab — your year with AI, on this machine

Usage
  tab                  Read Claude Code logs and print a short recap
  tab usage.csv        Also read a Cursor usage CSV, a chat export, or JSONL
  tab --open           Open the-tab.christianwagar.workers.dev with the year in the link
  tab --out mine.json  Write a file you can drop on the page

The link uses a #data= fragment. Browsers do not send the fragment to the server.
Nothing is uploaded.

Logs
  Claude Code    ~/.claude/projects/**/*.jsonl
                 CLAUDE_CONFIG_DIR replaces ~/.claude when it is set
  Cursor         Pass the usage CSV from cursor.com/dashboard/usage
  Codex          Not scanned. The rollout files use a different shape.

Finding value in the volume. Hours are modeled, not metered.`;
