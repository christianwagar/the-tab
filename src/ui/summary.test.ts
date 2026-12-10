import { describe, expect, it } from "vitest";
import { esc } from "../core/format";
import { exampleReport } from "../core/example";
import { CARD_ORDER } from "./cards";
import { summaryHtml } from "./summary";

describe("summaryHtml", () => {
  it("renders the walk and every pop-culture line as the same boxed comparison", () => {
    const report = exampleReport();
    const html = summaryHtml(report);
    const hours = CARD_ORDER.indexOf("hours");
    const boxes = html.match(/class="compare-line"/g) ?? [];
    expect(boxes).toHaveLength(1 + report.comparisons.length);
    expect(html).toContain(esc(report.walk.sentence));
    for (const comparison of report.comparisons) {
      expect(html).toContain(esc(comparison.sentence));
    }
    expect(html).toContain(`data-go="${hours}"`);
    expect(report.comparisons.some((line) => line.sentence.includes("Odyssey"))).toBe(true);
  });
});
