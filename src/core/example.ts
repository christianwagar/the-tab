import { assumptions } from "./assumptions";
import { localDayKeyFromDate } from "./format";
import { walkFromHours } from "./metrics/activity";
import { pickComparisons } from "./metrics/comparisons";
import type { Comparison, DayCount, TabReport } from "./types";
import { eventSourceRows, MARKER_NOTE, yearEvents } from "./data/events";
import { storyDeep, type StoryCardId } from "./story";

/**
 * The approved example story. Numbers are illustration, labeled on every card.
 * They are not computed from a hidden export. The live path uses buildReport.
 */
export function exampleReport(): TabReport {
  const walk = walkFromHours(212, assumptions);
  const comparisons = pickComparisons(212, 2026, assumptions);
  const daily = exampleDays();
  const tools: TabReport["tools"] = [
    { id: "claude", name: "Claude", hours: 94, color: "#d9f0a3", mark: "claude" },
    { id: "cursor", name: "Cursor", hours: 61, color: "#7ad151", mark: "cursor" },
    { id: "chatgpt", name: "ChatGPT", hours: 39, color: "#22a884", mark: "openai" },
    { id: "gemini", name: "Gemini", hours: 18, color: "#2a788e", mark: "gemini" },
  ];
  const base: Omit<TabReport, "deep"> = {
    example: true,
    year: 2026,
    hours: 212,
    hoursNote: `Example data. The live tab models hours the same way: messages within ${assumptions.sessionGapMinutes} minutes are one session, at least ${assumptions.sessionFloorMinutes} minutes and at most ${assumptions.sessionCapMinutes}.`,
    tools,
    comparisons,
    walk,
    chats: 2416,
    chatNoun: "chats",
    busiest: { count: 48, unit: "chats", detail: "Nov 12 · 48 chats, 4.1 hours" },
    longestStreak: { days: 38, detail: "Oct 8 to Nov 14" },
    currentStreak: { days: 3, detail: "Dec 29 to Dec 31" },
    activeDays: 186,
    daysInYear: 365,
    quiet: "Jun 14 to Jun 22, no chats",
    daily,
    avgMinutesPerDay: 35,
    monthlyHours: [8, 9, 11, 12, 14, 10, 13, 18, 22, 28, 36, 31],
    trendFrom: 7,
    trendLabel: "Trending higher since Aug",
    trendDetail: {
      earlyLabel: "Jan to Jul",
      earlyHours: 77,
      lateLabel: "Aug to Dec",
      lateHours: 135,
      monthlyAvg: 17.7,
      peakLabel: "November",
      peakHours: 36,
      lineNote: "Solid line: Sep to Dec average. Dashed line: full-year monthly average.",
    },
    personality: { name: "The Editor", lede: "41% of your chats were rewriting emails." },
    categories: [
      { label: "Writing", pct: 41, count: 991, color: "#d9f0a3" },
      { label: "Coding", pct: 27, count: 652, color: "#7ad151" },
      { label: "Research", pct: 18, count: 435, color: "#22a884" },
      { label: "Analysis", pct: 9, count: 217, color: "#2a788e" },
      { label: "Learning", pct: 5, count: 121, color: "#414487" },
    ],
    writingTopics: [
      { label: "Sales emails", phrase: "on sales emails", hours: 28, chats: 410 },
      { label: "Replying to customers", phrase: "replying to customers", hours: 14, chats: 260 },
      { label: "Team updates", phrase: "on team updates", hours: 7, chats: 120 },
    ],
    models: [
      { name: "Claude Sonnet", hours: 89, tokens: 19_100_000, tier: "standard", mark: "claude" },
      { name: "GPT-5", hours: 62, tokens: 14_800_000, tier: "premium", mark: "openai" },
      { name: "Gemini", hours: 38, tokens: 8_600_000, tier: "standard", mark: "gemini" },
      { name: "Grok", hours: 23, tokens: 5_700_000, tier: "premium", mark: "xai" },
    ],
    modelNote:
      "Ranked by time, not tokens. Grok is a model. Some of those hours ran inside Cursor.",
    funnel: {
      started: 2416,
      finished: 1980,
      finishedPct: 82,
      abandonedPct: 18,
      useful: 1420,
      reaskPct: 22,
      reaskCount: 531,
      available: true,
    },
    costPerUseful: "$1.30",
    totalSpend: 1847,
    totalSpendLabel: "$1,847",
    costNote:
      "Example only. $1,847 ÷ 1,420 useful outcomes is $1.30. A live tab shows dollars only from costs in your files or a plan price you type.",
    right: {
      available: true,
      pct: 34,
      lede: "of your premium-model spend went to simple tasks.",
      premiumLabel: "Premium spend · $918",
      simpleLabel: "Simple tasks 34% · $312",
      hardLabel: "Harder work 66%",
      quote: "You used your most powerful model for 300 quick email rewrites.",
      savings: "$300 to $400",
      savingsNote: "Modeled, not metered.",
      nowLabel: "$312",
      rightSizedLabel: "$0 to $50",
    },
    suggestions: [
      {
        mark: "claude",
        title: "Emails → a fast model",
        body: "Those 300 quick rewrites do not need your most powerful model.",
      },
      {
        mark: "cursor",
        title: "Coding → keep Sonnet",
        body: "It already carries most of your building hours in Cursor. Don't swap it for flex.",
      },
      {
        mark: "openai",
        title: "Hard problems → save premium",
        body: "Use the expensive models, GPT-5, Opus, Grok, when the task is actually hard.",
      },
    ],
    share: {
      hours: "212",
      personality: "The Editor",
      perOutcome: "$1.30",
      topModel: "Claude Sonnet",
      tools: tools.map((tool) => ({ name: tool.name, hours: `${tool.hours}h`, mark: tool.mark })),
      foot: "Example data · The Tab",
    },
    tokensFootnote:
      "If you're counting tokens: 48.2 million this year. That is a footnote, not the headline.",
    limits: ["This is example data. Your files are not involved."],
    droppedEvents: 0,
  };
  return { ...base, deep: { ...exampleDeep(comparisons, daily), ...storyDeep(base) } };
}

