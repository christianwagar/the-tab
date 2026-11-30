import type { ParsedExport, ParseIssue, Role, TabEvent } from "../types";
import { capPrompt, toIso } from "../text";

/**
 * Claude.ai export: conversations.json, or the ZIP that contains it.
 * Each conversation has uuid, name, created_at, and chat_messages.
 * A message has sender ("human" or "assistant") and a timestamp.
 * There is no model field. Model, tokens, and cost stay empty on purpose.
 */
export function parseClaude(file: string, data: unknown): ParsedExport {
  const list = conversationList(data);
  if (!list) {
    return {
      events: [],
      issues: [{ file, message: "This does not look like a Claude conversations export." }],
    };
  }
  if (list.length === 0) {
    return { events: [], issues: [{ file, message: "No conversations in this Claude export." }] };
  }

  const events: TabEvent[] = [];
  const issues: ParseIssue[] = [];
  let skipped = 0;

  list.forEach((entry, index) => {
    if (!entry || typeof entry !== "object") {
      skipped += 1;
      return;
    }
    const conv = entry as Record<string, unknown>;
    const id = stringOf(conv.uuid) || stringOf(conv.id) || `claude-${index + 1}`;
    const title = stringOf(conv.name) || stringOf(conv.title) || "Untitled chat";
    const convTime = toIso(conv.created_at) || toIso(conv.createdAt) || toIso(conv.create_time);
    const messages = messagesOf(conv);
    let capturedPrompt = false;

    for (const message of messages) {
      if (!message || typeof message !== "object") continue;
      const record = message as Record<string, unknown>;
      const role = roleOf(record);
      const text = textOf(record);
      const timestamp =
        toIso(record.created_at) ||
        toIso(record.createdAt) ||
        toIso(record.timestamp) ||
        toIso(record.create_time) ||
        convTime;
      if (!timestamp) {
        skipped += 1;
        continue;
      }
      const promptFields =
        !capturedPrompt && role === "user" ? capPrompt(text) : { prompt: "", promptChars: 0 };
      if (role === "user" && text.trim()) capturedPrompt = true;
      events.push({
        source: "claude",
        timestamp,
        model: null,
        modelTier: "unknown",
        tokens: null,
        costUsd: null,
        costBasis: "unknown",
        conversationId: id,
        category: "other",
        taskComplexity: "unknown",
        outcome: "unknown",
        title,
        prompt: promptFields.prompt,
        promptChars: promptFields.promptChars,
        role,
      });
    }
  });

  if (events.length === 0) {
    issues.push({ file, message: "No timestamped messages in this Claude export." });
  } else if (skipped > 0) {
    issues.push({
      file,
      message: `Skipped ${skipped} Claude message${skipped === 1 ? "" : "s"} with no timestamp.`,
    });
  }
  return { events, issues };
}

export function looksLikeClaude(data: unknown): boolean {
  const list = conversationList(data);
  if (!list || list.length === 0) return false;
  return list.some((entry) => {
    if (!entry || typeof entry !== "object") return false;
    const record = entry as Record<string, unknown>;
    return Boolean(record.chat_messages || record.chatMessages || record.messages);
  });
}

function conversationList(data: unknown): unknown[] | null {
  if (Array.isArray(data)) return data;
  if (data && typeof data === "object") {
    const record = data as Record<string, unknown>;
    if (Array.isArray(record.conversations)) return record.conversations;
    if (record.chat_messages || record.chatMessages) return [data];
  }
  return null;
}

function messagesOf(conv: Record<string, unknown>): unknown[] {
  if (Array.isArray(conv.chat_messages)) return conv.chat_messages;
  if (Array.isArray(conv.chatMessages)) return conv.chatMessages;
  if (Array.isArray(conv.messages)) return conv.messages;
  return [];
}

function roleOf(message: Record<string, unknown>): Role {
  const sender = (stringOf(message.sender) || stringOf(message.role) || "").toLowerCase();
  if (sender === "human" || sender === "user") return "user";
  if (sender === "assistant") return "assistant";
  if (sender === "system") return "system";
  return "other";
}

function textOf(message: Record<string, unknown>): string {
  if (typeof message.text === "string") return message.text;
  const content = message.content;
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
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
  return "";
}

function stringOf(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}
