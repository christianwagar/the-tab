/**
 * Normalized event. Field names are camelCase to match the rest of this
 * site. They map to the Tab model as follows:
 * modelTier → model_tier, costUsd → cost_usd, costBasis → cost_basis,
 * conversationId → conversation_id, taskComplexity → task_complexity.
 *
 * costUsd is null unless the source file stated a number.
 * costBasis "included" means the file marked the row as included (often "-").
 * Those rows are never repriced.
 */

export type SourceId = "chatgpt" | "claude" | "cursor" | "claude-code";

export type ModelTier = "premium" | "standard" | "fast" | "unknown";

export type Category =
  "writing" | "coding" | "research" | "analysis" | "advice" | "learning" | "other";

export type TaskComplexity = "simple" | "hard" | "unknown";

export type CostBasis = "metered" | "included" | "unknown";

export type Outcome = "finished" | "abandoned" | "unknown";

export type Role = "user" | "assistant" | "system" | "tool" | "other";

export type MarkId = "claude" | "openai" | "gemini" | "cursor" | "xai" | "other";

export interface TabEvent {
  source: SourceId;
  timestamp: string;
  model: string | null;
  modelTier: ModelTier;
  tokens: number | null;
  costUsd: number | null;
  costBasis: CostBasis;
  conversationId: string | null;
  category: Category;
  taskComplexity: TaskComplexity;
  outcome: Outcome;
  title: string;
  /** First user message, trimmed. Empty on later messages. Capped for storage. */
  prompt: string;
  /** Full length of the first user message, before the storage cap. */
  promptChars: number;
  role: Role;
}

export interface ParseIssue {
  file: string;
  message: string;
}

export interface ParsedExport {
  events: TabEvent[];
  issues: ParseIssue[];
}

/** Monthly plan price, in USD, typed by the person. Not read from any file. */
export interface PlanPrices {
  chatgpt?: number;
  claude?: number;
  cursor?: number;
  "claude-code"?: number;
}

export interface ToolHours {
  id: string;
  name: string;
  hours: number;
  color: string;
  mark: MarkId;
}

export interface ModelHours {
  name: string;
  hours: number;
  tokens: number | null;
  tier: ModelTier;
  mark: MarkId;
}

export interface DayCount {
  date: string;
  count: number;
  inYear: boolean;
}

export type CardId =
  | "year"
  | "montage"
  | "memoriam"
  | "welcome"
  | "hours"
  | "activity"
  | "skyline"
  | "trend"
  | "persona"
  | "models"
  | "value"
  | "right"
  | "next"
  | "share";

export interface DeepSheet {
  q: string;
  title: string;
  rows: [string, string][];
  note: string;
  fn: string;
}

/** "That's like watching The Odyssey 74 times." */
export interface Comparison {
  id: string;
  label: string;
  times: number;
  sentence: string;
  /** The exact math for Dig deeper, e.g. "212 h ÷ 2 h 52 m = 74". */
  math: string;
  /** Where the length came from. */
  source: string;
}

export interface TabReport {
  example: boolean;
  /** What they guessed before playing. Stays in the browser unless they choose to share it. */
  guess?: { hours: number | null; chats: number | null } | null;
  year: number;
  hours: number;
  hoursNote: string;
  tools: ToolHours[];
  comparisons: Comparison[];
  walk: {
    miles: number;
    totalMiles: number;
    journeyId: string;
    journey: string;
    from: string;
    to: string;
    straight: boolean;
    place: string;
    fraction: number;
    beyond: boolean;
    sentence: string;
    pin: string;
    also: string | null;
    source: string | null;
    youLabel: string;
    milesLabel: string;
  };
  chats: number;
  chatNoun: string;
  busiest: { count: number; unit: string; detail: string };
  longestStreak: { days: number; detail: string };
  currentStreak: { days: number; detail: string };
  activeDays: number;
  daysInYear: number;
  quiet: string | null;
  daily: DayCount[];
  avgMinutesPerDay: number;
  monthlyHours: number[];
  /** Index of the first month in the "trending" run, or null. */
  trendFrom: number | null;
  trendLabel: string;
  trendDetail: {
    earlyLabel: string;
    earlyHours: number;
    lateLabel: string;
    lateHours: number;
    monthlyAvg: number;
    peakLabel: string;
    peakHours: number;
    lineNote: string;
  };
  personality: { name: string; lede: string };
  categories: { label: string; pct: number; count: number; color: string }[];
  /** What the writing chats were about, biggest first. Estimated, never quotes a chat. */
  writingTopics: { label: string; phrase: string; hours: number; chats: number }[];
  models: ModelHours[];
  modelNote: string;
  funnel: {
    started: number;
    finished: number;
    finishedPct: number;
    abandonedPct: number;
    useful: number;
    reaskPct: number;
    reaskCount: number;
    /** False when this export has no conversations to score. */
    available: boolean;
  };
  /** Formatted "$1.30", or null when we refuse to invent a cost. */
  costPerUseful: string | null;
  totalSpend: number | null;
  totalSpendLabel: string | null;
  costNote: string;
  right: {
    available: boolean;
    pct: number;
    lede: string;
    premiumLabel: string;
    simpleLabel: string;
    hardLabel: string;
    quote: string;
    /** Formatted range, only when real premium dollars exist. */
    savings: string | null;
    savingsNote: string;
    nowLabel: string | null;
    rightSizedLabel: string | null;
  };
  suggestions: { mark: MarkId; title: string; body: string }[];
  share: {
    hours: string;
    personality: string;
    perOutcome: string;
    topModel: string;
    tools: { name: string; hours: string; mark: MarkId }[];
    foot: string;
  };
  /** Token footnote for Dig deeper. Null when no file reported tokens. */
  tokensFootnote: string | null;
  deep: Record<CardId, DeepSheet>;
  limits: string[];
  /** Events outside the report year, so the UI can say they were left out. */
  droppedEvents: number;
}