function exampleDeep(
  comparisons: Comparison[],
  daily: DayCount[],
): Omit<TabReport["deep"], StoryCardId> {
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
      note: "This tab uses clearly labeled example data. In a real recap, the numbers come from exports that stay on your machine. Hours are by product, so Grok used inside Cursor is counted in Cursor here and shown as a model later.",
      fn: "",
    },
    hours: {
      q: "How to think about consumption",
      title: "212 hours, unpacked",
      rows: [
        ["Claude", "94 hours"],
        ["Cursor", "61 hours"],
        ["ChatGPT", "39 hours"],
        ["Gemini", "18 hours"],
        ["Average day", "35 minutes"],
        ["Active days", "186 of 365"],
        ...comparisons
          .slice(0, 3)
          .map(
            (comparison) =>
              [comparison.label, `${comparison.math} (${comparison.source})`] as [string, string],
          ),
      ],
      note: "Time is the headline because it is easy to feel. Walking math: 212 hours times about 3 mph is 636 miles, the whole Camino de Santiago (about 480 miles, CaminoWays) with miles to spare.",
      fn: "If you're counting tokens: 48.2 million this year. That is a footnote, not the headline.",
    },
    activity: {
      q: "Consumption, without the brag",
      title: "When you actually used it",
      rows: [
        ["Busiest day", "Nov 12 · 48 chats, 4.1 hours"],
        ["Longest streak", "Oct 8 to Nov 14 (38 days)"],
        ["Current streak", "Dec 29 to Dec 31 (3 days)"],
        ["Active days", "186"],
        ["Quiet stretch", "Jun 14 to Jun 22, no chats"],
      ],
      note: "Each cell is a day. Lime is a heavy day. Deep purple is a light one. Empty means none. Hours by tool are product hours, not models.",
      fn: "",
    },
    skyline: {
      q: "Consumption, in three dimensions",
      title: "Your year as a skyline",
      rows: [
        ["Busiest day", "Nov 12 · 48 chats, 4.1 hours"],
        ["Active days", "186"],
        ["Quiet stretch", "Jun 14 to Jun 22, no chats"],
        ["How to move it", "Drag to turn, pinch or scroll to zoom, tap a bar or a marker"],
        ...eventSourceRows(yearEvents(daily)),
      ],
      note: `Each bar is a day, with weeks running left to right. Taller and brighter means more chats. A flat tile is a day with none. ${MARKER_NOTE}`,
      fn: "",
    },
    trend: {
      q: "Consumption over time",
      title: "The year, by month",
      rows: [
        ["Jan to Jul", "77 hours"],
        ["Aug to Dec", "135 hours"],
        ["Monthly average", "17.7 hours"],
        ["Fall average", "29.3 hours (Sep to Dec)"],
        ["Peak month", "November, 36 hours"],
      ],
      note: "Use ramped up after August. If that fall pace held all year, you would be closer to 350 hours, which is why the value cards matter before you plan next year's spend. Solid line: Sep to Dec average. Dashed line: full-year monthly average.",
      fn: "",
    },
    persona: {
      q: "What you actually do with AI",
      title: "The Editor, in numbers",
      rows: [
        ["Writing", "991 chats · 41%"],
        ["of those, email", "about 300 short rewrites"],
        ["Coding", "652 chats · 27%"],
        ["Research", "435 chats · 18%"],
        ["Analysis", "217 chats · 9%"],
        ["Learning", "121 chats · 5%"],
        ["Writing: sales emails", "about 28 hours · 410 chats"],
        ["Writing: replying to customers", "about 14 hours · 260 chats"],
        ["Writing: team updates", "about 7 hours · 120 chats"],
      ],
      note: "Personality is the top use case, named. It is not a compliment. Here it says where right-sizing will matter most: email. Writing topics are estimated from whole-word keywords in the title and first message, like prospect, pitch and pricing for sales emails. Hours split each session by its messages. Nothing you wrote is shown.",
      fn: "",
    },
    models: {
      q: "Picking the right model for the job",
      title: "Most used is not always best used",
      rows: [
        ["Claude Sonnet", "89 hours · workhorse"],
        ["GPT-5", "62 hours"],
        ["Gemini", "38 hours"],
        ["Grok", "23 hours"],
        ["Premium on email", "300 short rewrites"],
      ],
      note: "Sonnet leads on hours. The next card asks how often the most powerful model did simple work. Some Grok hours ran through Cursor.",
      fn: "Token mix, if you need it: Sonnet 19.1M, GPT-5 14.8M, Gemini 8.6M, Grok 5.7M. Same ranking as hours, in this example.",
    },
    value: {
      q: "How to show ROI on the spend",
      title: "Output vs. outcome",
      rows: [
        ["Chats started", "2,416"],
        ["Finished", "1,980 · 82%"],
        ["Abandoned", "436 · 18%"],
        ["Re-asks", "531 chats · 22%"],
        ["Useful outcomes", "1,420"],
        ["Spend in this example", "$1,847"],
      ],
      note: "Cost per useful outcome is $1,847 ÷ 1,420 = $1.30. Useful means finished and not a re-ask. The funnel is output shrinking toward outcome.",
      fn: "Tokens stay here on purpose. 48.2M tokens is a lot, and it is still the wrong headline.",
    },
    right: {
      q: "Model choice and wasted spend",
      title: "Premium on simple work",
      rows: [
        ["Total spend", "$1,847"],
        ["Premium-model spend", "$918"],
        ["Of that, on simple tasks", "34% · $312"],
        ["Most powerful on email", "300 short rewrites"],
        ["If right-sized", "about $300 to $400 back"],
      ],
      note: "Powerful models are the right call for hard work. They are an expensive default for a three-sentence email. The savings range is modeled, not metered.",
      fn: "",
    },
    next: {
      q: "Next year, in plain language",
      title: "Fund what worked",
      rows: [
        ["Keep", "Sonnet for everyday coding"],
        ["Right-size", "Premium on short emails"],
        ["Watch", "18% abandoned chats"],
        ["Budget cue", "Hold spend flat, spend it better"],
      ],
      note: "Don't start with a bigger token budget. Start with a rule: fast models for short writing, a workhorse for daily building, premium only when the job is hard.",
      fn: "",
    },
    share: {
      q: "Share your tab",
      title: "Your tab is ready",
      rows: [
        ["Format", "9:16 still image"],
        ["On the card", "Hours, personality, $1.30, top model, stack"],
        ["Not on the card", "Token counts"],
      ],
      note: "Close out your tab downloads the poster. Share uses your phone's share sheet when it can, and downloads otherwise. The poster keeps time and value, not tokens.",
      fn: "Example data only.",
    },
  };
}

