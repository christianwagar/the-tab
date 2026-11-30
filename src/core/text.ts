import { assumptions, type Assumptions } from "./assumptions";
import type { Category, MarkId, ModelTier, SourceId } from "./types";

const STOP = new Set([
  "this",
  "that",
  "with",
  "from",
  "your",
  "have",
  "about",
  "please",
  "would",
  "could",
  "should",
  "there",
  "their",
  "what",
  "when",
  "where",
  "which",
  "into",
  "just",
  "like",
  "some",
  "more",
  "than",
  "then",
  "them",
  "they",
  "been",
  "were",
  "will",
  "make",
  "help",
]);

export function toIso(value: unknown): string | null {
  if (typeof value === "number" && Number.isFinite(value) && value > 0) {
    const ms = value < 1e12 ? value * 1000 : value;
    const date = new Date(ms);
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return null;
    if (/^\d+(\.\d+)?$/.test(trimmed)) return toIso(Number(trimmed));
    const date = new Date(trimmed);
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
  }
  return null;
}

export function decodeText(bytes: Uint8Array): string {
  const start =
    bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf ? 3 : 0;
  return new TextDecoder("utf-8", { fatal: false }).decode(start ? bytes.subarray(start) : bytes);
}

export function capPrompt(text: string): { prompt: string; promptChars: number } {
  const clean = text.replace(/\s+/g, " ").trim();
  return { prompt: clean.slice(0, 500), promptChars: clean.length };
}

export function modelTier(model: string | null, config: Assumptions = assumptions): ModelTier {
  if (!model) return "unknown";
  const slug = model.toLowerCase();
  // Fast wins first so names like "o1-mini" stay fast.
  if (matchesAny(slug, config.modelTiers.fast)) return "fast";
  if (matchesAny(slug, config.modelTiers.premium)) return "premium";
  if (matchesAny(slug, config.modelTiers.standard)) return "standard";
  return "unknown";
}

function matchesAny(slug: string, parts: readonly string[]): boolean {
  return parts.some((part) => {
    const needle = part.toLowerCase();
    if (needle === "o1" || needle === "o3" || needle === "o4") {
      return new RegExp(`(?:^|[^a-z0-9])${needle}(?:[^a-z0-9]|$)`).test(slug);
    }
    return slug.includes(needle);
  });
}

export function applyMaxMode(
  tier: ModelTier,
  maxMode: boolean,
  config: Assumptions = assumptions,
): ModelTier {
  if (maxMode && config.maxModeCountsAsPremium && tier !== "premium") return "premium";
  return tier;
}

const DISPLAY_NAMES: { test: string; name: string }[] = [
  { test: "opus", name: "Claude Opus" },
  { test: "sonnet", name: "Claude Sonnet" },
  { test: "haiku", name: "Claude Haiku" },
  { test: "gpt-5", name: "GPT-5" },
  { test: "gpt-4o-mini", name: "GPT-4o mini" },
  { test: "gpt-4o", name: "GPT-4o" },
  { test: "gpt-4.1", name: "GPT-4.1" },
  { test: "o1", name: "o1" },
  { test: "o3", name: "o3" },
  { test: "o4", name: "o4" },
  { test: "grok", name: "Grok" },
  { test: "flash", name: "Gemini Flash" },
  { test: "gemini", name: "Gemini" },
  { test: "composer", name: "Cursor Composer" },
];

