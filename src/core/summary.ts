import { countOf, durationParts, formatDuration, shortDuration } from "./format";
import { hasGuess, revealLine } from "./guess";
import type { CardId, MarkId, TabReport } from "./types";

/** One row of a small bar list on a summary tile. `pct` is the bar's length, 0 to 100. */
export interface SummaryBar {
  label: string;
  text: string;
  pct: number;
  color: string;
  mark?: MarkId;
}

/** A boxed "that's like" line on the summary. The walk, then the pop-culture picks. */
export interface SummaryCompare {
  id: string;
  sentence: string;
}

/** One tile of the one-page summary. Every value comes from the report, never a filler number. */
export interface SummaryTile {
  /** The story card this tile opens. */
  card: CardId;
  label: string;
  value: string;
  unit: string;
  note: string;
  bars?: SummaryBar[];
  /** Hours per month, for the small 3D year. */
  months?: number[];
}

export interface Summary {
  year: number;
  example: boolean;
  hours: { value: string; unit: string };
  /** "186 of 365 days · 35 min a day" */
  hoursNote: string;
  /** Guess vs. real lines, only when they guessed before playing. */
  guessLines: string[];
  /** Walk first, then each pop-culture comparison. Empty when the report has none. */
  compares: SummaryCompare[];
  tiles: SummaryTile[];
}

const NA = "n/a";

/** The whole year on one page: what the CEO reads in ten seconds. Built only from report fields. */
export function buildSummary(report: TabReport): Summary {
  const guess = report.guess;
  const guessLines =
    !report.example && hasGuess(guess)
      ? [
          guess.hours !== null ? revealLine(guess.hours, report.hours, "hours") : "",
          guess.chats !== null ? revealLine(guess.chats, report.chats, report.chatNoun) : "",
        ].filter(Boolean)
      : [];
  return {
    year: report.year,
    example: report.example,
    hours: durationParts(report.hours),
    hoursNote: `${report.activeDays} of ${report.daysInYear} days · ${report.avgMinutesPerDay} min a day`,
    guessLines,
    compares: summaryCompares(report),
    tiles: [
      stackTile(report),
      activityTile(report),
      yearTile(report),
      personaTile(report),
      modelTile(report),
      outcomeTile(report),
      costTile(report),
      rightTile(report),
    ],
  };
}

/** Sentences already written on the report. Nothing new is invented here. */
function summaryCompares(report: TabReport): SummaryCompare[] {
  const lines: SummaryCompare[] = [];
  if (report.walk.sentence) lines.push({ id: "walk", sentence: report.walk.sentence });
  for (const comparison of report.comparisons) {
    lines.push({ id: comparison.id, sentence: comparison.sentence });
  }
  return lines;
}

function stackTile(report: TabReport): SummaryTile {
  const tools = report.tools.filter((tool) => tool.hours > 0);
  const max = Math.max(...tools.map((tool) => tool.hours), 0);
  const top = tools[0];
  const share = top && report.hours > 0 ? Math.round((top.hours / report.hours) * 100) : 0;
  return {
    card: "welcome",
    label: "Your AI stack",
    value: String(tools.length),
    unit: tools.length === 1 ? "tool" : "tools",
    note: top ? `${top.name} is ${share}% of your time` : "No tools in these files",
    bars: tools.slice(0, 4).map((tool) => ({
      label: tool.name,
      text: shortDuration(tool.hours),
      pct: max > 0 ? Math.round((tool.hours / max) * 100) : 0,
      color: tool.color,
      mark: tool.mark,
    })),
  };
}

function activityTile(report: TabReport): SummaryTile {
  return {
    card: "activity",
    label: "Day by day",
    value: report.chats.toLocaleString("en-US"),
    unit: report.chatNoun,
    note: `Longest streak ${countOf(report.longestStreak.days, "days")} · busiest day ${countOf(report.busiest.count, report.busiest.unit)}`,
  };
}

function yearTile(report: TabReport): SummaryTile {
  const months = report.monthlyHours.slice(0, 12);
  const any = months.some((hours) => hours > 0);
  return {
    card: "skyline",
    label: "Your year in 3D",
    value: any ? report.trendDetail.peakLabel : NA,
    unit: any ? "was your biggest month" : "no hours by month",
    note: any
      ? `${formatDuration(report.trendDetail.peakHours)} that month · ${report.trendLabel}`
      : "",
    months,
  };
}

function personaTile(report: TabReport): SummaryTile {
  const mix = report.categories
    .filter((category) => category.pct > 0)
    .slice(0, 3)
    .map((category) => `${category.label} ${category.pct}%`)
    .join(" · ");
  return {
    card: "persona",
    label: "AI personality",
    value: report.personality.name,
    unit: "",
    note: mix || "No categories yet",
  };
}

function modelTile(report: TabReport): SummaryTile {
  const top = report.models[0];
  const max = top?.hours ?? 0;
  return {
    card: "models",
    label: "Top model",
    value: top ? top.name : NA,
    unit: "",
    note: top ? `${formatDuration(top.hours)} · ranked by time` : "No model named in these files",
    bars: report.models.slice(0, 3).map((model, index) => ({
      label: model.name,
      text: shortDuration(model.hours),
      pct: max > 0 ? Math.round((model.hours / max) * 100) : 0,
      color: ["#d9f0a3", "#7ad151", "#22a884"][index] ?? "#2a788e",
      mark: model.mark,
    })),
  };
}

function outcomeTile(report: TabReport): SummaryTile {
  const funnel = report.funnel;
  if (!funnel.available || funnel.started <= 0) {
    return {
      card: "value",
      label: "Output vs outcome",
      value: NA,
      unit: "",
      note: "No conversations to score",
    };
  }
  const pct = (count: number) => Math.round((count / funnel.started) * 100);
  return {
    card: "value",
    label: "Output vs outcome",
    value: `${pct(funnel.useful)}%`,
    unit: `of ${report.chatNoun} ended useful`,
    note: `${funnel.reaskPct}% were a re-ask`,
    bars: [
      {
        label: "Started",
        text: funnel.started.toLocaleString("en-US"),
        pct: 100,
        color: "#414487",
      },
      {
        label: "Finished",
        text: funnel.finished.toLocaleString("en-US"),
        pct: pct(funnel.finished),
        color: "#22a884",
      },
      {
        label: "Useful",
        text: funnel.useful.toLocaleString("en-US"),
        pct: pct(funnel.useful),
        color: "#d9f0a3",
      },
    ],
  };
}

function costTile(report: TabReport): SummaryTile {
  return {
    card: "value",
    label: "Cost per useful outcome",
    value: report.costPerUseful ?? NA,
    unit: report.costPerUseful ? "each" : "",
    note: report.costPerUseful
      ? report.totalSpendLabel
        ? `${report.totalSpendLabel} in the files and plan prices`
        : ""
      : "Add a plan price to see cost",
  };
}

function rightTile(report: TabReport): SummaryTile {
  const right = report.right;
  if (!right.available) {
    return {
      card: "right",
      label: "Right model for the job",
      value: NA,
      unit: "",
      note: "No premium model was named",
    };
  }
  return {
    card: "right",
    label: "Right model for the job",
    value: `${right.pct}%`,
    unit: right.lede.replace(/\.$/, "").replace(/^of your /, "of "),
    note: right.savings
      ? `${right.savings} back if right-sized. ${right.savingsNote}`
      : right.premiumLabel,
  };
}
