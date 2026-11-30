import type { Assumptions } from "../assumptions";
import { daysInYear, localDayKeyFromDate, monthShort } from "../format";
import { flight, journeys, type Journey, type JourneyStop } from "../data/journeys";
import type { DayCount } from "../types";

export function dominantYear(timestamps: string[], now = new Date()): number {
  const counts = new Map<number, number>();
  for (const iso of timestamps) {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) continue;
    const year = date.getFullYear();
    counts.set(year, (counts.get(year) ?? 0) + 1);
  }
  let best = now.getFullYear();
  let most = -1;
  for (const [year, count] of counts) {
    if (count > most) {
      best = year;
      most = count;
    }
  }
  return best;
}

export function yearDays(year: number, counts: Map<string, number>): DayCount[] {
  const days: DayCount[] = [];
  const cursor = new Date(year, 0, 1, 12, 0, 0, 0);
  const end = new Date(year, 11, 31, 12, 0, 0, 0);
  while (cursor <= end) {
    const date = localDayKeyFromDate(cursor);
    days.push({ date, count: counts.get(date) ?? 0, inYear: true });
    cursor.setDate(cursor.getDate() + 1);
  }
  if (days.length !== daysInYear(year) && days.length > daysInYear(year)) {
    return days.slice(0, daysInYear(year));
  }
  return days;
}

export function longestStreak(days: DayCount[]): { days: number; start: string; end: string } {
  let best = { days: 0, start: "", end: "" };
  let run = 0;
  let start = "";
  for (const day of days) {
    if (!day.inYear) continue;
    if (day.count > 0) {
      if (run === 0) start = day.date;
      run += 1;
      if (run > best.days) best = { days: run, start, end: day.date };
    } else {
      run = 0;
    }
  }
  return best;
}

export function currentStreak(
  days: DayCount[],
  options: { today: string; graceDays: number; yearIsCurrent: boolean },
): { days: number; start: string; end: string } {
  const inYear = days.filter((day) => day.inYear);
  if (!options.yearIsCurrent) {
    let endIndex = -1;
    for (let index = inYear.length - 1; index >= 0; index -= 1) {
      if ((inYear[index]?.count ?? 0) > 0) {
        endIndex = index;
        break;
      }
    }
    if (endIndex < 0) return { days: 0, start: "", end: "" };
    return runEndingAt(inYear, endIndex);
  }

  const todayIndex = inYear.findIndex((day) => day.date === options.today);
  if (todayIndex < 0) return { days: 0, start: "", end: "" };
  let index = todayIndex;
  let grace = options.graceDays;
  while (index >= 0 && (inYear[index]?.count ?? 0) === 0 && grace > 0) {
    index -= 1;
    grace -= 1;
  }
  if (index < 0 || (inYear[index]?.count ?? 0) === 0) return { days: 0, start: "", end: "" };
  return runEndingAt(inYear, index);
}

function runEndingAt(
  days: DayCount[],
  endIndex: number,
): { days: number; start: string; end: string } {
  let index = endIndex;
  while (index > 0 && (days[index - 1]?.count ?? 0) > 0) index -= 1;
  return {
    days: endIndex - index + 1,
    start: days[index]?.date ?? "",
    end: days[endIndex]?.date ?? "",
  };
}

export function quietStretch(
  days: DayCount[],
): { days: number; start: string; end: string } | null {
  const inYear = days.filter((day) => day.inYear);
  const first = inYear.findIndex((day) => day.count > 0);
  let last = -1;
  for (let index = inYear.length - 1; index >= 0; index -= 1) {
    if ((inYear[index]?.count ?? 0) > 0) {
      last = index;
      break;
    }
  }
  if (first < 0 || last < 0 || last - first < 2) return null;
  let best: { days: number; start: string; end: string } | null = null;
  let run = 0;
  let start = "";
  for (let index = first; index <= last; index += 1) {
    const day = inYear[index];
    if (!day) continue;
    if (day.count === 0) {
      if (run === 0) start = day.date;
      run += 1;
      if (!best || run > best.days) best = { days: run, start, end: day.date };
    } else {
      run = 0;
    }
  }
  return best && best.days > 0 ? best : null;
}

export function trendCallout(
  monthly: number[],
  config: Assumptions,
): { label: string; from: number | null } {
  const total = monthly.reduce((sum, hours) => sum + hours, 0);
  if (total <= 0) return { label: "No monthly pattern yet", from: null };
  const average = total / 12;
  const activeMonths = monthly.filter((hours) => hours > 0).length;
  if (activeMonths < 3) return { label: "Not enough months to call a trend", from: null };

  for (let index = 1; index < 12; index += 1) {
    const rest = monthly.slice(index);
    const restAverage = rest.reduce((sum, hours) => sum + hours, 0) / rest.length;
    if ((monthly[index] ?? 0) > average && restAverage > average * config.trendLift) {
      return { label: `Trending higher since ${monthShort(index)}`, from: index };
    }
  }

  for (let index = 1; index < 11; index += 1) {
    const rest = monthly.slice(index);
    const earlier = monthly.slice(0, index);
    const restAverage = rest.reduce((sum, hours) => sum + hours, 0) / rest.length;
    const earlyAverage = earlier.reduce((sum, hours) => sum + hours, 0) / earlier.length;
    if (earlyAverage > average && restAverage < average * 0.85 && (monthly[index] ?? 0) < average) {
      return { label: `Quieter since ${monthShort(index)}`, from: index };
    }
  }

  return { label: "Roughly steady through the year", from: null };
}

