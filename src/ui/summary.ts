import { esc } from "../core/format";
import { buildSummary, type SummaryCompare, type SummaryTile } from "../core/summary";
import type { TabReport } from "../core/types";
import { CARD_ORDER } from "./cards";
import { isoSvg } from "./iso";
import { markHtml } from "./marks";

/** The one-page view: every card's headline in a grid. Each tile opens its card. */
export function summaryHtml(report: TabReport): string {
  const summary = buildSummary(report);
  const guess = summary.guessLines.map((line) => `<p class="sum-guess">${esc(line)}</p>`).join("");
  const tiles = summary.tiles.map(tileHtml).join("");
  return `<div class="sum">
    <header class="sum-head">
      <div class="sum-lead">
        <p class="sum-kicker">Your ${summary.year} Tab${summary.example ? ` <span class="sum-pill">Example data</span>` : ""}</p>
        <h2 class="sum-hero"><span class="display sum-hours">${esc(summary.hours.value)}</span><span class="sum-hours-unit">${esc(summary.hours.unit)} with AI</span></h2>
        <p class="sum-note">${esc(summary.hoursNote)}</p>
        ${guess}
      </div>
      <div class="sum-actions">
        <button type="button" class="sum-btn primary" data-summary-save>Save image</button>
        <button type="button" class="sum-btn" data-summary-play>Play the cards</button>
        <p class="sum-status" aria-live="polite"></p>
      </div>
    </header>
    ${compareHtml(summary.compares)}
    <div class="sum-grid">${tiles}</div>
    <p class="sum-foot">Every number comes from ${summary.example ? "the example" : "your files"}. Where they had none, it says n/a. Tap a tile for its card.</p>
  </div>`;
}

/** Same box for the walk and every pop-culture line. Each one opens the hours card. */
function compareHtml(lines: SummaryCompare[]): string {
  if (lines.length === 0) return "";
  const hours = Math.max(0, CARD_ORDER.indexOf("hours"));
  const boxes = lines
    .map(
      (line) =>
        `<button type="button" class="compare-line" data-go="${hours}">${esc(line.sentence)}</button>`,
    )
    .join("");
  return `<div class="sum-compares">${boxes}</div>`;
}

function tileHtml(tile: SummaryTile): string {
  const index = Math.max(0, CARD_ORDER.indexOf(tile.card));
  const long = tile.value.length > 9 ? " is-long" : "";
  let visual = "";
  if (tile.months) {
    visual = tile.months.some((hours) => hours > 0)
      ? `<div class="sum-iso">${isoSvg(tile.months, 260, 120)}</div>`
      : "";
  } else if (tile.bars?.length) {
    visual = `<div class="sum-bars">${tile.bars
      .map(
        (bar) =>
          `<div class="sum-bar">${bar.mark ? markHtml(bar.mark) : ""}<span class="sum-bar-l">${esc(bar.label)}</span><span class="sum-bar-t">${esc(bar.text)}</span><span class="sum-bar-m"><i style="width:${Math.max(2, Math.min(100, bar.pct))}%;background:${bar.color}"></i></span></div>`,
      )
      .join("")}</div>`;
  }
  return `<button type="button" class="sum-tile" data-go="${index}" aria-label="${esc(`${tile.label}: ${tile.value} ${tile.unit}. Open its card.`)}">
    <span class="sum-label">${esc(tile.label)}</span>
    <span class="sum-value"><span class="display${long}">${esc(tile.value)}</span>${tile.unit ? `<span class="sum-unit">${esc(tile.unit)}</span>` : ""}</span>
    ${visual}
    ${tile.note ? `<span class="sum-tile-note">${esc(tile.note)}</span>` : ""}
    <span class="sum-open" aria-hidden="true">Open card →</span>
  </button>`;
}
