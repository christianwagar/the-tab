import { gunzipSync, gzipSync, strFromU8, strToU8 } from "fflate";
import type {
  Category,
  CostBasis,
  ModelTier,
  Outcome,
  ParsedExport,
  Role,
  SourceId,
  TabEvent,
  TaskComplexity,
} from "./types";

/**
 * A handoff between the CLI and the page. The page reads it from a URL
 * fragment (#data=...) or from a file the person drops. A fragment is not
 * sent to the server with the request.
 */
export const TAB_SITE = "https://the-tab.christianwagar.workers.dev";
export const TAB_URL_LIMIT = 1_000_000;
const MAX_GZIP = 2_000_000;
const MAX_JSON = 12_000_000;

const SOURCES = new Set<SourceId>(["chatgpt", "claude", "cursor", "claude-code"]);
const TIERS = new Set<ModelTier>(["premium", "standard", "fast", "unknown"]);
const CATEGORIES = new Set<Category>([
  "writing",
  "coding",
  "research",
  "analysis",
  "advice",
  "learning",
  "other",
]);
const COMPLEXITY = new Set<TaskComplexity>(["simple", "hard", "unknown"]);
const OUTCOMES = new Set<Outcome>(["finished", "abandoned", "unknown"]);
const BASES = new Set<CostBasis>(["metered", "included", "unknown"]);
const ROLES = new Set<Role>(["user", "assistant", "system", "tool", "other"]);

export interface TabLink {
  kind: "link";
  url: string;
}

export interface TabFile {
  kind: "file";
  json: string;
  reason: string;
}

export function encodeTabFragment(events: TabEvent[]): string {
  const json = JSON.stringify({
    v: 1,
    e: events.map(compact),
  });
  return toBase64Url(gzipSync(strToU8(json)));
}

export function decodeTabFragment(payload: string): ParsedExport {
  const cleaned = payload.trim();
  if (!cleaned)
    return { events: [], issues: [{ file: "link", message: "This link has no data." }] };
  let bytes: Uint8Array;
  try {
    bytes = fromBase64Url(cleaned);
  } catch {
    return { events: [], issues: [{ file: "link", message: "This link could not be read." }] };
  }
  if (bytes.length > MAX_GZIP) {
    return {
      events: [],
      issues: [{ file: "link", message: "This link is too big to open here." }],
    };
  }
  let text: string;
  try {
    const json = gunzipSync(bytes);
    if (json.length > MAX_JSON) {
      return {
        events: [],
        issues: [{ file: "link", message: "This link is too big to open here." }],
      };
    }
    text = strFromU8(json);
  } catch {
    return { events: [], issues: [{ file: "link", message: "This link could not be opened." }] };
  }
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { events: [], issues: [{ file: "link", message: "This link is not a Tab file." }] };
  }
  if (!data || typeof data !== "object") {
    return { events: [], issues: [{ file: "link", message: "This link is not a Tab file." }] };
  }
  const record = data as Record<string, unknown>;
  const list = Array.isArray(record.e)
    ? record.e
    : Array.isArray(record.events)
      ? record.events
      : null;
  if (record.v !== 1 || !list) {
    return {
      events: [],
      issues: [{ file: "link", message: "This link is from a different version." }],
    };
  }
  const events = list.map(revive).filter((event): event is TabEvent => event != null);
  if (events.length === 0) {
    return { events: [], issues: [{ file: "link", message: "This link had no usable events." }] };
  }
  return { events, issues: [] };
}

/** JSON file the page can drop. `{ tab: 1, events }` is the shape parseExport reads. */
export function bundleJson(events: TabEvent[]): string {
  return `${JSON.stringify({ tab: 1, events }, null, 2)}\n`;
}

export function eventsFromBundleFile(file: string, data: unknown): ParsedExport | null {
  if (!data || typeof data !== "object" || Array.isArray(data)) return null;
  const record = data as Record<string, unknown>;
  if (record.tab !== 1 || !Array.isArray(record.events)) return null;
  const events = record.events.map(revive).filter((event): event is TabEvent => event != null);
  if (events.length === 0) {
    return { events: [], issues: [{ file, message: "This Tab file had no usable events." }] };
  }
  return { events, issues: [] };
}

export function planHandoff(events: TabEvent[], limit = TAB_URL_LIMIT): TabLink | TabFile {
  const url = `${TAB_SITE}/#data=${encodeTabFragment(events)}`;
  if (url.length <= limit) return { kind: "link", url };
  return {
    kind: "file",
    json: bundleJson(events),
    reason: "This year is too big for a link. Drop the file on the page instead.",
  };
}

function compact(event: TabEvent): Record<string, unknown> {
  return {
    s: event.source,
    t: event.timestamp,
    m: event.model,
    r: event.modelTier,
    k: event.tokens,
    c: event.costUsd,
    b: event.costBasis,
    i: event.conversationId,
    g: event.category,
    x: event.taskComplexity,
    o: event.outcome,
    h: event.title,
    p: event.prompt,
    n: event.promptChars,
    l: event.role,
  };
}

function revive(entry: unknown): TabEvent | null {
  if (!entry || typeof entry !== "object") return null;
  const raw = entry as Record<string, unknown>;
  const source = oneOf(raw.s ?? raw.source, SOURCES);
  const timestamp =
    typeof (raw.t ?? raw.timestamp) === "string" ? String(raw.t ?? raw.timestamp) : "";
  if (!source || !timestamp) return null;
  const model = stringOrNull(raw.m ?? raw.model);
  const prompt = typeof (raw.p ?? raw.prompt) === "string" ? String(raw.p ?? raw.prompt) : "";
  const promptChars = numberOrNull(raw.n ?? raw.promptChars);
  return {
    source,
    timestamp,
    model,
    modelTier: oneOf(raw.r ?? raw.modelTier, TIERS) ?? "unknown",
    tokens: numberOrNull(raw.k ?? raw.tokens),
    costUsd: numberOrNull(raw.c ?? raw.costUsd),
    costBasis: oneOf(raw.b ?? raw.costBasis, BASES) ?? "unknown",
    conversationId: stringOrNull(raw.i ?? raw.conversationId),
    category: oneOf(raw.g ?? raw.category, CATEGORIES) ?? "other",
    taskComplexity: oneOf(raw.x ?? raw.taskComplexity, COMPLEXITY) ?? "unknown",
    outcome: oneOf(raw.o ?? raw.outcome, OUTCOMES) ?? "unknown",
    title: typeof (raw.h ?? raw.title) === "string" ? String(raw.h ?? raw.title) : "",
    prompt,
    promptChars: promptChars ?? prompt.length,
    role: oneOf(raw.l ?? raw.role, ROLES) ?? "other",
  };
}

function oneOf<T extends string>(value: unknown, allowed: Set<T>): T | null {
  return typeof value === "string" && allowed.has(value as T) ? (value as T) : null;
}

function stringOrNull(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function numberOrNull(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let index = 0; index < bytes.length; index += chunk) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunk));
  }
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/g, "");
}

function fromBase64Url(value: string): Uint8Array {
  const normalized = value.replaceAll("-", "+").replaceAll("_", "/");
  const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) out[index] = binary.charCodeAt(index);
  return out;
}