export function walkFromHours(hours: number, config: Assumptions, list: Journey[] = journeys) {
  const miles = Math.max(0, hours) * config.walkingMph;
  const journey = pickJourney(miles, list);
  const total = journey.miles;
  const beyond = miles >= total && hours > 0;
  const along = Math.min(miles, total);
  const fraction = total > 0 ? along / total : 0;
  const place = journey.stops ? nearestPlace(along, journey.stops) : null;
  const [low, high] = config.halfwayBand;
  const halfway = !beyond && fraction >= low && fraction <= high;
  const rounded = Math.round(miles);
  const roundedLabel = rounded.toLocaleString("en-US");
  const mileWord = rounded === 1 ? "mile" : "miles";
  const milesText = rounded === 0 && miles > 0 ? "Less than a mile" : `${roundedLabel} ${mileWord}`;
  const totalLabel = milesLabel(total);
  const city = (place ?? "").split(",")[0] || null;

  let sentence: string;
  let pin: string;
  let you: string;
  if (hours <= 0) {
    sentence = "No hours yet, so the walk has not started.";
    pin = `${journey.from} is still the start line.`;
    you = journey.from;
  } else if (miles < 15) {
    sentence = `That's a short walk. You would still be near ${journey.from}.`;
    pin = `${milesText}, of ${totalLabel} on the ${journey.label}.`;
    you = journey.from;
  } else if (beyond) {
    const times = Math.floor(miles / total);
    const extra = Math.round(miles - total);
    const extraWord = extra === 1 ? "mile" : "miles";
    if (times >= 2) {
      sentence = `That's like ${journey.done} ${times === 2 ? "twice" : `${times} times`}.`;
      pin = `${milesText} in all, at ${config.walkingMph} miles an hour.`;
    } else {
      sentence = `That's like ${journey.done}.`;
      pin =
        extra > 0
          ? `You would have finished, with about ${extra} ${extraWord} to spare.`
          : `You would have just made it to ${journey.to}.`;
    }
    you = journey.to;
  } else {
    sentence = `That's like ${journey.toward}.`;
    const percent = Math.round(fraction * 100);
    if (place) {
      pin = halfway
        ? `You would be halfway there, around ${place}.`
        : `You would be around ${place}. ${roundedLabel} ${mileWord} in, of ${totalLabel}.`;
    } else {
      pin = halfway
        ? `You would be halfway there, ${roundedLabel} of ${totalLabel}.`
        : `You would be ${percent}% of the way, ${roundedLabel} of ${totalLabel}.`;
    }
    you = city ?? `${percent}% in`;
  }

  return {
    miles,
    totalMiles: total,
    journeyId: journey.id,
    journey: journey.label,
    from: journey.from,
    to: journey.to,
    straight: journey.kind === "straight",
    place: hours <= 0 ? journey.from : beyond ? journey.to : (place ?? journey.label),
    fraction,
    beyond,
    sentence,
    pin,
    also: alsoLine(hours, miles, journey, list),
    source: journey.source?.name ?? null,
    youLabel: `You · ${you}`,
    milesLabel: milesText,
  };
}

/**
 * The journey whose length is closest to the miles walked, on a ratio scale.
 * Overshooting counts a little more than falling short, so the map more often
 * shows a walk in progress than one long finished.
 */
export function pickJourney(miles: number, list: Journey[] = journeys): Journey {
  const fallback = list[0];
  if (!fallback) throw new Error("No journeys to pick from.");
  if (miles <= 0) return fallback;
  let best = fallback;
  let bestScore = Infinity;
  for (const journey of list) {
    const ratio = Math.log(miles / journey.miles);
    const score = ratio > 0 ? ratio * 1.5 : -ratio;
    if (score < bestScore) {
      best = journey;
      bestScore = score;
    }
  }
  return best;
}

/** "Or the West Highland Way 6 times, or 34 flights from New York to LA." */
function alsoLine(hours: number, miles: number, picked: Journey, list: Journey[]): string | null {
  const parts: string[] = [];
  const other = list
    .filter((journey) => journey.id !== picked.id && miles >= journey.miles * 2)
    .sort((a, b) => b.miles - a.miles)[0];
  if (other) {
    const times = Math.floor(miles / other.miles);
    parts.push(`${other.again} ${times === 2 ? "twice" : `${times} times`}`);
  }
  const flights = Math.floor(hours / flight.hours);
  if (flights >= 2) parts.push(`${flights.toLocaleString("en-US")} ${flight.again}`);
  if (parts.length === 0) return null;
  return `Or ${parts.join(", or ")}.`;
}

function milesLabel(miles: number): string {
  return `${Math.round(miles).toLocaleString("en-US")} miles`;
}

function nearestPlace(miles: number, route: readonly JourneyStop[]): string {
  let best = route[0]?.place ?? "the road";
  let bestDistance = Infinity;
  for (const stop of route) {
    const distance = Math.abs(stop.miles - miles);
    if (distance < bestDistance) {
      best = stop.place;
      bestDistance = distance;
    }
  }
  return best;
}
