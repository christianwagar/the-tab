/**
 * The opening of the story: the year in AI, month by month, with your own use
 * alongside it, before your Tab. Built from ./data/events.ts, ./data/moments.ts
 * and report fields only.
 */
import { modelReleases, shortDate, sourceHost } from "./data/events";
import { modelKey, momentsIn, weekCount, type Moment } from "./data/moments";
import { countOf, formatDuration, monthLong } from "./format";
import type { DeepSheet, TabReport } from "./types";

export type StoryCardId = "year" | "montage" | "memoriam";

type StoryInput = Pick<
  TabReport,
  "year" | "daily" | "activeDays" | "daysInYear" | "monthlyHours" | "chatNoun" | "models"
>;

export interface StoryItem {
  date: string;
  label: string;
  detail: string;
  kind: "release" | "moment" | "farewell";
  source: { name: string; url: string };
}

export interface StoryMonth {
  month: number;
  hours: number;
  /** Your hours from January through this month. */
  total: number;
  items: StoryItem[];
}

/** Launches, moments and farewells of one year, in date order. */
export function storyItems(year: number): StoryItem[] {
  const releases: StoryItem[] = modelReleases
    .filter((release) => release.date.startsWith(`${year}-`) && release.source)
    .map((release) => ({
      date: release.date,
      label: release.label,
      detail: release.detail,
      kind: "release",
      source: release.source ?? { name: "", url: "" },
    }));
  const rest: StoryItem[] = momentsIn(year).map((moment) => ({
    date: moment.date,
    label: moment.label,
    detail: moment.detail,
    kind: moment.kind,
    source: moment.source,
  }));
  return [...releases, ...rest].sort((a, b) => a.date.localeCompare(b.date));
}

export function storyMonths(input: Pick<StoryInput, "year" | "monthlyHours">): StoryMonth[] {
  const items = storyItems(input.year);
  let total = 0;
  return Array.from({ length: 12 }, (_, month) => {
    const hours = input.monthlyHours[month] ?? 0;
    total += hours;
    const key = `${input.year}-${String(month + 1).padStart(2, "0")}`;
    return { month, hours, total, items: items.filter((item) => item.date.startsWith(key)) };
  });
}

/** What the opening card counts: launches, moments and farewells on file for the year. */
export function yearCounts(year: number): { releases: number; moments: number; farewells: number } {
  const items = storyItems(year);
  return {
    releases: items.filter((item) => item.kind === "release").length,
    moments: items.filter((item) => item.kind === "moment").length,
    farewells: items.filter((item) => item.kind === "farewell").length,
  };
}

/** The moment whose week you were busiest in. Null when no moment week had any use. */
export function busiestMoment(
  input: Pick<StoryInput, "year" | "daily">,
): { item: StoryItem; count: number } | null {
  let best: { item: StoryItem; count: number } | null = null;
  for (const item of storyItems(input.year)) {
    if (item.kind === "release") continue;
    const count = weekCount(input.daily, item.date);
    if (count > 0 && (!best || count > best.count)) best = { item, count };
  }
  return best;
}

export interface Farewell {
  moment: Moment;
  /** Your hours with the models it retired, when your files name one. Null when they don't. */
  yours: number | null;
}

export function farewells(input: Pick<StoryInput, "year" | "models">): Farewell[] {
  const mine = new Map(input.models.map((model) => [modelKey(model.name), model.hours]));
  return momentsIn(input.year)
    .filter((moment) => moment.kind === "farewell")
    .map((moment) => {
      const hours = (moment.models ?? [])
        .map((name) => mine.get(modelKey(name)) ?? 0)
        .reduce((sum, value) => sum + value, 0);
      return { moment, yours: hours > 0 ? hours : null };
    });
}

/** A pull and a return told as one story, like Fable 5 in June. Null when the year has none. */
export function comeback(year: number): { name: string; gone: string; back: string } | null {
  const sagas = new Map<string, Moment[]>();
  for (const moment of momentsIn(year)) {
    if (moment.saga) sagas.set(moment.saga, [...(sagas.get(moment.saga) ?? []), moment]);
  }
  for (const [name, pair] of sagas) {
    const [gone, back] = pair;
    if (pair.length === 2 && gone && back) {
      return { name, gone: gone.date, back: back.date };
    }
  }
  return null;
}

const SOURCE_NOTE =
  "Every date is from the page listed: the maker's own announcement where there is one, otherwise major press. Nothing here is guessed.";

function sourceRows(
  items: { date: string; label: string; source: { url: string } }[],
): [string, string][] {
  return items.map((item) => [
    `${shortDate(item.date)} · ${item.label}`,
    sourceHost(item.source.url),
  ]);
}

export function storyDeep(input: StoryInput): Record<StoryCardId, DeepSheet> {
  const counts = yearCounts(input.year);
  const months = storyMonths(input);
  const busiest = busiestMoment(input);
  const gone = farewells(input);
  const peak = months.reduce((top, month) => (month.hours > top.hours ? month : top), months[0]);
  return {
    year: {
      q: "Context before the receipt",
      title: `${input.year} in AI`,
      rows: [
        ["Model launches on file", String(counts.releases)],
        ["Big moments", String(counts.moments)],
        ["Retirements", String(counts.farewells)],
        ["Your active days", `${input.activeDays} of ${input.daysInYear}`],
      ],
      note: `The launches, moments and retirements are the same for everyone. Your days come from your files. ${SOURCE_NOTE}`,
      fn: "",
    },
    montage: {
      q: "How busy the year was, next to how busy you were",
      title: "The year in review",
      rows: [
        ...(peak && peak.hours > 0
          ? ([
              ["Your biggest month", `${monthLong(peak.month)}, ${formatDuration(peak.hours)}`],
            ] as [string, string][])
          : []),
        ...(busiest
          ? ([
              [
                "Your busiest moment week",
                `${countOf(busiest.count, input.chatNoun)}, week of ${shortDate(busiest.item.date)}`,
              ],
            ] as [string, string][])
          : []),
        ...sourceRows(storyItems(input.year)),
      ],
      note: `Hours per month and the running total are yours. A "week" is Monday to Sunday around the date. ${SOURCE_NOTE}`,
      fn: "",
    },
    memoriam: {
      q: "What the year retired",
      title: "In memoriam",
      rows: sourceRows(gone.map((entry) => entry.moment)),
      note: `Retirement dates are from each maker's own page. "You spent" appears only when your files name that exact model. ${SOURCE_NOTE}`,
      fn: "",
    },
  };
}
