import { assumptions } from "../assumptions";
import type { ParsedExport, ParseIssue, Role, TabEvent } from "../types";
import { capPrompt, modelTier, toIso } from "../text";

/**
 * Claude Code session logs (~/.claude/projects/*.jsonl).
 * Each line is one JSON object. We keep user and assistant messages,
 * group them by sessionId, and read model plus usage tokens when present.
 * Cache-read tokens are not added (see assumptions). Cost is usually absent
 * and is never invented. Local paths on the line are ignored.
 */
export function parseClaudeCode(file: string, text: string): ParsedExport {
  const events: TabEvent[] = [];
  const issues: ParseIssue[] = [];
  const lines = text.split(/\r?\n/);
  let bad = 0;
  let kept = 0;
  const prompted = new Set<string>();

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    let data: unknown;
    try {
      data = JSON.parse(trimmed);
    } catch {
      bad += 1;
      continue;
    }
    if (!data || typeof data !== "object") continue;
    const record = data as Record<string, unknown>;
    const message = record.message;
    if (!message || typeof message !== "object") continue;
    const msg = message as Record<string, unknown>;
    const role = roleOf(record, msg);
    if (role !== "user" && role !== "assistant") continue;
    const timestamp = toIso(record.timestamp) || toIso(record.created_at) || toIso(msg.created_at);
    if (!timestamp) {
      bad += 1;
      continue;
    }
    const session =
      stringOf(record.sessionId) || stringOf(record.session_id) || `claude-code-${file}`;
    const model = stringOf(msg.model) || stringOf(record.model);
    const textBody = textOf(msg.content);
    const promptFields =
      role === "user" && !prompted.has(session)
        ? capPrompt(textBody)
        : { prompt: "", promptChars: 0 };
    if (role === "user" && textBody.trim()) prompted.add(session);
    const tokens = tokensOf(msg.usage);
    events.push({
      source: "claude-code",
      timestamp,
      model,
      modelTier: modelTier(model),
      tokens,
      costUsd: null,
      costBasis: "unknown",
      conversationId: session,
      category: "other",
      taskComplexity: "unknown",
      outcome: "unknown",
      title: "",
      prompt: promptFields.prompt,
      promptChars: promptFields.promptChars,
      role,
    });
    kept += 1;
  }

  if (kept === 0) {
    issues.push({
      file,
      message:
        "No Claude Code messages in this JSONL. Expected lines with a message, a role, and a timestamp.",
    });
  } else if (bad > 0) {
    issues.push({
      file,
      message: `Skipped ${bad} Claude Code line${bad === 1 ? "" : "s"} that were not usable messages.`,
    });
  }
  return { events, issues };
}

function roleOf(record: Record<string, unknown>, message: Record<string, unknown>): Role {
  const role = (stringOf(message.role) || stringOf(record.type) || "").toLowerCase();
  if (role === "user" || role === "human") return "user";
  if (role === "assistant") return "assistant";
  return "other";
}

function textOf(content: unknown): string {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content
    .map((part) => {
      if (typeof part === "string") return part;
      if (
        part &&
        typeof part === "object" &&
        typeof (part as Record<string, unknown>).text === "string"
      ) {
        return (part as Record<string, unknown>).text as string;
      }
      return "";
    })
    .filter(Boolean)
    .join("\n");
}

function tokensOf(usage: unknown): number | null {
  if (!usage || typeof usage !== "object") return null;
  const record = usage as Record<string, unknown>;
  const input = num(record.input_tokens);
  const output = num(record.output_tokens);
  if (input == null && output == null) return null;
  let total = (input ?? 0) + (output ?? 0);
  if (assumptions.claudeCodeCountCacheTokens) {
    total += num(record.cache_read_input_tokens) ?? 0;
    total += num(record.cache_creation_input_tokens) ?? 0;
  }
  return total;
}

function num(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function stringOf(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}
