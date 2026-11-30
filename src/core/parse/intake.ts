import type { ParseIssue, SourceId, TabEvent } from "../types";
import { sourceName } from "../text";
import { parseExport } from "./index";

const CHIP_ORDER: SourceId[] = ["chatgpt", "claude", "cursor", "claude-code"];

export type SourceGuess = SourceId | "mixed" | "unknown";

export interface Detection {
  file: string;
  source: SourceGuess;
  events: TabEvent[];
  issues: ParseIssue[];
}

export interface SourceChip {
  source: SourceId;
  name: string;
  count: number;
  unit: string;
}

export interface Intake {
  events: TabEvent[];
  issues: ParseIssue[];
  chips: SourceChip[];
  detections: Detection[];
}

/** Name the product in one file, including a ZIP of that export. */
export function detectExport(fileName: string, bytes: Uint8Array): Detection {
  const parsed = parseExport(fileName, bytes);
  return {
    file: fileName,
    source: guessFromEvents(parsed.events),
    events: parsed.events,
    issues: parsed.issues,
  };
}

/**
 * Read every dropped file. A bad file becomes an issue. The rest still count.
 * Chips are the sources we recognized, with a count, before the story plays.
 */
export function intakeFiles(files: { name: string; bytes: Uint8Array }[]): Intake {
  const detections = files.map((file) => detectExport(file.name, file.bytes));
  const events = detections.flatMap((detection) => detection.events);
  const issues = detections.flatMap((detection) => detection.issues);
  return { events, issues, chips: chipsFor(events), detections };
}

export function chipsFor(events: TabEvent[]): SourceChip[] {
  return CHIP_ORDER.flatMap((source) => {
    const rows = events.filter((event) => event.source === source);
    if (rows.length === 0) return [];
    const count = countOf(source, rows);
    return [{ source, name: sourceName(source), count, unit: unitOf(source, count) }];
  });
}

function guessFromEvents(events: TabEvent[]): SourceGuess {
  const sources = new Set(events.map((event) => event.source));
  if (sources.size === 0) return "unknown";
  if (sources.size > 1) return "mixed";
  return [...sources][0] ?? "unknown";
}

function countOf(source: SourceId, events: TabEvent[]): number {
  if (source === "cursor") return events.length;
  const ids = new Set(
    events.map((event) => event.conversationId).filter((id): id is string => Boolean(id)),
  );
  return ids.size > 0 ? ids.size : events.length;
}

function unitOf(source: SourceId, count: number): string {
  const plural = count === 1 ? "" : "s";
  if (source === "cursor") return `row${plural}`;
  if (source === "claude-code") return `session${plural}`;
  return `chat${plural}`;
}
