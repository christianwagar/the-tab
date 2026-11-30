/**
 * Public core for The Tab. This module and everything it exports must stay
 * free of DOM, document, and window so a future `npx @26w/tab` CLI can import it.
 * The browser app lives in src/ui and is the only place that touches the page.
 */
export { assumptions, type Assumptions } from "./assumptions";
export { exampleReport } from "./example";
export { buildReport, type BuildOptions } from "./metrics/report";
export { pickComparisons } from "./metrics/comparisons";
export { comparisonItems, type ComparisonItem } from "./data/comparisons";
export { parseExport, parseExports } from "./parse/index";
export type {
  CardId,
  Category,
  Comparison,
  CostBasis,
  DayCount,
  DeepSheet,
  MarkId,
  ModelHours,
  ModelTier,
  Outcome,
  ParsedExport,
  ParseIssue,
  PlanPrices,
  Role,
  SourceId,
  TabEvent,
  TabReport,
  TaskComplexity,
  ToolHours,
} from "./types";
