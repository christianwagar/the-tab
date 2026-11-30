/**
 * Every modeled number in The Tab reads from this file.
 * Edit a threshold here and the hours, streaks, categories, and
 * right-sizing math all follow. Nothing in this file is a measured fact.
 *
 * Hours are time spent, inferred from timestamps. They are not time saved.
 * Any dollar range about "what you could get back" is labeled
 * "Modeled, not metered." Cost shown elsewhere is either a number that
 * was in the file or a plan price the person typed.
 */
export const assumptions = {
  /** Messages farther apart than this start a new session. */
  sessionGapMinutes: 30,
  /** A session is never shorter than this, so one message still counts. */
  sessionFloorMinutes: 2,
  /** A session is never longer than this, so an all-day thread cannot become a 10-hour day. */
  sessionCapMinutes: 90,
  /** Sessions are split per product. Two tools open at once do not merge into one hour. */
  sessionPerSource: true,

  /**
   * "That's like watching The Odyssey 74 times." A comparison is offered only
   * when the count falls in comparisonTimes, and counts inside comparisonSweetSpot
   * read best, so they rank first. The hours card rotates through the top few.
   */
  comparisonTimes: [1.5, 300] as [number, number],
  comparisonSweetSpot: [2, 40] as [number, number],
  comparisonCount: 5,
  comparisonMaxPerKind: 2,

  /** Walk equivalence for the hours card. Miles = hours × walkingMph. */
  walkingMph: 3,
  routeMiles: 1280,
  /** Call the walk "halfway" when the fraction of the route falls in this band. */
  halfwayBand: [0.45, 0.55] as [number, number],
  route: [
    { miles: 0, place: "New York" },
    { miles: 95, place: "Philadelphia" },
    { miles: 190, place: "Baltimore" },
    { miles: 225, place: "Washington, D.C." },
    { miles: 340, place: "Richmond, Virginia" },
    { miles: 450, place: "Raleigh, North Carolina" },
    { miles: 530, place: "Fayetteville, North Carolina" },
    { miles: 640, place: "Columbia, South Carolina" },
    { miles: 790, place: "Savannah, Georgia" },
    { miles: 980, place: "Jacksonville, Florida" },
    { miles: 1150, place: "West Palm Beach, Florida" },
    { miles: 1280, place: "Miami" },
  ],

  /**
   * A chat is abandoned when the user never followed up.
   * 1 means a single user message is abandoned, even if the model replied.
   * Set this to 0 to treat "no assistant reply" as the only abandoned case
   * (see abandonedIfNoAssistant).
   */
  abandonedMaxUserTurns: 1,
  /** No assistant reply is always abandoned, whatever the turn cap is. */
  abandonedIfNoAssistant: true,

  /** Jaccard overlap of titles (or first prompts) at or above this is a re-ask. */
  reaskJaccard: 0.72,
  /** Words shorter than this are ignored when comparing re-asks. */
  reaskMinTokenLength: 4,

  /** A prompt at or under this many characters is a simple task. */
  simplePromptMaxChars: 280,
  /** Writing prompts at or under this are still simple (a short email rewrite). */
  writingSimpleMaxChars: 500,
  /** A prompt at or over this many characters is a hard task. */
  hardPromptMinChars: 800,

  /**
   * Share of writing chats that mention email, above which the personality
   * line says "rewriting emails" instead of "writing and editing".
   */
  emailLedeShare: 0.45,

  /**
   * Cursor "Max Mode: Yes" is treated as a premium tier for the model-choice
   * card. It does not invent a price. Included rows stay unpriced.
   */
  maxModeCountsAsPremium: true,

  /**
   * When a file has real dollar costs for premium models on simple tasks,
   * the "back if you right-size" range assumes a fast model would have cost
   * this fraction of that spend. 0 and 0.15 means "about 85% to 100% back".
   * This range is modeled, not metered.
   */
  rightSizeFastShareLow: 0,
  rightSizeFastShareHigh: 0.15,
  /** Show the fast-model suggestion when at least this share of premium chats were simple. */
  premiumSimpleSuggestAt: 0.2,
  /** Suggest closing the loop when abandoned chats are at least this share. */
  abandonedSuggestAt: 0.15,

  /**
   * Current streak, when the report year is this calendar year:
   * allow this many trailing empty days (so the morning after a late session
   * still counts) and then walk backward through active days.
   * When the report year is already over, the streak is the one that ended
   * on the last active day of that year.
   */
  currentStreakGraceDays: 1,

  /** A later run of months is "trending higher" when its average exceeds the year average by this multiple. */
  trendLift: 1.1,

  /** How many category keyword hits to store. Patterns are case-insensitive. */
  categories: {
    writing: [
      "email",
      "rewrite",
      "rephrase",
      "draft",
      "proofread",
      "newsletter",
      "blog post",
      "subject line",
      "caption",
      "edit this",
      "tone",
    ],
    coding: [
      "code",
      "bug",
      "function",
      "typescript",
      "javascript",
      "python",
      "refactor",
      "regex",
      "compile",
      "stack trace",
      "pull request",
      "unit test",
      "api",
    ],
    research: [
      "research",
      "summarize",
      "summary",
      "sources",
      "compare",
      "overview of",
      "what is",
      "who is",
    ],
    analysis: [
      "analyze",
      "analyse",
      "spreadsheet",
      "csv",
      "metric",
      "forecast",
      "sql",
      "dashboard",
      "cohort",
    ],
    advice: ["advice", "should i", "help me decide", "feedback on", "career", "what would you do"],
    learning: ["explain", "teach me", "eli5", "tutorial", "quiz me", "how does", "learn"],
  },

  /**
   * What the writing was about, for the line under the personality donut.
   * Only chats already counted as writing are checked. Each term must match a
   * whole word or phrase in the title or the first message. The topic with the
   * most hits wins; a tie goes to the one listed first. No hit, no topic.
   */
  writingTopics: {
    sales: {
      label: "Sales emails",
      phrase: "on sales emails",
      terms: [
        "prospect",
        "prospects",
        "outreach",
        "cold email",
        "follow up",
        "follow-up",
        "pitch",
        "proposal",
        "demo",
        "pricing",
        "quote",
        "deal",
        "lead",
        "leads",
        "sales",
      ],
    },
    customers: {
      label: "Replying to customers",
      phrase: "replying to customers",
      terms: [
        "customer",
        "customers",
        "client",
        "clients",
        "support",
        "complaint",
        "refund",
        "reply to",
        "respond to",
        "ticket",
      ],
    },
    team: {
      label: "Team updates",
      phrase: "on team updates",
      terms: [
        "team",
        "manager",
        "status update",
        "weekly update",
        "meeting notes",
        "recap",
        "announcement",
        "slack",
        "memo",
      ],
    },
    hiring: {
      label: "Jobs and hiring",
      phrase: "on jobs and hiring",
      terms: [
        "resume",
        "cover letter",
        "job",
        "interview",
        "candidate",
        "offer letter",
        "recruiter",
        "hiring",
      ],
    },
    posts: {
      label: "Posts and marketing",
      phrase: "on posts and marketing",
      terms: [
        "linkedin post",
        "tweet",
        "newsletter",
        "blog post",
        "caption",
        "landing page",
        "marketing",
        "launch",
        "press release",
      ],
    },
    personal: {
      label: "Personal notes",
      phrase: "on personal notes",
      terms: ["birthday", "wedding", "thank you", "landlord", "condolence", "invitation", "toast"],
    },
  },
  /** A writing topic shows only with at least this many chats and this many hours. */
  writingTopicMinChats: 5,
  writingTopicMinHours: 1,
  /** At most this many topics on the card. */
  writingTopicShow: 3,

  /** Checked separately so an email about code still counts as writing when email wins the score. */
  emailTerms: ["email", "subject line", "inbox", "rewrite this"],

  /**
   * Fast is checked first, then premium, then standard.
   * Premium is the expensive default the right-sizing card cares about.
   * Sonnet is a workhorse, not premium. Haiku, mini, and flash are fast.
   */
  modelTiers: {
    premium: ["opus", "gpt-5", "gpt-4.5", "o1", "o3", "o4", "grok", "ultra"],
    fast: ["haiku", "mini", "flash", "nano", "cursor-small", "gpt-3.5"],
    standard: ["sonnet", "gpt-4o", "gpt-4.1", "gemini", "claude"],
  },

  /** Claude Code token totals add input + output and skip cache reads. */
  claudeCodeCountCacheTokens: false,
} as const;

export type Assumptions = typeof assumptions;
