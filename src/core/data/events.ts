/**
 * Things that happened in the AI world, for reading your own spikes against.
 * The 3D year card pins them to the day they happened.
 *
 * Every release date here was read from the maker's own announcement page on
 * Nov 30, 2026. To add one, use the date printed on the maker's page, link that
 * page, and keep `label` short enough for a chip ("GPT-5.5", not a sentence).
 * Quarter ends are not listed: `yearEvents` adds calendar quarter ends itself.
 */
import type { DayCount } from "../types";
import { moments } from "./moments";

export type YearEventKind = "release" | "quarter" | "moment" | "farewell";

export interface YearEvent {
  /** Local day, YYYY-MM-DD. */
  date: string;
  /** Short name for the chip and the pin. */
  label: string;
  /** One line for the readout when someone taps it. */
  detail: string;
  kind: YearEventKind;
  source?: { name: string; url: string };
}

export const modelReleases: YearEvent[] = [
  {
    date: "2026-02-05",
    label: "Claude Opus 4.6",
    detail: "Anthropic released Claude Opus 4.6",
    kind: "release",
    source: { name: "Anthropic", url: "https://www.anthropic.com/news/claude-opus-4-6" },
  },
  {
    date: "2026-02-19",
    label: "Gemini 3.1 Pro",
    detail: "Google released Gemini 3.1 Pro",
    kind: "release",
    source: {
      name: "Google",
      url: "https://blog.google/innovation-and-ai/models-and-research/gemini-models/gemini-3-1-pro/",
    },
  },
  {
    date: "2026-03-05",
    label: "GPT-5.4",
    detail: "OpenAI released GPT-5.4",
    kind: "release",
    source: { name: "OpenAI", url: "https://openai.com/index/introducing-gpt-5-4/" },
  },
  {
    date: "2026-04-23",
    label: "GPT-5.5",
    detail: "OpenAI released GPT-5.5",
    kind: "release",
    source: { name: "OpenAI", url: "https://openai.com/index/introducing-gpt-5-5/" },
  },
  {
    date: "2026-05-19",
    label: "Gemini 3.5",
    detail: "Google released Gemini 3.5, starting with 3.5 Flash",
    kind: "release",
    source: {
      name: "Google",
      url: "https://blog.google/innovation-and-ai/models-and-research/gemini-models/gemini-3-5/",
    },
  },
  {
    date: "2026-06-09",
    label: "Claude Fable 5",
    detail: "Anthropic released Claude Fable 5, with Mythos 5 for a small group of defenders",
    kind: "release",
    source: { name: "Anthropic", url: "https://www.anthropic.com/news/claude-fable-5-mythos-5" },
  },
  {
    date: "2026-07-16",
    label: "Grok 4.5",
    detail: "xAI released Grok 4.5",
    kind: "release",
    source: { name: "xAI", url: "https://x.ai/news/grok-4-5" },
  },
  {
    date: "2026-07-24",
    label: "Claude Opus 5",
    detail: "Anthropic released Claude Opus 5",
    kind: "release",
    source: { name: "Anthropic", url: "https://www.anthropic.com/news/models" },
  },
  {
    date: "2026-09-22",
    label: "Claude Opus 5.5",
    detail: "Anthropic released Claude Opus 5.5",
    kind: "release",
    source: { name: "Anthropic", url: "https://www.anthropic.com/claude-opus-5-5" },
  },
  {
    date: "2026-09-30",
    label: "Gemini 4 Argon",
    detail: "Google announced Gemini 4 Argon, first to a small group",
    kind: "release",
    source: {
      name: "Google",
      url: "https://blog.google/innovation-and-ai/models-and-research/gemini-models/gemini-4-argon/",
    },
  },
  {
    date: "2026-10-07",
    label: "GPT-6 in ChatGPT",
    detail: "OpenAI brought GPT-6 to every ChatGPT plan",
    kind: "release",
    source: { name: "OpenAI", url: "https://openai.com/index/gpt-6-for-everyone/" },
  },
  {
    date: "2026-11-09",
    label: "Claude Fable 5.2",
    detail: "Anthropic released Claude Fable 5.2 and Mythos 5.2",
    kind: "release",
    source: { name: "Anthropic", url: "https://www.anthropic.com/claude-fable-and-mythos-5-2" },
  },
];

const QUARTER_ENDS = [
  ["03-31", "Q1"],
  ["06-30", "Q2"],
  ["09-30", "Q3"],
  ["12-31", "Q4"],
] as const;

/**
 * Releases and calendar quarter ends that fall inside the days you have data for,
 * in date order. Calendar quarters only: a company's fiscal quarters can differ.
 */
export function yearEvents(daily: DayCount[], releases: YearEvent[] = worldEvents()): YearEvent[] {
  const days = daily.filter((day) => day.inYear).map((day) => day.date);
  if (days.length === 0) return [];
  const first = days.reduce((a, b) => (a < b ? a : b));
  const last = days.reduce((a, b) => (a > b ? a : b));
  const quarters: YearEvent[] = [];
  for (let year = Number(first.slice(0, 4)); year <= Number(last.slice(0, 4)); year += 1) {
    for (const [monthDay, name] of QUARTER_ENDS) {
      quarters.push({
        date: `${year}-${monthDay}`,
        label: `${name} ends`,
        detail: `End of ${name} ${year} (calendar quarter)`,
        kind: "quarter",
      });
    }
  }
  return [...releases, ...quarters]
    .filter((event) => event.date >= first && event.date <= last)
    .sort((a, b) => a.date.localeCompare(b.date) || (a.kind === "quarter" ? 1 : -1));
}

/** Releases plus the year's moments and farewells, as markers. */
export function worldEvents(): YearEvent[] {
  return [
    ...modelReleases,
    ...moments.map((moment) => ({
      date: moment.date,
      label: moment.label,
      detail: moment.detail,
      kind: moment.kind,
      source: moment.source,
    })),
  ];
}

export const MARKER_NOTE =
  "Lime pins are model releases, dated from each maker's own announcement. Teal pins are the year's moments and purple pins are retirements, each from the source listed here. Gray pins are calendar quarter ends (Mar 31, Jun 30, Sep 30, Dec 31). Your company's fiscal quarters may differ.";

/** Dig deeper rows: one per release, moment or farewell, with where its date came from. */
export function eventSourceRows(events: YearEvent[]): [string, string][] {
  return events
    .filter((event) => event.kind !== "quarter" && event.source)
    .map((event) => [
      `${shortDate(event.date)} · ${event.label}`,
      event.source ? sourceHost(event.source.url) : "",
    ]);
}

export function shortDate(date: string): string {
  const months = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];
  const [, month, day] = date.split("-");
  return `${months[Number(month) - 1] ?? ""} ${Number(day)}`;
}

/** "blog.google/…/gemini-3-5" from the full address, short enough for a sheet row. */
export function sourceHost(url: string): string {
  const [host = "", ...path] = url
    .replace(/^https:\/\/(www\.)?/, "")
    .split("/")
    .filter(Boolean);
  if (path.length === 0) return host;
  return path.length === 1 ? `${host}/${path[0]}` : `${host}/…/${path[path.length - 1]}`;
}
