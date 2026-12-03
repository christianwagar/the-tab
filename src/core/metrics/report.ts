import { assumptions, type Assumptions } from "../assumptions";
import {
  countOf,
  dayKey,
  daysInYear,
  durationParts,
  formatDuration,
  formatTokens,
  formatUsd,
  localDayKeyFromDate,
  monthKey,
  monthLong,
  monthShort,
  percentShares,
  prettyDate,
  shortDuration,
} from "../format";
import type {
  CardId,
  DeepSheet,
  ModelHours,
  PlanPrices,
  SourceId,
  TabEvent,
  TabReport,
  ToolHours,
} from "../types";
import {
  CATEGORY_META,
  displayModel,
  higherTier,
  markFor,
  modelTier,
  sourceMark,
  sourceName,
  TOOL_COLORS,
} from "../text";
import {
  currentStreak,
  dominantYear,
  longestStreak,
  quietStretch,
  trendCallout,
  walkFromHours,
  yearDays,
} from "./activity";
import type { WritingTopic } from "../text";
import { flight } from "../data/journeys";
import { pickComparisons } from "./comparisons";
import { analyzeEvents, type Conversation } from "./conversations";
import { buildSessions, type Session } from "./sessions";
import { eventSourceRows, MARKER_NOTE, yearEvents } from "../data/events";
import { storyDeep, type StoryCardId } from "../story";

export interface BuildOptions {
  plans?: PlanPrices;
  config?: Assumptions;
  now?: Date;
  example?: boolean;
  /** Their guess from before they played, shown next to the real numbers. */
  guess?: { hours: number | null; chats: number | null } | null;
}

const SOURCE_ORDER: SourceId[] = ["claude", "cursor", "chatgpt", "claude-code"];

