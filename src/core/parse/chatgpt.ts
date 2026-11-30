import type { ParsedExport, ParseIssue, TabEvent } from "../types";
import { capPrompt, modelTier, toIso } from "../text";

/**
 * ChatGPT export: conversations.json, or the ZIP that contains it.
 * The message tree is a map. We start at current_node and walk parent
 * links so side branches the person left behind are not counted.
 * create_time may be unix seconds. metadata.model_slug is read when present.
 * The export does not include a token bill or a dollar cost.
 */
export function parseChatGpt(file: string, data: unknown): ParsedExport {
  const list = conversationList(data);
  if (!list) {
    return {
      events: [],
      issues: [
        {
          file,
          message:
            "This does not look like a ChatGPT export. Drop the whole ZIP that ChatGPT emailed you.",
        },
      ],
    };
  }
  if (list.length === 0) {
    return { events: [], issues: [{ file, message: "No conversations in this ChatGPT export." }] };
  }

  const events: TabEvent[] = [];
  const issues: ParseIssue[] = [];
  let skipped = 0;
  let fellBack = 0;

  list.forEach((entry, index) => {
    if (!entry || typeof entry !== "object") {
      skipped += 1;
      return;
    }
    const conv = entry as Record<string, unknown>;
    const id = stringOf(conv.id) || stringOf(conv.conversation_id) || `chatgpt-${index + 1}`;
    const title = stringOf(conv.title) || "Untitled chat";
    const convTime = toIso(conv.create_time) || toIso(conv.createTime) || toIso(conv.created_at);
    const walked = walkBranch(conv);
    if (walked.fallback) fellBack += 1;
    let capturedPrompt = false;

    for (const node of walked.nodes) {
      const message = nodeMessage(node);
      if (!message) continue;
      const role = roleOf(message);
      const text = textOf(message);
      const timestamp = toIso(message.create_time) || toIso(message.createTime) || convTime;
      if (!timestamp) {
        skipped += 1;
        continue;
      }
      const model = modelOf(message);
      const promptFields =
        !capturedPrompt && role === "user" ? capPrompt(text) : { prompt: "", promptChars: 0 };
      if (role === "user" && text.trim()) capturedPrompt = true;
      events.push({
        source: "chatgpt",
        timestamp,
        model,
        modelTier: modelTier(model),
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

  if (fellBack > 0) {
    issues.push({
      file,
      message: `${fellBack} conversation${fellBack === 1 ? "" : "s"} had no current_node, so every message in the tree was kept.`,
    });
  }
  if (events.length === 0) {
    issues.push({ file, message: "No timestamped messages in this ChatGPT export." });
  } else if (skipped > 0) {
    issues.push({
      file,
      message: `Skipped ${skipped} ChatGPT message${skipped === 1 ? "" : "s"} with no timestamp.`,
    });
  }
  return { events, issues };
}

function conversationList(data: unknown): unknown[] | null {
  if (Array.isArray(data)) return data;
  if (data && typeof data === "object") {
    const record = data as Record<string, unknown>;
    if (Array.isArray(record.conversations)) return record.conversations;
    if (record.mapping || record.current_node || record.currentNode) return [data];
  }
  return null;
}

function walkBranch(conv: Record<string, unknown>): {
  nodes: Record<string, unknown>[];
  fallback: boolean;
} {
  const mapping = mappingOf(conv);
  if (!mapping) return { nodes: [], fallback: false };
  const current = stringOf(conv.current_node) || stringOf(conv.currentNode);
  if (current && mapping[current]) {
    const chain: Record<string, unknown>[] = [];
    const seen = new Set<string>();
    let id: string | null = current;
    while (id && mapping[id] && !seen.has(id)) {
      seen.add(id);
      chain.push(mapping[id]);
      const node = mapping[id];
      const parent: unknown = node?.parent ?? node?.parent_id;
      id = typeof parent === "string" ? parent : null;
    }
    return { nodes: chain.reverse(), fallback: false };
  }
  return { nodes: Object.values(mapping), fallback: true };
}

function mappingOf(conv: Record<string, unknown>): Record<string, Record<string, unknown>> | null {
  const raw = conv.mapping ?? conv.Mapping;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const mapping: Record<string, Record<string, unknown>> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (value && typeof value === "object") mapping[key] = value as Record<string, unknown>;
  }
  return mapping;
}

function nodeMessage(node: Record<string, unknown>): Record<string, unknown> | null {
  const message = node.message;
  if (!message || typeof message !== "object") return null;
  return message as Record<string, unknown>;
}

function roleOf(message: Record<string, unknown>): TabEvent["role"] {
  const author = message.author;
  const role =
    author && typeof author === "object"
      ? stringOf((author as Record<string, unknown>).role)
      : stringOf(message.role);
  if (role === "user" || role === "assistant" || role === "system" || role === "tool") return role;
  return "other";
}

function textOf(message: Record<string, unknown>): string {
  const content = message.content;
  if (!content || typeof content !== "object") return "";
  if (Array.isArray(content)) return partsToText(content);
  const record = content as Record<string, unknown>;
  if (typeof record.text === "string") return record.text;
  if (Array.isArray(record.parts)) return partsToText(record.parts);
  return "";
}

function partsToText(parts: unknown[]): string {
  return parts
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

function modelOf(message: Record<string, unknown>): string | null {
  const metadata = message.metadata;
  if (!metadata || typeof metadata !== "object") return null;
  const record = metadata as Record<string, unknown>;
  return (
    stringOf(record.model_slug) || stringOf(record.modelSlug) || stringOf(record.model) || null
  );
}

function stringOf(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}
