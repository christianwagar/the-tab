import type { CostBasis, ParsedExport, TabEvent } from "../types";
import { headerIndex, normalizeHeader, parseCsv } from "./csv";
import { applyMaxMode, modelTier, toIso } from "../text";

/**
 * Cursor usage CSV. Columns vary. We look for a date, a model, token
 * columns, and Cost. Cost "-" (or "Included") is included usage:
 * costUsd stays null and nothing is priced at a list rate.
 * The CSV has no prompt text, so category and complexity are filled later.
 */
export function parseCursor(file: string, text: string): ParsedExport {
  const rows = parseCsv(text);
  if (rows.length < 2) {
    return { events: [], issues: [{ file, message: "This CSV has no usage rows." }] };
  }
  const headers = rows[0] ?? [];
  const dateCol = headerIndex(
    headers,
    (header) =>
      header === "date" ||
      header === "timestamp" ||
      header === "time" ||
      header.startsWith("date "),
  );
  if (dateCol < 0) {
    return {
      events: [],
      issues: [
        {
          file,
          message:
            "No date column in this CSV, so it was not read as Cursor usage. Export it again from the Cursor usage page with Export CSV.",
        },
      ],
    };
  }
  const modelCol = headerIndex(
    headers,
    (header) => header === "model" || header.endsWith(" model"),
  );
  const exactCost = headerIndex(headers, (header) => header === "cost");
  const costCol =
    exactCost >= 0
      ? exactCost
      : headerIndex(headers, (header) => header.startsWith("cost ") || header.includes("cost"));
  const maxCol = headerIndex(headers, (header) => header.includes("max mode"));
  const kindCol = headerIndex(headers, (header) => header === "kind" || header === "type");
  const totalCol = headerIndex(
    headers,
    (header) => header === "total tokens" || header === "total token",
  );
  const tokenCols = headers
    .map((header, index) => ({ index, header: normalizeHeader(header) }))
    .filter((entry) => entry.header.includes("token") && entry.index !== totalCol)
    .map((entry) => entry.index);

  const events: TabEvent[] = [];
  let skipped = 0;

  for (const row of rows.slice(1)) {
    const timestamp = toIso(row[dateCol]);
    if (!timestamp) {
      skipped += 1;
      continue;
    }
    const model = modelCol >= 0 ? blankToNull(row[modelCol]) : null;
    const kind = kindCol >= 0 ? (row[kindCol] ?? "").trim().toLowerCase() : "";
    if (kind === "refund" || kind === "error" || kind === "errored") continue;
    const maxMode = maxCol >= 0 ? isYes(row[maxCol]) : false;
    const tokens = readTokens(row, totalCol, tokenCols);
    const cost =
      costCol >= 0 ? readCost(row[costCol]) : { costUsd: null, costBasis: "unknown" as CostBasis };
    if (!model && tokens == null && cost.costUsd == null && cost.costBasis !== "included") {
      skipped += 1;
      continue;
    }
    events.push({
      source: "cursor",
      timestamp,
      model,
      modelTier: applyMaxMode(modelTier(model), maxMode),
      tokens,
      costUsd: cost.costUsd,
      costBasis: cost.costBasis,
      conversationId: null,
      category: "other",
      taskComplexity: "unknown",
      outcome: "unknown",
      title: "",
      prompt: "",
      promptChars: 0,
      role: "assistant",
    });
  }

  if (events.length === 0) {
    return {
      events: [],
      issues: [
        {
          file,
          message:
            skipped > 0
              ? "No usable rows in this Cursor CSV."
              : "No usage rows in this Cursor CSV.",
        },
      ],
    };
  }
  const issues = skipped
    ? [
        {
          file,
          message: `Skipped ${skipped} Cursor row${skipped === 1 ? "" : "s"} with no date or no usage.`,
        },
      ]
    : [];
  return { events, issues };
}

function readTokens(row: string[], totalCol: number, tokenCols: number[]): number | null {
  if (totalCol >= 0) {
    const total = numberOf(row[totalCol]);
    if (total != null) return total;
  }
  let sum = 0;
  let any = false;
  for (const index of tokenCols) {
    const value = numberOf(row[index]);
    if (value != null) {
      sum += value;
      any = true;
    }
  }
  return any ? sum : null;
}

export function readCost(raw: string | undefined): {
  costUsd: number | null;
  costBasis: CostBasis;
} {
  const value = (raw ?? "").trim();
  if (
    !value ||
    value === "-" ||
    value === "—" ||
    value === "–" ||
    /^included$/i.test(value) ||
    /^n\/a$/i.test(value)
  ) {
    return { costUsd: null, costBasis: value ? "included" : "unknown" };
  }
  const amount = numberOf(value);
  if (amount == null) return { costUsd: null, costBasis: "unknown" };
  return { costUsd: amount, costBasis: "metered" };
}

function numberOf(raw: string | undefined): number | null {
  if (raw == null) return null;
  const cleaned = raw.trim().replace(/[$,]/g, "");
  if (!cleaned || cleaned === "-" || cleaned === "—") return null;
  const value = Number(cleaned);
  return Number.isFinite(value) ? value : null;
}

function isYes(raw: string | undefined): boolean {
  const value = (raw ?? "").trim().toLowerCase();
  return value === "yes" || value === "true" || value === "1" || value === "y";
}

function blankToNull(raw: string | undefined): string | null {
  const value = (raw ?? "").trim();
  return value ? value : null;
}
