import { assumptions } from "../assumptions";
import type { ParsedExport, ParseIssue, Role, TabEvent } from "../types";
import { capPrompt, modelTier, toIso } from "../text";

/**
 * Claude Code session logs (~/.claude/projects/*.jsonl).
 * Each line is one JSON object. We keep user and assistant messages,
 * group them by sessionId, and read model plus usage tokens when present.
 * Cache-read tokens are not added (see assumptions). Cost is usually absent
 * and is never invented. Local paths on the line are ignored.
 *
 * Lines that are not the person or the model are left out:
 * - Claude Code writes one line per content block of a reply, each repeating
 *   the same usage. Lines that share message.id and requestId are one reply,
 *   so only the first is kept and tokens are not counted twice.
 * - "<synthetic>" replies are placeholders Claude Code writes itself (for
 *   example after an interruption). They carry no real model or usage.
 * - Tool results, meta lines and slash-command wrappers arrive with role
 *   "user" but were not typed by the person. They are kept as tool or other.
 * - In side chains (subagents), the "user" lines are written by the main
 *   agent, so they are dropped. The subagent's replies and tokens are kept.
 */
export function parseClaudeCode(file: string, text: string): ParsedExport {
  const events: TabEvent[] = [];
  const issues: ParseIssue[] = [];
  const lines = text.split(/\r?\n/);
  let bad = 0;
  let kept = 0;
  const prompted = new Set<string>();
  const replies = new Set<string>();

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
    if (role === "user" && record.isSidechain === true) continue;
    if (role === "assistant") {
      if (stringOf(msg.model) === "<synthetic>") continue;
      const messageId = stringOf(msg.id);
      const requestId = stringOf(record.requestId);
      if (messageId && requestId) {
        const key = `${messageId}:${requestId}`;
        if (replies.has(key)) continue;
        replies.add(key);
      }
    }
    const timestamp = toIso(record.timestamp) || toIso(record.created_at) || toIso(msg.created_at);
    if (!timestamp) {
      bad += 1;
      continue;
    }
    const session =
      stringOf(record.sessionId) || stringOf(record.session_id) || `claude-code-${file}`;
    const model = stringOf(msg.model) || stringOf(record.model);
    const textBody = textOf(msg.content);
    const typed = role === "assistant" ? "assistant" : typedRole(record, msg.content, textBody);
    const promptFields =
      typed === "user" && !prompted.has(session)
        ? capPrompt(textBody)
        : { prompt: "", promptChars: 0 };
    if (typed === "user" && textBody.trim()) prompted.add(session);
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
      role: typed,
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

/** A "user" line is the person only when it is not a tool result, meta line or command wrapper. */
function typedRole(record: Record<string, unknown>, content: unknown, text: string): Role {
  if (Array.isArray(content) && content.some(isToolResult)) return "tool";
  if (record.isMeta === true) return "other";
  if (/^\s*<(command-|local-command|bash-|system-reminder)/.test(text) || /^Caveat:/.test(text)) {
    return "other";
  }
  return "user";
}

function isToolResult(part: unknown): boolean {
  return (
    !!part && typeof part === "object" && (part as Record<string, unknown>).type === "tool_result"
  );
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