const MONTH_TARGETS = [8, 9, 11, 12, 14, 10, 13, 18, 22, 28, 36, 31];

function exampleDays(): DayCount[] {
  const rand = mulberry32(2026);
  const days: DayCount[] = [];
  const cursor = new Date(2026, 0, 1, 12, 0, 0, 0);
  const end = new Date(2026, 11, 31, 12, 0, 0, 0);
  while (cursor <= end) {
    const iso = localDayKeyFromDate(cursor);
    const month = cursor.getMonth();
    const dow = cursor.getDay();
    const target = MONTH_TARGETS[month] ?? 0;
    const daysInMonth = new Date(2026, month + 1, 0).getDate();
    const base = (target / daysInMonth) * 6.2;
    const weekend = dow === 0 || dow === 6 ? 0.45 : 1;
    let count = Math.round(base * weekend * (0.3 + rand() * 1.4));
    const stamp = cursor.getTime();
    if (stamp >= Date.UTC(2026, 9, 8) && stamp <= Date.UTC(2026, 10, 14, 23))
      count = Math.max(3, count);
    if (iso >= "2026-12-29" && iso <= "2026-12-31") count = Math.max(2, count);
    if (iso === "2026-12-28") count = 0;
    if (iso === "2026-11-12") count = 48;
    if (iso >= "2026-06-14" && iso <= "2026-06-22") count = 0;
    days.push({ date: iso, count, inYear: true });
    cursor.setDate(cursor.getDate() + 1);
  }
  return days;
}

function mulberry32(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), state | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
