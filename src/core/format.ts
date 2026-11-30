const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_LONG = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export function esc(value: string): string {
  return value.replace(/[&<>"']/g, (ch) => {
    switch (ch) {
      case "&":
        return "&amp;";
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case '"':
        return "&quot;";
      default:
        return "&#39;";
    }
  });
}

export function monthShort(index: number): string {
  return MONTHS[index] ?? "";
}

export function monthLong(index: number): string {
  return MONTHS_LONG[index] ?? "";
}

export function monthLetter(index: number): string {
  return "JFMAMJJASOND"[index] ?? "";
}

/** "Oct 8" from a YYYY-MM-DD day key. Does not parse through Date. */
export function prettyDate(day: string): string {
  const parts = day.split("-");
  if (parts.length !== 3) return day;
  const month = Number(parts[1]);
  const date = Number(parts[2]);
  if (!month || !date) return day;
  return `${MONTHS[month - 1]} ${date}`;
}

export function formatHours(hours: number): string {
  if (!Number.isFinite(hours) || hours <= 0) return "0";
  if (hours >= 10) return String(Math.round(hours));
  const rounded = Math.round(hours * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

/**
 * A duration as a number and its unit. Under an hour it switches to minutes,
 * so a short year reads "2 minutes" instead of "0 hours".
 */
export function durationParts(hours: number): { value: string; unit: string } {
  if (Number.isFinite(hours) && hours > 0 && hours < 1) {
    const minutes = Math.max(1, Math.round(hours * 60));
    return { value: String(minutes), unit: minutes === 1 ? "minute" : "minutes" };
  }
  const value = formatHours(hours);
  return { value, unit: value === "1" ? "hour" : "hours" };
}

/** "2 minutes", "1 hour", "4.5 hours". */
export function formatDuration(hours: number): string {
  const { value, unit } = durationParts(hours);
  return `${value} ${unit}`;
}

/** "12m" under an hour, "4.5h" otherwise. For tight rows. */
export function shortDuration(hours: number): string {
  const { value, unit } = durationParts(hours);
  return `${value}${unit.startsWith("minute") ? "m" : "h"}`;
}

/** Label for the share card's time row: "Minutes with AI" under an hour. */
export function shareHoursLabel(hours: number): string {
  return durationParts(hours).unit.startsWith("minute") ? "Minutes with AI" : "Hours with AI";
}

/** "1 chat", "3 chats". Pass the plural noun; a trailing s is dropped for one. */
export function countOf(count: number, pluralNoun: string): string {
  const noun = count === 1 ? pluralNoun.replace(/s$/, "") : pluralNoun;
  return `${count.toLocaleString("en-US")} ${noun}`;
}

export function formatUsd(amount: number): string {
  if (!Number.isFinite(amount)) return "$0";
  const abs = Math.abs(amount);
  const sign = amount < 0 ? "-" : "";
  if (abs >= 100) return `${sign}$${Math.round(abs).toLocaleString("en-US")}`;
  return `${sign}$${abs.toFixed(2)}`;
}

export function formatTokens(tokens: number): string {
  if (tokens >= 1_000_000) {
    const millions = tokens / 1_000_000;
    const digits = millions >= 10 ? 0 : 1;
    return `${millions.toFixed(digits)} million`;
  }
  return Math.round(tokens).toLocaleString("en-US");
}

/** Local calendar day for a timestamp. Tests use noon UTC so the day is stable. */
export function dayKey(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function monthKey(iso: string): string {
  return dayKey(iso).slice(0, 7);
}

export function daysInYear(year: number): number {
  return isLeap(year) ? 366 : 365;
}

function isLeap(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function localDayKeyFromDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Integer percents that sum to 100. */
export function percentShares(counts: number[]): number[] {
  const total = counts.reduce((sum, count) => sum + count, 0);
  if (total <= 0) return counts.map(() => 0);
  const raw = counts.map((count) => (count / total) * 100);
  const floors = raw.map((value) => Math.floor(value));
  let left = 100 - floors.reduce((sum, value) => sum + value, 0);
  const order = raw
    .map((value, index) => ({ index, frac: value - (floors[index] ?? 0) }))
    .sort((a, b) => b.frac - a.frac);
  for (const item of order) {
    if (left <= 0) break;
    floors[item.index] = (floors[item.index] ?? 0) + 1;
    left -= 1;
  }
  return floors;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
