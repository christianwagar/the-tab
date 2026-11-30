import type { Assumptions } from "../assumptions";
import type {
  Category,
  MarkId,
  ModelTier,
  Outcome,
  SourceId,
  TabEvent,
  TaskComplexity,
} from "../types";
import {
  classifyText,
  complexityFor,
  displayModel,
  higherTier,
  jaccard,
  markFor,
  sourceMark,
  tokensOf,
  writingTopicFor,
  type WritingTopic,
} from "../text";

export interface Conversation {
  id: string;
  source: SourceId;
  title: string;
  prompt: string;
  promptChars: number;
  startedAt: string;
  category: Category;
  email: boolean;
  /** Only set for writing chats. */
  writingTopic: WritingTopic | null;
  complexity: TaskComplexity;
  outcome: Outcome;
  reask: boolean;
  model: string | null;
  modelTier: ModelTier;
  mark: MarkId;
  userTurns: number;
  assistantTurns: number;
}

export function analyzeEvents(
  events: TabEvent[],
  config: Assumptions,
): { events: TabEvent[]; conversations: Conversation[] } {
  const groups = new Map<string, TabEvent[]>();
  const loose: TabEvent[] = [];
  for (const event of events) {
    if (!event.conversationId) {
      loose.push(event);
      continue;
    }
    const key = `${event.source}:${event.conversationId}`;
    const list = groups.get(key) ?? [];
    list.push(event);
    groups.set(key, list);
  }

  const conversations: Conversation[] = [];
  const enriched: TabEvent[] = [];

  for (const [key, list] of groups) {
    const sorted = [...list].sort((a, b) => a.timestamp.localeCompare(b.timestamp));
    const first = sorted[0];
    if (!first) continue;
    const firstUser = sorted.find((event) => event.role === "user");
    const title = sorted.find((event) => event.title)?.title ?? "";
    const prompt = firstUser?.prompt ?? "";
    const promptChars = firstUser?.promptChars ?? 0;
    const classified = classifyText(title, prompt, config);
    const category = defaultCategory(classified.category, first.source);
    const complexity = complexityFor(promptChars, category, config);
    const userTurns = sorted.filter((event) => event.role === "user").length;
    const assistantTurns = sorted.filter((event) => event.role === "assistant").length;
    const outcome = outcomeFor(userTurns, assistantTurns, config);
    const picked = pickModel(sorted);
    conversations.push({
      id: key,
      source: first.source,
      title,
      prompt,
      promptChars,
      startedAt: first.timestamp,
      category,
      email: classified.email,
      writingTopic: category === "writing" ? writingTopicFor(title, prompt, config) : null,
      complexity,
      outcome,
      reask: false,
      model: picked.model,
      modelTier: picked.tier,
      mark: picked.mark,
      userTurns,
      assistantTurns,
    });
    for (const event of sorted) {
      enriched.push({ ...event, title, category, taskComplexity: complexity, outcome });
    }
  }

  for (const event of loose) {
    const classified =
      event.promptChars > 0
        ? classifyText(event.title, event.prompt, config)
        : { category: "other" as Category, email: false };
    const category = defaultCategory(classified.category, event.source);
    enriched.push({
      ...event,
      category,
      taskComplexity: complexityFor(event.promptChars, category, config),
      outcome: "unknown",
    });
  }

  conversations.sort((a, b) => a.startedAt.localeCompare(b.startedAt));
  markReasks(conversations, config);
  return { events: enriched, conversations };
}

function defaultCategory(category: Category, source: SourceId): Category {
  if (category === "other" && (source === "cursor" || source === "claude-code")) return "coding";
  return category;
}

function outcomeFor(userTurns: number, assistantTurns: number, config: Assumptions): Outcome {
  if (userTurns <= 0) return "unknown";
  if (config.abandonedIfNoAssistant && assistantTurns <= 0) return "abandoned";
  if (userTurns <= config.abandonedMaxUserTurns) return "abandoned";
  return "finished";
}

