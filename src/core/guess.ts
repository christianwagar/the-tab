/**
 * Guess first, then see the real number.
 *
 * The guess stays in the browser. Only when someone presses "Add my guess anonymously"
 * does the page send `GuessShare`: the year, the guess, the real totals rounded, and which
 * tools. No id, no file contents, no exact time. The Worker checks the same rules again.
 */

export interface Guess {
  hours: number | null;
  chats: number | null;
}

export interface GuessShare {
  year: number;
  guessHours: number | null;
  actualHours: number;
  guessChats: number | null;
  actualChats: number;
  tools: string[];
}

export const GUESS_MAX = { hours: 10000, chats: 200000 } as const;

/** Tool ids the share may name. Anything else is dropped. */
export const SHARE_TOOLS = ["chatgpt", "claude", "claude-code", "cursor", "gemini"] as const;

/** Whole numbers under 10, then the nearest 10, so a total can't single anyone out. */
export function roundForShare(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return value < 10 ? Math.round(value) : Math.round(value / 10) * 10;
}

/** A typed guess as a whole number in range, or null when blank or nonsense. */
export function cleanGuess(value: unknown, max: number): number | null {
  if (value === null || value === undefined || value === "") return null;
  const number = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(number) || number < 0) return null;
  return Math.min(max, Math.round(number));
}

export function hasGuess(guess: Guess | null | undefined): guess is Guess {
  return Boolean(guess && (guess.hours !== null || guess.chats !== null));
}

/** What the opt-in button sends. Rounded here and again on the server. */
export function shareFrom(
  report: { year: number; hours: number; chats: number; tools: { id: string }[] },
  guess: Guess,
): GuessShare {
  return {
    year: report.year,
    guessHours: guess.hours === null ? null : roundForShare(guess.hours),
    actualHours: roundForShare(report.hours),
    guessChats: guess.chats === null ? null : roundForShare(guess.chats),
    actualChats: roundForShare(report.chats),
    tools: cleanTools(report.tools.map((tool) => tool.id)),
  };
}

function cleanTools(ids: unknown[]): string[] {
  const allowed = new Set<string>(SHARE_TOOLS);
  return [
    ...new Set(ids.filter((id): id is string => typeof id === "string" && allowed.has(id))),
  ].sort();
}

/** The server's check on a posted body. Returns null for anything it should refuse. */
export function parseShare(body: unknown, thisYear: number): GuessShare | null {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  const input = body as Record<string, unknown>;
  const year = Number(input.year);
  if (!Number.isInteger(year) || year < 2023 || year > thisYear) return null;
  const actualHours = cleanGuess(input.actualHours, GUESS_MAX.hours);
  const actualChats = cleanGuess(input.actualChats, GUESS_MAX.chats);
  if (actualHours === null || actualChats === null) return null;
  const guessHours = cleanGuess(input.guessHours, GUESS_MAX.hours);
  const guessChats = cleanGuess(input.guessChats, GUESS_MAX.chats);
  if (guessHours === null && guessChats === null) return null;
  const tools = Array.isArray(input.tools) ? cleanTools(input.tools.slice(0, 10)) : [];
  return {
    year,
    guessHours: guessHours === null ? null : roundForShare(guessHours),
    actualHours: roundForShare(actualHours),
    guessChats: guessChats === null ? null : roundForShare(guessChats),
    actualChats: roundForShare(actualChats),
    tools,
  };
}

/** One line for the reveal, e.g. "You guessed 120 hours. It was 212." */
export function revealLine(guessed: number, actual: number, unit: string): string {
  const fmt = (value: number) => Math.round(value).toLocaleString("en-US");
  if (actual <= 0) return `You guessed ${fmt(guessed)} ${unit}.`;
  const ratio = guessed > 0 ? actual / guessed : Infinity;
  const tail =
    ratio >= 1.5
      ? " More than you thought."
      : ratio <= 1 / 1.5
        ? " Less than you thought."
        : " Pretty close.";
  return `You guessed ${fmt(guessed)} ${unit}. It was ${fmt(actual)}.${tail}`;
}