export function displayModel(model: string): string {
  const slug = model.toLowerCase();
  for (const entry of DISPLAY_NAMES) {
    if (slug.includes(entry.test)) return entry.name;
  }
  return model
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function markFor(source: SourceId, model: string | null): MarkId {
  const slug = (model ?? "").toLowerCase();
  if (slug.includes("grok")) return "xai";
  if (slug.includes("gemini") || slug.includes("flash")) return "gemini";
  if (slug.includes("gpt") || slug.includes("o1") || slug.includes("o3") || slug.includes("o4"))
    return "openai";
  if (
    slug.includes("claude") ||
    slug.includes("opus") ||
    slug.includes("sonnet") ||
    slug.includes("haiku")
  ) {
    return "claude";
  }
  if (source === "cursor") return "cursor";
  if (source === "chatgpt") return "openai";
  if (source === "claude" || source === "claude-code") return "claude";
  return "other";
}

export function classifyText(
  title: string,
  prompt: string,
  config: Assumptions = assumptions,
): { category: Category; email: boolean } {
  const text = `${title}\n${prompt}`.toLowerCase();
  const scores: Record<Category, number> = {
    writing: 0,
    coding: 0,
    research: 0,
    analysis: 0,
    advice: 0,
    learning: 0,
    other: 0,
  };
  for (const category of Object.keys(config.categories) as (keyof typeof config.categories)[]) {
    for (const term of config.categories[category]) {
      if (text.includes(term.toLowerCase())) scores[category] += 1;
    }
  }
  const email = config.emailTerms.some((term) => text.includes(term.toLowerCase()));
  if (email) scores.writing += 2;

  let best: Category = "other";
  let bestScore = 0;
  const order: Category[] = ["writing", "coding", "research", "analysis", "advice", "learning"];
  for (const category of order) {
    if (scores[category] > bestScore) {
      best = category;
      bestScore = scores[category];
    }
  }
  return { category: best, email };
}

export type WritingTopic = keyof Assumptions["writingTopics"];

/** Which writing topic a chat is about, from whole-word keyword hits. Null when none match. */
export function writingTopicFor(
  title: string,
  prompt: string,
  config: Assumptions = assumptions,
): WritingTopic | null {
  const text = `${title}\n${prompt}`.toLowerCase();
  let best: WritingTopic | null = null;
  let bestScore = 0;
  for (const topic of Object.keys(config.writingTopics) as WritingTopic[]) {
    let score = 0;
    for (const term of config.writingTopics[topic].terms) {
      const escaped = term.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      if (new RegExp(`(?:^|[^a-z0-9])${escaped}(?:[^a-z0-9]|$)`).test(text)) score += 1;
    }
    if (score > bestScore) {
      best = topic;
      bestScore = score;
    }
  }
  return best;
}

const TIER_RANK: Record<ModelTier, number> = { unknown: 0, fast: 1, standard: 2, premium: 3 };

export function higherTier(a: ModelTier, b: ModelTier): ModelTier {
  return TIER_RANK[a] >= TIER_RANK[b] ? a : b;
}

export function complexityFor(
  promptChars: number,
  category: Category,
  config: Assumptions = assumptions,
): "simple" | "hard" | "unknown" {
  if (promptChars <= 0) return "unknown";
  if (promptChars <= config.simplePromptMaxChars) return "simple";
  if (category === "writing" && promptChars <= config.writingSimpleMaxChars) return "simple";
  if (promptChars >= config.hardPromptMinChars) return "hard";
  return "unknown";
}

export function tokensOf(text: string, config: Assumptions = assumptions): string[] {
  return [
    ...new Set(
      text
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, " ")
        .split(/\s+/)
        .filter((word) => word.length >= config.reaskMinTokenLength && !STOP.has(word)),
    ),
  ];
}

export function jaccard(a: readonly string[], b: readonly string[]): number {
  if (a.length === 0 || b.length === 0) return 0;
  const right = new Set(b);
  let intersection = 0;
  for (const token of a) if (right.has(token)) intersection += 1;
  const union = new Set([...a, ...b]).size;
  return union === 0 ? 0 : intersection / union;
}

export function sourceName(source: SourceId): string {
  switch (source) {
    case "chatgpt":
      return "ChatGPT";
    case "claude":
      return "Claude";
    case "cursor":
      return "Cursor";
    case "claude-code":
      return "Claude Code";
  }
}

export function sourceMark(source: SourceId): MarkId {
  switch (source) {
    case "chatgpt":
      return "openai";
    case "claude":
      return "claude";
    case "cursor":
      return "cursor";
    case "claude-code":
      return "claude";
  }
}

export const TOOL_COLORS = ["#d9f0a3", "#7ad151", "#22a884", "#2a788e", "#414487", "#440154"];

export const CATEGORY_META: Record<
  Category,
  { label: string; color: string; persona: string; phrase: string }
> = {
  writing: {
    label: "Writing",
    color: "#d9f0a3",
    persona: "The Editor",
    phrase: "writing and editing",
  },
  coding: {
    label: "Coding",
    color: "#7ad151",
    persona: "The Builder",
    phrase: "writing and fixing code",
  },
  research: {
    label: "Research",
    color: "#22a884",
    persona: "The Researcher",
    phrase: "researching",
  },
  analysis: {
    label: "Analysis",
    color: "#2a788e",
    persona: "The Analyst",
    phrase: "analyzing data",
  },
  advice: {
    label: "Advice",
    color: "#414487",
    persona: "The Advisor",
    phrase: "asking for advice",
  },
  learning: { label: "Learning", color: "#440154", persona: "The Student", phrase: "learning" },
  other: { label: "Other", color: "#6e7681", persona: "The Generalist", phrase: "a mix of tasks" },
};