export function buildReport(raw: TabEvent[], options: BuildOptions = {}): TabReport {
  const config = options.config ?? assumptions;
  const now = options.now ?? new Date();
  const plans = options.plans ?? {};
  const year = dominantYear(
    raw.map((event) => event.timestamp),
    now,
  );
  const inYear = raw.filter((event) => {
    const date = new Date(event.timestamp);
    return !Number.isNaN(date.getTime()) && date.getFullYear() === year;
  });
  const droppedEvents = raw.length - inYear.length;
  const { conversations } = analyzeEvents(inYear, config);
  const sessions = buildSessions(inYear, config);
  const tools = toolHours(sessions);
  const hours = tools.reduce((sum, tool) => sum + tool.hours, 0);
  const useChats = conversations.length > 0;
  const counts = new Map<string, number>();
  if (useChats) {
    for (const conversation of conversations) {
      const key = dayKey(conversation.startedAt);
      if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  } else {
    for (const session of sessions) {
      const key = dayKey(session.start);
      if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }
  const daily = yearDays(year, counts);
  const chatNoun = useChats ? "chats" : "sessions";
  const chats = useChats ? conversations.length : sessions.length;
  const activeDays = daily.filter((day) => day.count > 0).length;
  const busiestDay = daily.reduce(
    (best, day) => (day.count > best.count ? day : best),
    daily[0] ?? { date: "", count: 0, inYear: true },
  );
  const longest = longestStreak(daily);
  const today = localDayKeyFromDate(now);
  const current = currentStreak(daily, {
    today,
    graceDays: config.currentStreakGraceDays,
    yearIsCurrent: year === now.getFullYear(),
  });
  const quiet = quietStretch(daily);
  const monthlyHours = monthlyFromSessions(sessions);
  const trend = trendCallout(monthlyHours, config);
  const categories = categoryMix(conversations);
  const personality = personalityFrom(conversations, categories, config);
  const writingTopics = writingTopicHours(conversations, sessions, config);
  const models = modelHours(sessions, inYear);
  const scored = conversations.filter(
    (conversation) => conversation.outcome === "finished" || conversation.outcome === "abandoned",
  );
  const started = scored.length;
  const finished = scored.filter((conversation) => conversation.outcome === "finished").length;
  const reaskCount = scored.filter((conversation) => conversation.reask).length;
  const useful = scored.filter(
    (conversation) => conversation.outcome === "finished" && !conversation.reask,
  ).length;
  const finishedPct = started ? Math.round((finished / started) * 100) : 0;
  const abandonedPct = started ? Math.round(((started - finished) / started) * 100) : 0;
  const reaskPct = started ? Math.round((reaskCount / started) * 100) : 0;
  const cost = costSummary(inYear, plans);
  const perUseful = cost.total != null && useful > 0 ? cost.total / useful : null;
  const right = rightSize(conversations, inYear, config);
  const suggestions = buildSuggestions(conversations, right, cost.total, config);
  const tokens = tokenFootnote(inYear);
  const sources = new Set(inYear.map((event) => event.source));
  const limits = buildLimits(sources, droppedEvents, year, useChats);
  const walk = walkFromHours(hours, config);
  const comparisons = pickComparisons(hours, year, config);
  const hoursNote = `Hours are modeled from timestamps, not a timer. Messages within ${config.sessionGapMinutes} minutes are one session. Each session counts at least ${config.sessionFloorMinutes} minutes and at most ${config.sessionCapMinutes}.`;
  const avgMinutesPerDay = daysInYear(year) > 0 ? Math.round((hours * 60) / daysInYear(year)) : 0;
  const peakIndex = monthlyHours.reduce(
    (best, value, index) => (value > (monthlyHours[best] ?? -1) ? index : best),
    0,
  );
  const split = trend.from ?? 6;
  const earlyHours = roundHours(
    monthlyHours.slice(0, split).reduce((sum, value) => sum + value, 0),
  );
  const lateHours = roundHours(monthlyHours.slice(split).reduce((sum, value) => sum + value, 0));

  const modelNote = modelNoteFor(sources, models);
  const topModel = models[0]?.name ?? "No model named";
  const sharePerOutcome =
    perUseful != null ? formatUsd(perUseful) : cost.total != null ? "n/a" : "Add price";

  const base: Omit<TabReport, "deep"> = {
    example: options.example ?? false,
    guess: options.guess ?? null,
    year,
    hours: roundHours(hours),
    hoursNote,
    tools,
    comparisons,
    walk,
    chats,
    chatNoun,
    busiest: {
      count: busiestDay?.count ?? 0,
      unit: chatNoun,
      detail:
        busiestDay && busiestDay.count > 0
          ? `${prettyDate(busiestDay.date)} · ${countOf(busiestDay.count, chatNoun)}`
          : "No active day",
    },
    longestStreak: {
      days: longest.days,
      detail:
        longest.days > 0
          ? `${prettyDate(longest.start)} to ${prettyDate(longest.end)}`
          : "No streak",
    },
    currentStreak: {
      days: current.days,
      detail:
        current.days > 0
          ? year === now.getFullYear()
            ? `${prettyDate(current.start)} to ${prettyDate(current.end)}`
            : `${prettyDate(current.start)} to ${prettyDate(current.end)} (through the last active day)`
          : "No current streak",
    },
    activeDays,
    daysInYear: daysInYear(year),
    quiet:
      quiet && quiet.days >= 3
        ? `${prettyDate(quiet.start)} to ${prettyDate(quiet.end)}, no ${chatNoun}`
        : null,
    daily,
    avgMinutesPerDay,
    monthlyHours,
    trendFrom: trend.from,
    trendLabel: trend.label,
    trendDetail: {
      earlyLabel: split === 0 ? monthLong(0) : `${monthShort(0)} to ${monthShort(split - 1)}`,
      earlyHours,
      lateLabel: `${monthShort(split)} to ${monthShort(11)}`,
      lateHours,
      monthlyAvg: roundHours(hours / 12),
      peakLabel: monthLong(peakIndex),
      peakHours: roundHours(monthlyHours[peakIndex] ?? 0),
      lineNote:
        trend.from != null
          ? `Solid line: average from ${monthLong(trend.from)} through December. Dashed line: full-year monthly average.`
          : "Dashed line: full-year monthly average.",
    },
    personality,
    writingTopics,
    categories,
    models,
    modelNote,
    funnel: {
      started,
      finished,
      finishedPct,
      abandonedPct,
      useful,
      reaskPct,
      reaskCount,
      available: started > 0,
    },
    costPerUseful: perUseful != null ? formatUsd(perUseful) : null,
    totalSpend: cost.total,
    totalSpendLabel: cost.total != null ? formatUsd(cost.total) : null,
    costNote: cost.note,
    right,
    suggestions,
    share: {
      hours: durationParts(hours).value,
      personality: personality.name,
      perOutcome: sharePerOutcome,
      topModel,
      tools: tools.slice(0, 4).map((tool) => ({
        name: tool.name,
        hours: shortDuration(tool.hours),
        mark: tool.mark,
      })),
      foot: "On this device · The Tab",
    },
    tokensFootnote: tokens,
    limits,
    droppedEvents,
  };

  return { ...base, deep: { ...deepSheets(base, config), ...storyDeep(base) } };
}

function toolHours(sessions: Session[]): ToolHours[] {
  const minutes = new Map<SourceId, number>();
  for (const session of sessions)
    minutes.set(session.source, (minutes.get(session.source) ?? 0) + session.minutes);
  return SOURCE_ORDER.filter((source) => (minutes.get(source) ?? 0) > 0)
    .map((source) => ({
      id: source,
      name: sourceName(source),
      hours: (minutes.get(source) ?? 0) / 60,
      color: "#d9f0a3",
      mark: sourceMark(source),
    }))
    .sort((a, b) => b.hours - a.hours)
    .map((tool, index) => ({ ...tool, color: TOOL_COLORS[index] ?? "#2a788e" }));
}

function monthlyFromSessions(sessions: Session[]): number[] {
  const monthly = Array.from({ length: 12 }, () => 0);
  for (const session of sessions) {
    const date = new Date(session.start);
    if (Number.isNaN(date.getTime())) continue;
    const month = date.getMonth();
    monthly[month] = (monthly[month] ?? 0) + session.minutes / 60;
  }
  return monthly;
}

function categoryMix(conversations: Conversation[]): TabReport["categories"] {
  const order = [
    "writing",
    "coding",
    "research",
    "analysis",
    "advice",
    "learning",
    "other",
  ] as const;
  const counts = order.map(
    (category) => conversations.filter((conversation) => conversation.category === category).length,
  );
  const shown = order
    .map((category, index) => ({ category, count: counts[index] ?? 0 }))
    .filter((entry) => entry.count > 0);
  const percents = percentShares(shown.map((entry) => entry.count));
  return shown
    .map((entry, index) => ({
      label: CATEGORY_META[entry.category].label,
      pct: percents[index] ?? 0,
      count: entry.count,
      color: CATEGORY_META[entry.category].color,
    }))
    .sort((a, b) => b.count - a.count);
}

function personalityFrom(
  conversations: Conversation[],
  categories: TabReport["categories"],
  config: Assumptions,
): TabReport["personality"] {
  if (conversations.length === 0 || categories.length === 0) {
    return {
      name: "No personality yet",
      lede: "Categories need chat titles or the first thing you typed. A usage CSV does not include that.",
    };
  }
  const top = categories[0];
  if (!top) return { name: "The Generalist", lede: "Your chats did not cluster." };
  const key = (Object.keys(CATEGORY_META) as (keyof typeof CATEGORY_META)[]).find(
    (category) => CATEGORY_META[category].label === top.label,
  );
  const meta = key ? CATEGORY_META[key] : CATEGORY_META.other;
  const writing = conversations.filter((conversation) => conversation.category === "writing");
  const emailShare =
    writing.length > 0
      ? writing.filter((conversation) => conversation.email).length / writing.length
      : 0;
  const phrase =
    key === "writing" && emailShare >= config.emailLedeShare ? "rewriting emails" : meta.phrase;
  return { name: meta.persona, lede: `${top.pct}% of your chats were ${phrase}.` };
}

/**
 * Hours per writing topic. Each session's minutes are split across the chats in
 * it by message count, so the topics add up inside the headline hours.
 * Topics with too few chats or hours are left out rather than guessed at.
 */
function writingTopicHours(
  conversations: Conversation[],
  sessions: Session[],
  config: Assumptions,
): TabReport["writingTopics"] {
  const topicOf = new Map<string, WritingTopic>();
  const chats = new Map<WritingTopic, number>();
  for (const conversation of conversations) {
    if (!conversation.writingTopic) continue;
    topicOf.set(conversation.id, conversation.writingTopic);
    chats.set(conversation.writingTopic, (chats.get(conversation.writingTopic) ?? 0) + 1);
  }
  if (topicOf.size === 0) return [];
  const minutes = new Map<WritingTopic, number>();
  for (const session of sessions) {
    if (session.events.length === 0) continue;
    const share = session.minutes / session.events.length;
    for (const event of session.events) {
      if (!event.conversationId) continue;
      const topic = topicOf.get(`${event.source}:${event.conversationId}`);
      if (topic) minutes.set(topic, (minutes.get(topic) ?? 0) + share);
    }
  }
  return [...chats.entries()]
    .map(([topic, count]) => ({
      label: config.writingTopics[topic].label,
      phrase: config.writingTopics[topic].phrase,
      hours: (minutes.get(topic) ?? 0) / 60,
      chats: count,
    }))
    .filter(
      (topic) =>
        topic.chats >= config.writingTopicMinChats && topic.hours >= config.writingTopicMinHours,
    )
    .sort((a, b) => b.hours - a.hours)
    .slice(0, config.writingTopicShow);
}

function modelHours(sessions: Session[], events: TabEvent[]): ModelHours[] {
  const buckets = new Map<string, ModelHours>();
  for (const session of sessions) {
    const named = session.events.filter((event) => event.model);
    if (named.length === 0) continue;
    const counts = new Map<string, number>();
    for (const event of named) {
      const name = displayModel(event.model ?? "");
      counts.set(name, (counts.get(name) ?? 0) + 1);
    }
    for (const [name, count] of counts) {
      const sample = named.find((event) => displayModel(event.model ?? "") === name);
      const current = buckets.get(name) ?? {
        name,
        hours: 0,
        tokens: null,
        tier: sample?.modelTier ?? "unknown",
        mark: markFor(sample?.source ?? "chatgpt", sample?.model ?? null),
      };
      current.hours += (session.minutes * (count / named.length)) / 60;
      if (sample) current.tier = higherTier(current.tier, sample.modelTier);
      buckets.set(name, current);
    }
  }
  for (const event of events) {
    if (!event.model || event.tokens == null) continue;
    const name = displayModel(event.model);
    const current = buckets.get(name) ?? {
      name,
      hours: 0,
      tokens: 0,
      tier: event.modelTier,
      mark: markFor(event.source, event.model),
    };
    current.tokens = (current.tokens ?? 0) + event.tokens;
    buckets.set(name, current);
  }
  return [...buckets.values()]
    .sort((a, b) => b.hours - a.hours || (b.tokens ?? 0) - (a.tokens ?? 0))
    .slice(0, 4);
}

function costSummary(
  events: TabEvent[],
  plans: PlanPrices,
): { total: number | null; note: string } {
  let metered = 0;
  let meteredAny = false;
  for (const event of events) {
    if (event.costBasis === "metered" && event.costUsd != null) {
      metered += event.costUsd;
      meteredAny = true;
    }
  }

  let subscription = 0;
  let subscriptionAny = false;
  const entries: [SourceId, number | undefined][] = [
    ["chatgpt", plans.chatgpt],
    ["claude", plans.claude],
    ["cursor", plans.cursor],
    ["claude-code", plans["claude-code"]],
  ];
  for (const [source, monthly] of entries) {
    if (monthly == null || !(monthly > 0)) continue;
    const months = new Set(
      events
        .filter((event) => event.source === source)
        .map((event) => monthKey(event.timestamp))
        .filter(Boolean),
    );
    if (months.size === 0) continue;
    subscription += monthly * months.size;
    subscriptionAny = true;
  }

  if (!meteredAny && !subscriptionAny) {
    return {
      total: null,
      note: "No dollar amounts in these files. Add a monthly plan price if you want cost per useful outcome. Included usage (a cost of -) is not repriced.",
    };
  }
  const total = (meteredAny ? metered : 0) + (subscriptionAny ? subscription : 0);
  if (meteredAny && subscriptionAny) {
    return {
      total,
      note: "Plan prices you entered, times months with usage, plus metered costs printed in your files. Included usage is not repriced.",
    };
  }
  if (subscriptionAny) {
    return {
      total,
      note: "From the plan prices you entered, times months with usage. This is not a metered bill. Included usage is not repriced on top.",
    };
  }
  return {
    total,
    note: "Sum of the cost numbers printed in your files. Rows marked included (a cost of -) add nothing and are not repriced.",
  };
}

function rightSize(
  conversations: Conversation[],
  events: TabEvent[],
  config: Assumptions,
): TabReport["right"] {
  const premium = conversations.filter((conversation) => conversation.modelTier === "premium");
  const simple = premium.filter((conversation) => conversation.complexity === "simple");
  const simpleIds = new Set(simple.map((conversation) => conversation.id));
  let premiumUsd = 0;
  let simpleUsd = 0;
  let premiumDollars = false;
  for (const event of events) {
    if (event.costBasis !== "metered" || event.costUsd == null || event.modelTier !== "premium")
      continue;
    premiumUsd += event.costUsd;
    premiumDollars = true;
    if (event.conversationId && simpleIds.has(`${event.source}:${event.conversationId}`))
      simpleUsd += event.costUsd;
  }

  if (premium.length === 0 && !premiumDollars) {
    return {
      available: false,
      pct: 0,
      lede: "of your premium-model chats were simple tasks.",
      premiumLabel: "No premium model named",
      simpleLabel: "Simple tasks",
      hardLabel: "Other work",
      quote: "This export does not name a premium model, so there is nothing to right-size.",
      savings: null,
      savingsNote: "",
      nowLabel: null,
      rightSizedLabel: null,
    };
  }

  const countPct = premium.length > 0 ? Math.round((simple.length / premium.length) * 100) : 0;
  const dollarPct =
    premiumDollars && premiumUsd > 0 ? Math.round((simpleUsd / premiumUsd) * 100) : null;
  const pct = dollarPct ?? countPct;
  const writing = simple.filter((conversation) => conversation.category === "writing").length;
  const quote =
    simple.length === 0
      ? "No simple chat was sitting on a premium model."
      : writing >= simple.length / 2
        ? `You used a premium model for ${simple.length} short writing chat${simple.length === 1 ? "" : "s"}.`
        : `You used a premium model for ${simple.length} simple chat${simple.length === 1 ? "" : "s"}.`;

  let savings: string | null = null;
  let savingsNote = "";
  let nowLabel: string | null = null;
  let rightSizedLabel: string | null = null;
  if (simpleUsd > 0) {
    const low = simpleUsd * (1 - config.rightSizeFastShareHigh);
    const high = simpleUsd * (1 - config.rightSizeFastShareLow);
    savings = `${formatUsd(Math.min(low, high))} to ${formatUsd(Math.max(low, high))}`;
    savingsNote = "Modeled, not metered.";
    nowLabel = formatUsd(simpleUsd);
    rightSizedLabel = `about ${formatUsd(simpleUsd * config.rightSizeFastShareHigh)}`;
  }

  return {
    available: true,
    pct,
    lede:
      dollarPct != null
        ? "of your premium-model spend went to simple tasks."
        : "of your premium-model chats were simple tasks.",
    premiumLabel: premiumDollars
      ? `Premium spend · ${formatUsd(premiumUsd)}`
      : `Premium chats · ${premium.length}`,
    simpleLabel: premiumDollars
      ? `Simple tasks ${pct}% · ${formatUsd(simpleUsd)}`
      : `Simple tasks ${pct}%`,
    hardLabel: `Other work ${Math.max(0, 100 - pct)}%`,
    quote,
    savings,
    savingsNote,
    nowLabel,
    rightSizedLabel,
  };
}

function buildSuggestions(
  conversations: Conversation[],
  right: TabReport["right"],
  total: number | null,
  config: Assumptions,
): TabReport["suggestions"] {
  const suggestions: TabReport["suggestions"] = [];
  const premium = conversations.filter((conversation) => conversation.modelTier === "premium");
  const simple = premium.filter((conversation) => conversation.complexity === "simple");
  if (right.available && right.pct / 100 >= config.premiumSimpleSuggestAt && simple.length > 0) {
    const writing = simple.some((conversation) => conversation.category === "writing");
    suggestions.push({
      mark: simple[0]?.mark ?? "claude",
      title: writing ? "Emails → a fast model" : "Simple tasks → a fast model",
      body: writing
        ? `Those ${simple.length} quick rewrites do not need your most powerful model.`
        : `${simple.length} simple prompts ran on a premium model. A fast model is enough for a short ask.`,
    });
  }

  const coding = conversations.filter(
    (conversation) => conversation.category === "coding" && conversation.model,
  );
  const topCoding = modeName(coding.map((conversation) => conversation.model ?? ""));
  if (topCoding) {
    const tier = modelTier(topCoding);
    if (tier === "standard" || tier === "fast") {
      suggestions.push({
        mark: coding.find((conversation) => conversation.model === topCoding)?.mark ?? "cursor",
        title: `Coding → keep ${topCoding}`,
        body: "It already carries a lot of your building. Don't swap it for a flex model on the hard parts.",
      });
    } else if (tier === "premium") {
      suggestions.push({
        mark: coding.find((conversation) => conversation.model === topCoding)?.mark ?? "claude",
        title: "Coding → save premium for the hard parts",
        body: `${topCoding} is doing the coding. Keep it when the job is hard. Try a workhorse model for boilerplate.`,
      });
    }
  }

  if (premium.length > 0) {
    suggestions.push({
      mark: "openai",
      title: "Hard problems → save premium",
      body: "Use the expensive models when the task is actually hard. Everyday writing can ride a fast model.",
    });
  }

  const started = conversations.filter(
    (conversation) => conversation.outcome === "finished" || conversation.outcome === "abandoned",
  );
  const abandoned = started.filter((conversation) => conversation.outcome === "abandoned").length;
  if (started.length > 0 && abandoned / started.length >= config.abandonedSuggestAt) {
    suggestions.push({
      mark: "claude",
      title: "One-turn chats → close the loop",
      body: `${Math.round((abandoned / started.length) * 100)}% of chats were a single message with no follow-up. Finish the useful ones, or skip them.`,
    });
  }

  if (total == null) {
    suggestions.push({
      mark: "cursor",
      title: "Add a plan price to see ROI",
      body: "Exports rarely include what you pay. A monthly price turns the year into cost per useful outcome. Included usage is never repriced.",
    });
  }

  if (suggestions.length === 0) {
    suggestions.push({
      mark: "claude",
      title: "Keep time as the headline",
      body: "When you look back, ask what the hours were for. Tokens are the footnote.",
    });
  }
  return suggestions.slice(0, 3);
}

function modeName(names: string[]): string | null {
  const counts = new Map<string, number>();
  for (const name of names) {
    if (!name) continue;
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  let best: string | null = null;
  let most = 0;
  for (const [name, count] of counts) {
    if (count > most) {
      best = name;
      most = count;
    }
  }
  return best;
}

function tokenFootnote(events: TabEvent[]): string | null {
  let total = 0;
  let any = false;
  for (const event of events) {
    if (event.tokens == null) continue;
    any = true;
    total += event.tokens;
  }
  if (!any) return null;
  return `If you are counting tokens: ${formatTokens(total)} in this file. That is a footnote, not the headline.`;
}

function modelNoteFor(sources: Set<SourceId>, models: ModelHours[]): string {
  if (sources.has("claude") && models.length === 0) {
    return "Claude's export does not name the model. Nothing here is guessed.";
  }
  if (sources.has("claude") && models.length > 0) {
    return "Ranked by time, not tokens. Claude chats are missing here because that export has no model field.";
  }
  if (models.length === 0) return "No model names in this export. Nothing here is guessed.";
  return "Ranked by time, not tokens.";
}

function buildLimits(
  sources: Set<SourceId>,
  dropped: number,
  year: number,
  useChats: boolean,
): string[] {
  const limits: string[] = [];
  if (sources.has("chatgpt")) {
    limits.push(
      "ChatGPT can tell us times, titles, and the branch you were on. A model is recorded only when model_slug is in the file. It cannot tell us tokens, price, or whether you kept the answer.",
    );
  }
  if (sources.has("claude")) {
    limits.push(
      "Claude can tell us titles, who sent each message, and timestamps. It cannot tell us the model, tokens, or price. Those fields are not in the export.",
    );
  }
  if (sources.has("cursor")) {
    limits.push(
      "Cursor can tell us the date, the model, token columns, and a cost when the cell is a number. A cost of - is included usage and is not repriced. It cannot tell us the prompt, so those rows are not scored as finished, abandoned, or simple.",
    );
  }
  if (sources.has("claude-code")) {
    limits.push(
      "Claude Code can tell us timestamps, the session, the model, and tokens when a line includes usage. It usually cannot tell us cost. Project paths in the log are ignored.",
    );
  }
  limits.push(
    "Hours are modeled from gaps between messages. The same hour can appear in two products if you used one inside the other.",
  );
  limits.push(
    "Useful means a finished chat that is not a near-duplicate re-ask. The Tab cannot see whether you accepted the answer.",
  );
  if (!useChats && sources.has("cursor")) {
    limits.push(
      "This file is usage, not conversations. The daily map counts sessions, and the value card stays empty.",
    );
  }
  if (dropped > 0) {
    limits.push(
      `Showing ${year}, the year with the most activity. ${dropped} events from other years were left out.`,
    );
  }
  return limits;
}

function deepSheets(
  report: Omit<TabReport, "deep">,
  config: Assumptions,
): Omit<Record<CardId, DeepSheet>, StoryCardId> {
  const tokenFn = report.tokensFootnote ?? "";
  const toolRows = report.tools.map(
    (tool) => [tool.name, formatDuration(tool.hours)] as [string, string],
  );
  return {
    welcome: {
      q: "The questions every AI buyer is asking",
      title: "How to read this",
      rows: [
        ["Consumption", "Time first, not token volume"],
        ["ROI", "Cost per useful outcome"],
        ["Model choice", "Premium vs simple tasks"],
        ["Output vs outcome", "Finished work, not more chats"],
      ],
      note: report.example
        ? "This story is labeled example data. A real tab is built from files that stay in this browser."
        : report.limits.join(" "),
      fn: "",
    },
    hours: {
      q: "How to think about consumption",
      title: `${cap(formatDuration(report.hours))}, unpacked`,
      rows: [
        ...toolRows,
        ["Average day", `${report.avgMinutesPerDay} minutes`],
        ["Active days", `${report.activeDays} of ${report.daysInYear}`],
        ...report.comparisons
          .slice(0, 3)
          .map(
            (comparison) =>
              [comparison.label, `${comparison.math} (${comparison.source})`] as [string, string],
          ),
      ],
      note: `${report.hoursNote} Walking math: ${formatDuration(report.hours)} at ${config.walkingMph} mph is ${report.walk.miles < 1 ? "" : "about "}${report.walk.milesLabel.toLowerCase()}. ${walkNote(report.walk)}`,
      fn: tokenFn,
    },
    activity: {
      q: "Consumption, without the brag",
      title: "When you actually used it",
      rows: [
        ["Busiest day", report.busiest.detail],
        [
          "Longest streak",
          report.longestStreak.days > 0
            ? `${report.longestStreak.detail} (${countOf(report.longestStreak.days, "days")})`
            : "None",
        ],
        [
          "Current streak",
          report.currentStreak.days > 0
            ? `${report.currentStreak.detail} (${countOf(report.currentStreak.days, "days")})`
            : "None",
        ],
        ["Active days", String(report.activeDays)],
        ["Quiet stretch", report.quiet ?? "No long gap"],
      ],
      note: `Each cell is a day. Lime is a heavy day. Deep purple is a light one. Empty means none. The count is ${report.chatNoun}.`,
      fn: "",
    },
    skyline: {
      q: "Consumption, in three dimensions",
      title: "Your year as a skyline",
      rows: [
        ["Busiest day", report.busiest.detail],
        ["Active days", String(report.activeDays)],
        ["Quiet stretch", report.quiet ?? "No long gap"],
        ["How to move it", "Drag to turn, pinch or scroll to zoom, tap a bar or a marker"],
        ...eventSourceRows(yearEvents(report.daily)),
      ],
      note: `Each bar is a day, with weeks running left to right. Taller and brighter means more ${report.chatNoun}. A flat tile is a day with none. ${MARKER_NOTE}`,
      fn: "",
    },
    trend: {
      q: "Consumption over time",
      title: "The year, by month",
      rows: [
        [report.trendDetail.earlyLabel, formatDuration(report.trendDetail.earlyHours)],
        [report.trendDetail.lateLabel, formatDuration(report.trendDetail.lateHours)],
        ["Monthly average", formatDuration(report.trendDetail.monthlyAvg)],
        [
          "Peak month",
          `${report.trendDetail.peakLabel}, ${formatDuration(report.trendDetail.peakHours)}`,
        ],
      ],
      note: report.trendDetail.lineNote,
      fn: "",
    },
    persona: {
      q: "What you actually do with AI",
      title: `${report.personality.name}, in numbers`,
      rows: [
        ...report.categories.map(
          (category) =>
            [category.label, `${countOf(category.count, report.chatNoun)} · ${category.pct}%`] as [
              string,
              string,
            ],
        ),
        ...report.writingTopics.map(
          (topic) =>
            [
              `Writing: ${topic.label.toLowerCase()}`,
              `about ${formatDuration(topic.hours)} · ${countOf(topic.chats, report.chatNoun)}`,
            ] as [string, string],
        ),
      ],
      note: `Personality is the top use case, named. It is not a compliment. Categories are keyword guesses on the title and the first message you sent.${report.writingTopics.length ? ` ${writingTopicNote(config)}` : ""}`,
      fn: "",
    },
    models: {
      q: "Picking the right model for the job",
      title: "Most used is not always best used",
      rows: report.models.length
        ? report.models.map(
            (model) =>
              [
                model.name,
                `${formatDuration(model.hours)}${model.tokens ? ` · ${formatTokens(model.tokens)} tokens` : ""}`,
              ] as [string, string],
          )
        : [["Models", "None named in this export"]],
      note: report.modelNote,
      fn: tokenFn,
    },
    value: {
      q: "How to show ROI on the spend",
      title: "Output vs. outcome",
      rows: report.funnel.available
        ? [
            [`${cap(report.chatNoun)} started`, String(report.funnel.started)],
            ["Finished", `${report.funnel.finished} · ${report.funnel.finishedPct}%`],
            [
              "Abandoned",
              `${report.funnel.started - report.funnel.finished} · ${report.funnel.abandonedPct}%`,
            ],
            ["Re-asks", `${report.funnel.reaskCount} · ${report.funnel.reaskPct}%`],
            ["Useful outcomes", String(report.funnel.useful)],
            ["Spend", report.totalSpendLabel ?? "Not in the files"],
            ...(report.costPerUseful && report.totalSpendLabel
              ? [
                  [
                    "Cost per useful outcome",
                    `${report.totalSpendLabel} ÷ ${report.funnel.useful} = ${report.costPerUseful}`,
                  ] as [string, string],
                ]
              : []),
          ]
        : [["Conversations", "None to score"]],
      note: report.funnel.available
        ? `${report.costNote} Abandoned means at most ${config.abandonedMaxUserTurns} user message and no follow-up. A one-shot question you were happy with still counts as abandoned under that rule. Useful means finished, and not a re-ask. ${report.costPerUseful ? `Cost per useful outcome is ${report.costPerUseful}.` : "Cost per useful outcome stays blank until there is a real spend and at least one useful chat."}`
        : report.costNote,
      fn: tokenFn,
    },
    right: {
      q: "Model choice and wasted spend",
      title: "Premium on simple work",
      rows: [
        ["Spend", report.totalSpendLabel ?? "Not in the files"],
        [
          report.right.premiumLabel,
          report.right.available ? `${report.right.pct}%` : "Not available",
        ],
        ["Simple share", report.right.simpleLabel],
        ["If right-sized", report.right.savings ?? "No dollar figure"],
      ],
      note: report.right.savings
        ? `${report.right.savingsNote} The range assumes a fast model would have cost about ${Math.round(config.rightSizeFastShareLow * 100)}% to ${Math.round(config.rightSizeFastShareHigh * 100)}% of the premium dollars that actually appear in your files. Subscription prices are not split into this range.`
        : "Dollar savings appear only when the files contain real premium costs on simple chats. A plan price is not sliced up and called premium spend.",
      fn: "",
    },
    next: {
      q: "Next year, in plain language",
      title: "Fund what worked",
      rows: report.suggestions.map((suggestion) => [suggestion.title, suggestion.body]),
      note: "AI is a tool, not the solution. Don't start next year with a bigger token budget. Start with a rule: fast models for short writing, a workhorse for daily building, premium only when the job is hard.",
      fn: "",
    },
    share: {
      q: "Share your tab",
      title: "Your tab is ready",
      rows: [
        ["Format", "9:16 still image"],
        ["On the card", "Hours, personality, cost per outcome, top model, stack"],
        ["Not on the card", "Token counts"],
      ],
      note: "Close out your tab downloads the card. Share tries the share sheet on your phone, then downloads if that isn't available. There is no video stitch in this version.",
      fn: report.example ? "Example data only." : "",
    },
  };
}

function cap(value: string): string {
  return value.slice(0, 1).toUpperCase() + value.slice(1);
}

/** Tenths of an hour, or whole minutes under an hour so a short year never rounds to 0. */
function roundHours(value: number): number {
  return value > 0 && value < 1 ? Math.round(value * 60) / 60 : round1(value);
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

/** How the writing topics were guessed, for Dig deeper. */
function writingTopicNote(config: Assumptions): string {
  const rules = (Object.keys(config.writingTopics) as WritingTopic[])
    .map((topic) => {
      const { label, terms } = config.writingTopics[topic];
      return `${label.toLowerCase()} (${terms.slice(0, 4).join(", ")} and similar)`;
    })
    .join("; ");
  return `Writing topics are estimated the same way: whole-word matches for ${rules}. Hours split each session by its messages. A topic shows only with at least ${config.writingTopicMinChats} chats and ${config.writingTopicMinHours} hour${config.writingTopicMinHours === 1 ? "" : "s"}. Nothing you wrote is shown.`;
}

/** Where the walk distance and the flight time come from, for Dig deeper. */
function walkNote(walk: TabReport["walk"]): string {
  const shape = walk.straight ? " in a straight line" : "";
  const source = walk.source ? ` (${walk.source})` : ", our own road estimate";
  const flightNote = walk.also?.includes("flights")
    ? ` Flights count ${formatDuration(flight.hours)} each, ${flight.source.name}'s modeled nonstop time.`
    : "";
  return `The map uses ${walk.journey}, ${Math.round(walk.totalMiles).toLocaleString("en-US")} miles${shape}${source}, the famous route your hours fill best. Map outlines: Natural Earth. The line joins towns along the route, not the exact path.${flightNote}`;
}
