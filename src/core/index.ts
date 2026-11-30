/**
 * Public core for The Tab. This module and everything it exports must stay
 * free of DOM, document, and window. The CLI in packages/cli imports it.
 * The browser app lives in src/ui and is the only place that touches the page.
 */
export {
  TAB_SITE,
  TAB_URL_LIMIT,
  bundleJson,
  decodeTabFragment,
  encodeTabFragment,
  planHandoff,
  type TabFile,
  type TabLink,
} from "./bundle";
export { assumptions, type Assumptions } from "./assumptions";
export { exampleReport } from "./example";
export { buildReport, type BuildOptions } from "./metrics/report";
export { pickComparisons } from "./metrics/comparisons";
export { comparisonItems, type ComparisonItem } from "./data/comparisons";
export {
  chipsFor,
  detectExport,
  intakeFiles,
  type Detection,
  type Intake,
  type SourceChip,
  type SourceGuess,
} from "./parse/intake";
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