function pickModel(events: TabEvent[]): { model: string | null; tier: ModelTier; mark: MarkId } {
  const counts = new Map<string, { count: number; tier: ModelTier; mark: MarkId }>();
  for (const event of events) {
    if (!event.model) continue;
    const name = displayModel(event.model);
    const previous = counts.get(name);
    counts.set(name, {
      count: (previous?.count ?? 0) + 1,
      tier: higherTier(previous?.tier ?? "unknown", event.modelTier),
      mark: markFor(event.source, event.model),
    });
  }
  let bestName: string | null = null;
  let best: { count: number; tier: ModelTier; mark: MarkId } | null = null;
  for (const [name, info] of counts) {
    if (
      !best ||
      rank(info.tier) > rank(best.tier) ||
      (info.tier === best.tier && info.count > best.count)
    ) {
      best = info;
      bestName = name;
    }
  }
  if (!best || !bestName) {
    return { model: null, tier: "unknown", mark: sourceMark(events[0]?.source ?? "chatgpt") };
  }
  return { model: bestName, tier: best.tier, mark: best.mark };
}

function rank(tier: ModelTier): number {
  switch (tier) {
    case "premium":
      return 3;
    case "standard":
      return 2;
    case "fast":
      return 1;
    default:
      return 0;
  }
}

export function markReasks(conversations: Conversation[], config: Assumptions): void {
  const parent = conversations.map((_, index) => index);
  const find = (index: number): number =>
    parent[index] === index ? index : (parent[index] = find(parent[index] ?? index));
  const unite = (left: number, right: number) => {
    const a = find(left);
    const b = find(right);
    if (a !== b) parent[a] = b;
  };

  const tokenLists = conversations.map((conversation) =>
    tokensOf(`${conversation.title} ${conversation.prompt}`, config),
  );

  const exact = new Map<string, number[]>();
  conversations.forEach((conversation, index) => {
    const text = (conversation.title || conversation.prompt)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
    if (text.length < 12) return;
    const key = `${conversation.source}|${text}`;
    const list = exact.get(key) ?? [];
    list.push(index);
    exact.set(key, list);
  });
  for (const indexes of exact.values()) {
    for (let index = 1; index < indexes.length; index += 1) {
      const left = indexes[0];
      const right = indexes[index];
      if (left != null && right != null) unite(left, right);
    }
  }

  const buckets = new Map<string, number[]>();
  tokenLists.forEach((tokens, index) => {
    for (const token of tokens.slice(0, 8)) {
      const list = buckets.get(token) ?? [];
      list.push(index);
      buckets.set(token, list);
    }
  });
  const seen = new Set<string>();
  for (const ids of buckets.values()) {
    const unique = [...new Set(ids)];
    if (unique.length < 2 || unique.length > 40) continue;
    for (let a = 0; a < unique.length; a += 1) {
      for (let b = a + 1; b < unique.length; b += 1) {
        const left = unique[a];
        const right = unique[b];
        if (left == null || right == null) continue;
        const key = left < right ? `${left}|${right}` : `${right}|${left}`;
        if (seen.has(key)) continue;
        seen.add(key);
        if (conversations[left]?.source !== conversations[right]?.source) continue;
        if (jaccard(tokenLists[left] ?? [], tokenLists[right] ?? []) >= config.reaskJaccard)
          unite(left, right);
      }
    }
  }

  const groups = new Map<number, number[]>();
  conversations.forEach((_, index) => {
    const root = find(index);
    const list = groups.get(root) ?? [];
    list.push(index);
    groups.set(root, list);
  });
  for (const indexes of groups.values()) {
    if (indexes.length < 2) continue;
    const ordered = [...indexes].sort((a, b) =>
      (conversations[a]?.startedAt ?? "").localeCompare(conversations[b]?.startedAt ?? ""),
    );
    for (const index of ordered.slice(1)) {
      const conversation = conversations[index];
      if (conversation) conversation.reask = true;
    }
  }
}
