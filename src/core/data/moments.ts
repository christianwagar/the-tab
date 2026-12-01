/**
 * The year's moments: buzzwords, sagas and farewells, for the story's opening
 * cards and the pins on the 3D year. Model launches live in ./events.ts.
 *
 * Each date and fact here was read on Dec 1, 2026 from the page in `source`:
 * the maker's own page where there is one, otherwise major press. A buzzword
 * gets a date only when a dated article backs it. Keep `detail` to what the
 * source says; the jokes go in the wording, never in the facts.
 */
import { localDayKeyFromDate } from "../format";
import type { DayCount } from "../types";

export type MomentKind = "moment" | "farewell";

export interface Moment {
  /** Local day, YYYY-MM-DD. */
  date: string;
  /** Short name for a chip. */
  label: string;
  /** One line that says what happened. */
  detail: string;
  kind: MomentKind;
  source: { name: string; url: string };
  /** Farewells only: the model names as a file might print them, to find your own time with them. */
  models?: string[];
  /** Farewells only: where it was retired from, for the In memoriam card. */
  from?: string;
  /** The name of a story told in two dates, like a pull and a return. Both moments carry it. */
  saga?: string;
}

const ANTHROPIC_RETIREMENTS = {
  name: "Anthropic",
  url: "https://platform.claude.com/docs/en/about-claude/model-deprecations",
};

export const moments: Moment[] = [
  {
    date: "2026-01-05",
    label: "Claude 3 Opus retires",
    detail: "Anthropic retired Claude 3 Opus from its API",
    kind: "farewell",
    source: ANTHROPIC_RETIREMENTS,
    from: "Anthropic's API",
    models: ["Claude 3 Opus"],
  },
  {
    date: "2026-02-13",
    label: "GPT-4o leaves ChatGPT",
    detail: "OpenAI retired GPT-4o, GPT-4.1, GPT-4.1 mini and o4-mini from ChatGPT",
    kind: "farewell",
    source: { name: "OpenAI", url: "https://openai.com/index/retiring-gpt-4o-and-older-models" },
    models: ["GPT-4o", "GPT-4.1", "GPT-4.1 mini", "o4-mini"],
    from: "ChatGPT",
  },
  {
    date: "2026-02-19",
    label: "Claude 3.7 Sonnet retires",
    detail: "Anthropic retired Claude 3.7 Sonnet and Claude 3.5 Haiku from its API",
    kind: "farewell",
    source: ANTHROPIC_RETIREMENTS,
    from: "Anthropic's API",
    models: ["Claude 3.7 Sonnet", "Claude 3.5 Haiku"],
  },
  {
    date: "2026-04-09",
    label: "Token leaderboard down",
    detail:
      "Fortune reported Meta took down “Claudeonomics”, an internal board ranking staff by AI tokens",
    kind: "moment",
    source: {
      name: "Fortune",
      url: "https://fortune.com/2026/04/09/meta-killed-employee-ai-token-dashboard/",
    },
  },
  {
    date: "2026-04-20",
    label: "Claude 3 Haiku retires",
    detail: "Anthropic retired Claude 3 Haiku from its API",
    kind: "farewell",
    source: ANTHROPIC_RETIREMENTS,
    from: "Anthropic's API",
    models: ["Claude 3 Haiku"],
  },
  {
    date: "2026-05-12",
    label: "Tokenmaxxing",
    detail: "Fortune, citing the FT: Amazon staff ran AI on busywork to climb a token leaderboard",
    kind: "moment",
    source: {
      name: "Fortune",
      url: "https://fortune.com/2026/05/12/amazon-tokenmaxxing-claude-ai-capex-meta-gil-luria/",
    },
  },
  {
    date: "2026-06-12",
    label: "Fable 5 pulled",
    detail:
      "US export controls hit Fable 5 and Mythos 5, so Anthropic switched both off for everyone",
    kind: "moment",
    source: { name: "Anthropic", url: "https://www.anthropic.com/news/redeploying-fable-5" },
    saga: "Fable 5",
  },
  {
    date: "2026-06-15",
    label: "Opus 4 and Sonnet 4 retire",
    detail: "Anthropic retired Claude Opus 4 and Claude Sonnet 4 from its API",
    kind: "farewell",
    source: ANTHROPIC_RETIREMENTS,
    from: "Anthropic's API",
    models: ["Claude Opus 4", "Claude Sonnet 4"],
  },
  {
    date: "2026-07-01",
    label: "Fable 5 is back",
    detail: "The controls lifted on June 30, and Fable 5 came back to Claude on July 1",
    kind: "moment",
    source: { name: "Anthropic", url: "https://www.anthropic.com/news/redeploying-fable-5" },
    saga: "Fable 5",
  },
  {
    date: "2026-08-05",
    label: "Opus 4.1 retires",
    detail: "Anthropic retired Claude Opus 4.1 from its API",
    kind: "farewell",
    source: ANTHROPIC_RETIREMENTS,
    from: "Anthropic's API",
    models: ["Claude Opus 4.1"],
  },
  {
    date: "2026-11-18",
    label: "“Human” beats “agent”",
    detail: "Cambridge Dictionary's word of the year is “human”. “Agent” was also in the running",
    kind: "moment",
    source: {
      name: "Digital Trends",
      url: "https://www.digitaltrends.com/computing/human-beat-agent-as-cambridge-dictionary-word-of-the-year-its-a-grim-reminder-of-our-current-reality/",
    },
  },
  {
    date: "2026-11-30",
    label: "Sonnet 4.5 retires",
    detail: "Anthropic retired Claude Sonnet 4.5 from its API",
    kind: "farewell",
    source: ANTHROPIC_RETIREMENTS,
    from: "Anthropic's API",
    models: ["Claude Sonnet 4.5"],
  },
  {
    date: "2026-12-01",
    label: "“Slopaganda”",
    detail: "Oxford's word of the year is “slopaganda”, ahead of “doomerism” and “microdrama”",
    kind: "moment",
    source: {
      name: "AP via KOCO",
      url: "https://www.koco.com/article/oxford-dictionarys-2026-word-year-ai-concerns/74574981",
    },
  },
];

/** The moments of one calendar year, in date order. */
export function momentsIn(year: number, list: Moment[] = moments): Moment[] {
  return list
    .filter((moment) => moment.date.startsWith(`${year}-`))
    .sort((a, b) => a.date.localeCompare(b.date));
}

/** Your count for the Monday-to-Sunday week that holds `date`. */
export function weekCount(daily: DayCount[], date: string): number {
  const day = new Date(`${date}T12:00:00`);
  if (Number.isNaN(day.getTime())) return 0;
  const monday = new Date(day);
  monday.setDate(day.getDate() - ((day.getDay() + 6) % 7));
  const keys = new Set<string>();
  for (let offset = 0; offset < 7; offset += 1) {
    const cursor = new Date(monday);
    cursor.setDate(monday.getDate() + offset);
    keys.add(localDayKeyFromDate(cursor));
  }
  return daily
    .filter((entry) => entry.inYear && keys.has(entry.date))
    .reduce((sum, entry) => sum + entry.count, 0);
}

/** Lowercase with spaces, dots and dashes kept apart only by letters, so "GPT-4o" matches "gpt 4o". */
export function modelKey(name: string): string {
  return name.toLowerCase().replace(/[\s_-]+/g, "");
}
