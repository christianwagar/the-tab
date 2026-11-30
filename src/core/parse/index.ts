import { unzipSync } from "fflate";
import { eventsFromBundleFile } from "../bundle";
import type { ParsedExport, ParseIssue, TabEvent } from "../types";
import { decodeText } from "../text";
import { parseChatGpt } from "./chatgpt";
import { looksLikeClaude, parseClaude } from "./claude";
import { parseClaudeCode } from "./claude-code";
import { parseCursor } from "./cursor";
import { wrongFileMessage } from "./file-kind";

/**
 * Read export files in the browser. Bytes stay in this function.
 * Nothing here sends a request.
 */
export function parseExport(fileName: string, bytes: Uint8Array): ParsedExport {
  const wrong = wrongFileMessage(fileName, bytes);
  if (wrong) return { events: [], issues: [{ file: fileName, message: wrong }] };
  try {
    if (isZip(fileName, bytes)) return parseZip(fileName, bytes);
    return parseOne(fileName, bytes);
  } catch {
    return {
      events: [],
      issues: [
        {
          file: fileName,
          message: "Could not read this file. Try downloading it again, then drop the new copy.",
        },
      ],
    };
  }
}

export function parseExports(files: { name: string; bytes: Uint8Array }[]): ParsedExport {
  const events: TabEvent[] = [];
  const issues: ParseIssue[] = [];
  for (const file of files) {
    const parsed = parseExport(file.name, file.bytes);
    events.push(...parsed.events);
    issues.push(...parsed.issues);
  }
  return { events, issues };
}

function parseZip(fileName: string, bytes: Uint8Array): ParsedExport {
  let entries: Record<string, Uint8Array>;
  try {
    entries = unzipSync(bytes);
  } catch {
    return {
      events: [],
      issues: [
        {
          file: fileName,
          message:
            "This ZIP could not be opened. It may not have finished downloading. Download it again from the email link and drop the new file.",
        },
      ],
    };
  }

  const events: TabEvent[] = [];
  const issues: ParseIssue[] = [];
  let recognized = 0;

  for (const [name, data] of Object.entries(entries)) {
    if (!isDataFile(name)) continue;
    recognized += 1;
    const parsed = parseOne(name, data);
    if (parsed.events.length === 0 && parsed.issues.length > 0) {
      issues.push(
        ...parsed.issues.map((issue) => ({ ...issue, file: `${fileName} → ${issue.file}` })),
      );
    } else {
      events.push(...parsed.events);
      issues.push(
        ...parsed.issues.map((issue) => ({ ...issue, file: `${fileName} → ${issue.file}` })),
      );
    }
  }

  if (recognized === 0) {
    issues.push({
      file: fileName,
      message:
        "Nothing we can read inside this ZIP. Drop the ZIP that ChatGPT or Claude emailed you, or a ZIP of your ~/.claude/projects folder.",
    });
  }
  return { events, issues };
}

function parseOne(fileName: string, bytes: Uint8Array): ParsedExport {
  const text = typeof bytes === "string" ? bytes : decodeBytes(bytes);
  const lower = fileName.toLowerCase();

  if (lower.endsWith(".jsonl")) return parseClaudeCode(fileName, text);
  if (lower.endsWith(".csv")) return parseCursor(fileName, text);

  if (looksLikeJsonl(text) && !lower.endsWith(".json")) return parseClaudeCode(fileName, text);

  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    if (looksLikeJsonl(text)) return parseClaudeCode(fileName, text);
    if (lower.endsWith(".csv") || looksLikeCsv(text)) return parseCursor(fileName, text);
    return {
      events: [],
      issues: [
        {
          file: fileName,
          message:
            "This is not a file we can read. Drop the export ZIP, CSV or .jsonl itself, not a screenshot or a PDF.",
        },
      ],
    };
  }

  if (Array.isArray(data) && data.length === 0) {
    return { events: [], issues: [{ file: fileName, message: "This file has an empty list." }] };
  }
  const bundled = eventsFromBundleFile(fileName, data);
  if (bundled) return bundled;
  if (looksLikeChatGpt(data)) return parseChatGpt(fileName, data);
  if (looksLikeClaude(data)) return parseClaude(fileName, data);
  if (looksLikeClaudeCodeJson(data)) {
    const jsonl = Array.isArray(data)
      ? data.map((entry) => JSON.stringify(entry)).join("\n")
      : text;
    return parseClaudeCode(fileName, jsonl);
  }
  return {
    events: [],
    issues: [
      {
        file: fileName,
        message:
          "We could not tell what this is. Use the ChatGPT or Claude export ZIP, a Cursor usage CSV, or Claude Code .jsonl files.",
      },
    ],
  };
}

function looksLikeChatGpt(data: unknown): boolean {
  const list = Array.isArray(data)
    ? data
    : data &&
        typeof data === "object" &&
        Array.isArray((data as Record<string, unknown>).conversations)
      ? ((data as Record<string, unknown>).conversations as unknown[])
      : data && typeof data === "object"
        ? [data]
        : [];
  return list.some((entry) => {
    if (!entry || typeof entry !== "object") return false;
    const record = entry as Record<string, unknown>;
    return Boolean(record.mapping || record.current_node || record.currentNode);
  });
}

function looksLikeClaudeCodeJson(data: unknown): boolean {
  const list = Array.isArray(data) ? data : [data];
  return list.some((entry) => {
    if (!entry || typeof entry !== "object") return false;
    const record = entry as Record<string, unknown>;
    return Boolean(record.message && (record.sessionId || record.timestamp || record.type));
  });
}

function looksLikeJsonl(text: string): boolean {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length < 1 || !lines[0]?.startsWith("{")) return false;
  if (lines.length === 1) return false;
  return lines.slice(0, 4).every((line) => line.startsWith("{"));
}

function looksLikeCsv(text: string): boolean {
  const first = text.split(/\r?\n/, 1)[0] ?? "";
  return /date/i.test(first) && first.includes(",") && /model|cost|token/i.test(first);
}

function isZip(fileName: string, bytes: Uint8Array): boolean {
  if (fileName.toLowerCase().endsWith(".zip")) return true;
  return (
    bytes.length >= 4 &&
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    (bytes[2] === 0x03 || bytes[2] === 0x05)
  );
}

function isDataFile(name: string): boolean {
  const base = name.split("/").pop() ?? name;
  if (!base || name.endsWith("/") || base.startsWith(".") || name.includes("__MACOSX"))
    return false;
  return /\.(json|jsonl|csv|txt)$/i.test(base);
}

function decodeBytes(bytes: Uint8Array): string {
  return decodeText(bytes);
}
