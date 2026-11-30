import type { Assumptions } from "../assumptions";
import { comparisonItems, type ComparisonItem } from "../data/comparisons";
import { formatHours } from "../format";
import type { Comparison } from "../types";

/**
 * Pick the comparisons that read best for this many hours, best first.
 * A well-known item whose count lands near a whole number inside the sweet spot
 * ranks highest, and an item from the tab's own year gets a nudge. No kind
 * (movie, album, space...) takes more than comparisonMaxPerKind of the slots.
 */
export function pickComparisons(
  hours: number,
  year: number,
  config: Assumptions,
  items: ComparisonItem[] = comparisonItems,
): Comparison[] {
  if (!Number.isFinite(hours) || hours <= 0) return [];
  const [min, max] = config.comparisonTimes;
  const [sweetLow, sweetHigh] = config.comparisonSweetSpot;
  const scored = items
    .map((item) => {
      const times = (hours * 60) / item.minutes;
      const shown = roundTimes(times);
      const whole = 1 - Math.min(1, Math.abs(times - Math.round(times)) * 2);
      const sweet =
        times >= sweetLow && times <= sweetHigh ? 2 : -Math.abs(Math.log10(times / sweetHigh));
      const fresh = item.year === year ? 1 : 0;
      return { item, times, shown, score: item.fame + sweet + whole + fresh };
    })
    .filter((entry) => entry.times >= min && entry.times <= max)
    .sort((a, b) => b.score - a.score || a.item.id.localeCompare(b.item.id));

  const picked: typeof scored = [];
  const perKind = new Map<string, number>();
  for (const entry of scored) {
    const count = perKind.get(entry.item.kind) ?? 0;
    if (count >= config.comparisonMaxPerKind) continue;
    perKind.set(entry.item.kind, count + 1);
    picked.push(entry);
    if (picked.length === config.comparisonCount) break;
  }

  return picked.map(({ item, shown }) => {
    const about = item.approx ? "about " : "";
    return {
      id: item.id,
      label: item.label,
      times: shown,
      sentence: `That's like ${item.phrase} ${about}${timesWord(shown)}.`,
      math: `${formatHours(hours)} h ÷ ${formatRuntime(item.minutes)} = ${about}${shown}`,
      source: item.source.name,
    };
  });
}

function timesWord(times: number): string {
  if (times === 1) return "once";
  if (times === 2) return "twice";
  return `${times} times`;
}

/** Whole numbers from 10 up, one decimal below that. */
function roundTimes(times: number): number {
  return times >= 10 ? Math.round(times) : Math.round(times * 10) / 10;
}

/** 172 → "2 h 52 m", 47.05 → "47 m 3 s", 11718 → "195 h 18 m". */
export function formatRuntime(minutes: number): string {
  if (minutes < 60) {
    const whole = Math.floor(minutes);
    const seconds = Math.round((minutes - whole) * 60);
    return seconds ? `${whole} m ${seconds} s` : `${whole} m`;
  }
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes - h * 60);
  return m ? `${h} h ${m} m` : `${h} h`;
}
