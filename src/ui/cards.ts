import { hasGuess, revealLine } from "../core/guess";
import {
  countOf,
  durationParts,
  esc,
  formatDuration,
  localDayKeyFromDate,
  monthLetter,
  monthShort,
  shareHoursLabel,
  shortDuration,
} from "../core/format";
import type { CardId, DayCount, TabReport } from "../core/types";
import { journeys } from "../core/data/journeys";
import { geoFrames } from "./geo-frames";
import { markHtml } from "./marks";
import { shortDate, yearEvents } from "../core/data/events";
import { weekCount } from "../core/data/moments";
import {
  busiestMoment,
  comeback,
  farewells,
  storyItems,
  storyMonths,
  yearCounts,
  type StoryItem,
} from "../core/story";

/** The 2026 story first, then the reveal of your Tab, then the cards that itemize it. */
export const CARD_ORDER: CardId[] = [
  "year",
  "skyline",
  "trend",
  "activity",
  "montage",
  "memoriam",
  "welcome",
  "hours",
  "persona",
  "models",
  "value",
  "right",
  "next",
  "share",
];

export const CARD_CAPS = [
  "01 The year in AI",
  "02 Year in 3D",
  "03 Month by month",
  "04 Day by day",
  "05 The year in review",
  "06 In memoriam",
  "07 Your Tab",
  "08 Hours + walk",
  "09 AI personality",
  "10 Top models",
  "11 Value check",
  "12 Right model",
  "13 Next year",
  "14 Share card",
];

const VIRIDIS = ["#440154", "#414487", "#2a788e", "#22a884", "#7ad151", "#c2e66b", "#d9f0a3"];

export function cardArticle(report: TabReport, id: CardId, active: boolean, play = 0): string {
  return `<article class="card${active ? " on" : ""}" data-card="${id}">${exampleTag(report)}${cardBody(report, id, play)}</article>`;
}

function exampleTag(report: TabReport): string {
  if (!report.example) return "";
  return `<div class="example-tag">Example data</div>`;
}

function cardBody(report: TabReport, id: CardId, play: number): string {
  switch (id) {
    case "year":
      return yearOpener(report);
    case "montage":
      return montage(report);
    case "memoriam":
      return memoriam(report);
    case "welcome":
      return welcome(report);
    case "hours":
      return hours(report, play);
    case "activity":
      return activity(report);
    case "skyline":
      return skyline(report);
    case "trend":
      return trend(report);
    case "persona":
      return persona(report);
    case "models":
      return models(report);
    case "value":
      return value(report);
    case "right":
      return right(report);
    case "next":
      return next(report);
    case "share":
      return share(report);
  }
}

/** Card 1: the year everyone lived through, before the one that was yours. */
function yearOpener(report: TabReport): string {
  const counts = yearCounts(report.year);
  const items = storyItems(report.year);
  const you =
    report.activeDays > 0
      ? `<p class="year-you">You were there for <strong>${countOf(report.activeDays, "days")}</strong> of it.</p>`
      : "";
  if (items.length === 0) {
    return `<div class="card-body year-body">
    <div>
      <p class="eyebrow">Before your Tab</p>
      <h2 class="display year-title">${report.year}<br>in AI</h2>
    </div>
    <p class="year-sub">We don't have this year's launches and moments on file yet. Your Tab still adds up the same.</p>
    ${you}
  </div>`;
  }
  const stat = (value: number, label: string, kind: string) =>
    `<div class="year-stat panel ${kind}"><span class="display">${value}</span><span class="k">${label}</span></div>`;
  const headline = items
    .filter((item) => item.kind === "moment")
    .slice(0, 4)
    .map(
      (item) =>
        `<li class="${item.kind}"><span>${esc(shortDate(item.date))}</span>${esc(item.label)}</li>`,
    )
    .join("");
  return `<div class="card-body year-body">
    <div>
      <p class="eyebrow">Before your Tab</p>
      <h2 class="display year-title">${report.year}<br>in AI</h2>
      <p class="year-sub">What a year.</p>
    </div>
    <div class="year-stats">
      ${stat(counts.releases, counts.releases === 1 ? "launch" : "launches", "release")}
      ${stat(counts.moments, counts.moments === 1 ? "moment" : "moments", "moment")}
      ${stat(counts.farewells, counts.farewells === 1 ? "retirement" : "retirements", "farewell")}
    </div>
    ${headline ? `<ul class="year-list fill">${headline}</ul>` : `<div class="fill"></div>`}
    ${you}
    <p class="fine">Every date has its source in Dig deeper.</p>
  </div>`;
}

/** Card 5: the year flashes by month by month, with your hours adding up beside it. */
function montage(report: TabReport): string {
  const months = storyMonths(report);
  const yearTotal = months[months.length - 1]?.total ?? 0;
  const rows = months
    .map((month, at) => {
      const items = month.items;
      const shown = items
        .slice(0, 2)
        .map((item) => `<span class="mt-item ${item.kind}">${esc(item.label)}</span>`)
        .join("");
      const more = items.length > 2 ? `<span class="mt-more">+${items.length - 2}</span>` : "";
      const pct = yearTotal > 0 ? Math.round((month.total / yearTotal) * 100) : 0;
      return `<li class="mt-row" style="--i:${at}">
        <span class="mt-month">${esc(monthShort(month.month))}</span>
        <span class="mt-items">${shown || `<span class="mt-quiet">quiet</span>`}${more}</span>
        <span class="mt-you"><span class="mt-hrs">${month.hours > 0 ? esc(shortDuration(month.hours)) : "–"}</span><span class="mt-meter"><i style="width:${pct}%"></i></span></span>
      </li>`;
    })
    .join("");
  const busiest = busiestMoment(report);
  const line = busiest
    ? `<p class="mt-best panel">Your busiest moment: <strong>${esc(countOf(busiest.count, report.chatNoun))}</strong> the week of ${esc(momentPhrase(busiest.item))}.</p>`
    : "";
  return `<div class="card-body mt-body">
    <div>
      <p class="eyebrow">The year in review</p>
      <h2 class="display mt-title">How it went down</h2>
    </div>
    <div class="mt-head"><span>Month</span><span>What happened</span><span>You, adding up</span></div>
    <ol class="mt-list fill">${rows}</ol>
    ${line}
    <p class="mt-total">${yearTotal > 0 ? `${esc(formatDuration(yearTotal))} by December 31.` : "Your hours show up here once your files have some."}</p>
  </div>`;
}

/** "Jun 12 (Fable 5 pulled)": the date, with the moment's own label. */
function momentPhrase(item: StoryItem): string {
  return `${shortDate(item.date)} (${item.label})`;
}

/** Card 6: what the year retired, with your time with it when your files name it. */
function memoriam(report: TabReport): string {
  const gone = farewells(report);
  const back = comeback(report.year);
  const rows = gone
    .map(({ moment, yours }) => {
      const names = (moment.models ?? [moment.label]).join(" · ");
      const mine =
        yours !== null
          ? `<span class="rip-you">You spent ${esc(formatDuration(yours))} with it</span>`
          : "";
      return `<li class="rip-row"><span class="rip-date">${esc(shortDate(moment.date))}</span><span class="rip-name">${esc(names)}</span><span class="rip-from">${moment.from ? `Retired from ${esc(moment.from)}` : ""}</span>${mine}</li>`;
    })
    .join("");
  const saga = back
    ? `<p class="rip-back panel">And ${esc(back.name)}: pulled ${esc(shortDate(back.gone))}, back ${esc(shortDate(back.back))}. Some of them come back.</p>`
    : "";
  return `<div class="card-body rip-body">
    <div>
      <p class="eyebrow">In memoriam</p>
      <h2 class="display rip-title">Gone, not<br>forgotten</h2>
    </div>
    ${rows ? `<ol class="rip-list fill">${rows}</ol>` : `<p class="year-sub fill">No retirements on file for ${report.year}.</p>`}
    ${saga}
  </div>`;
}

function welcome(report: TabReport): string {
  const max = Math.max(...report.tools.map((tool) => tool.hours), 1);
  const rows = report.tools.length
    ? report.tools
        .map(
          (tool) =>
            `<div class="stack-row panel">${markHtml(tool.mark)}<div class="name">${esc(tool.name)}</div><div class="hrs">${esc(formatDuration(tool.hours))}</div><div class="meter"><span style="width:${Math.round((tool.hours / max) * 100)}%;background:${tool.color}"></span></div></div>`,
        )
        .join("")
    : `<p class="fine">No tools in this file yet.</p>`;
  const parts = durationParts(report.hours);
  return `<div class="card-body">
    <div>
      <p class="welcome-kicker">Your ${report.year} Tab</p>
      <div class="display welcome-hours">${esc(parts.value)}</div>
      <div class="hours-unit">${esc(parts.unit)}</div>
    </div>
    <p class="welcome-tag">Finding value in the volume.</p>
    ${guessReveal(report) || `<p class="welcome-sub">This is the short version. Dig deeper has the extra detail.</p>`}
    <div class="fill">
      <div class="stack-label">Your AI stack</div>
      <div class="stack-rows">${rows}</div>
    </div>
  </div>`;
}

/** Guess vs. real, when they guessed before playing. The share button is opt-in. */
function guessReveal(report: TabReport): string {
  const guess = report.guess;
  if (report.example || !hasGuess(guess)) return "";
  const lines = [
    guess.hours !== null ? revealLine(guess.hours, report.hours, "hours") : "",
    guess.chats !== null ? revealLine(guess.chats, report.chats, report.chatNoun) : "",
  ]
    .filter(Boolean)
    .map((line) => `<p>${esc(line)}</p>`)
    .join("");
  return `<div class="guess-reveal panel">
      ${lines}
      <button type="button" class="guess-share" data-guess-share>Add my guess anonymously</button>
      <p class="fine guess-fine">Sends only your guess, these totals rounded to 10, the year and which tools. Nothing else.</p>
    </div>`;
}

/** One comparison per play, so a replay shows the next one. */
function comparisonLine(report: TabReport, play: number): string {
  if (report.comparisons.length === 0) return "";
  const comparison = report.comparisons[play % report.comparisons.length];
  return `<p class="hours-like">${esc(comparison.sentence)}</p>`;
}

function hours(report: TabReport, play: number): string {
  return `<div class="card-body">
    <div>
      <p class="eyebrow">Your year with AI</p>
      <div class="display hours-num">${esc(durationParts(report.hours).value)}</div>
      <div class="hours-unit">${durationParts(report.hours).unit} with AI</div>
      ${comparisonLine(report, play)}
    </div>
    <div class="fill"><div class="panel route-panel">${routeMap(report)}</div></div>
    <div class="walk">
      <p>${esc(report.walk.sentence)}</p>
      <p class="pin">${esc(report.walk.pin)}</p>
      ${report.walk.also ? `<p class="pin also">${esc(report.walk.also)}</p>` : ""}
    </div>
  </div>`;
}

function activity(report: TabReport): string {
  const max = Math.max(...report.tools.map((tool) => tool.hours), 1);
  const bars = report.tools
    .map(
      (tool) =>
        `<div class="tool-row">${markHtml(tool.mark)}<div class="tn">${esc(tool.name)}</div><div class="meter"><span style="width:${Math.round((tool.hours / max) * 100)}%;background:${tool.color}"></span></div><div class="th">${esc(shortDuration(tool.hours))}</div></div>`,
    )
    .join("");
  return `<div class="card-body">
    <div>
      <p class="eyebrow">Day by day</p>
      <h2 class="display activity-title">${report.chats.toLocaleString("en-US")} ${esc(report.chatNoun)}<br><span>in ${report.year}</span></h2>
    </div>
    ${heatmap(report)}
    <div class="stat-row">
      <div class="stat panel"><div class="k">Busiest day</div><div class="v">${report.busiest.count}</div><div class="u">${esc(report.busiest.unit)}</div></div>
      <div class="stat panel"><div class="k">Longest streak</div><div class="v">${report.longestStreak.days}</div><div class="u">days</div></div>
      <div class="stat panel"><div class="k">Current streak</div><div class="v">${report.currentStreak.days}</div><div class="u">days</div></div>
    </div>
    <div class="fill">${bars ? `<div class="tool-bars panel">${bars}</div>` : ""}</div>
  </div>`;
}

const SKY_CELL = 6.6;
const SKY_HEIGHT = 120;
const SKY_LEGEND = ["#21262d", "#440154", "#414487", "#2a788e", "#22a884", "#7ad151", "#d9f0a3"];

/** The year as a 3D skyline. src/ui/skyline.ts makes it turn, zoom and answer taps. */
function skyline(report: TabReport): string {
  const legend = SKY_LEGEND.map((color) => `<i style="background:${color}"></i>`).join("");
  return `<div class="card-body">
    <div>
      <p class="eyebrow">Your year in 3D</p>
      <h2 class="display sky-title">Taller and brighter<br>means more.</h2>
    </div>
    ${skylineScene(report)}
    ${skylineMarkers(report)}
    <div class="sky-read panel" data-sky-read aria-live="polite">
      <span class="sky-hint">Drag to turn. Pinch or scroll to zoom. Tap a day or a marker.</span>
    </div>
    <div class="hm-legend sky-legend"><span>Less</span>${legend}<span>More</span><span class="sky-key"><i class="rel"></i>Launch<i class="mom"></i>Moment<i class="bye"></i>Retired<i class="qtr"></i>Quarter</span></div>
  </div>`;
}

/** Chips under the chart, one per marker, in date order. Tapping one finds its pin. */
function skylineMarkers(report: TabReport): string {
  const events = yearEvents(report.daily);
  if (events.length === 0) return "";
  const chips = events
    .map((event, at) => {
      const date = new Date(`${event.date}T12:00:00`).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      });
      const week =
        event.kind === "quarter" ? "" : ` data-week="${weekCount(report.daily, event.date)}"`;
      return `<button type="button" class="sky-chip ${event.kind}" data-sky-event="${at}" data-day="${esc(event.date)}" data-detail="${esc(event.detail)}"${week}><span>${esc(date)}</span>${esc(event.label)}</button>`;
    })
    .join("");
  return `<div class="sky-chips" data-sky-chips role="group" aria-label="What happened in AI this year">${chips}</div>`;
}

function skylineScene(report: TabReport): string {
  const cells = padYear(report.daily);
  const weeks = Math.max(1, Math.ceil(cells.length / 7));
  const max = Math.max(1, ...cells.map((day) => (day.inYear ? day.count : 0)));
  const size = (SKY_CELL - 1.1).toFixed(2);
  const bars = cells
    .map((day, cellIndex) => {
      if (!day.inYear) return "";
      const left = (Math.floor(cellIndex / 7) * SKY_CELL).toFixed(2);
      const top = ((cellIndex % 7) * SKY_CELL).toFixed(2);
      const color = levelColor(day.count);
      const height = day.count > 0 ? Math.max(2, (day.count / max) * SKY_HEIGHT) : 0.6;
      const h = height.toFixed(1);
      const walls =
        day.count > 0
          ? `<i class="sky-w n" style="height:${h}px;background:${shade(color, 0.62)}"></i><i class="sky-w s" style="height:${h}px;background:${shade(color, 0.62)}"></i><i class="sky-w w" style="width:${h}px;background:${shade(color, 0.45)}"></i><i class="sky-w e" style="width:${h}px;background:${shade(color, 0.45)}"></i>`
          : "";
      return `<div class="sky-bar" data-day="${esc(day.date)}" data-count="${day.count}" style="left:${left}px;top:${top}px;width:${size}px;height:${size}px"><i class="sky-top" style="transform:translateZ(${h}px);background:${color}"></i>${walls}</div>`;
    })
    .join("");
  const where = new Map(cells.map((day, cellIndex) => [day.date, cellIndex]));
  const pins = yearEvents(report.daily)
    .map((event, at) => {
      const cellIndex = where.get(event.date);
      if (cellIndex === undefined) return "";
      const x = (Math.floor(cellIndex / 7) * SKY_CELL + SKY_CELL / 2).toFixed(2);
      const y = ((cellIndex % 7) * SKY_CELL + SKY_CELL / 2).toFixed(2);
      return `<div class="sky-pin ${event.kind}" data-sky-pin="${at}" style="left:${x}px;top:${y}px"><i></i><i></i><b></b></div>`;
    })
    .join("");
  const width = weeks * SKY_CELL;
  const depth = 7 * SKY_CELL;
  return `<div class="sky-stage" data-sky data-noun="${esc(report.chatNoun)}" role="group" aria-label="Your year in 3D. One bar per day. Taller and brighter means more ${esc(report.chatNoun)}.">
    <div class="sky-plane" style="width:${width.toFixed(1)}px;height:${depth.toFixed(1)}px;margin:${(-depth / 2).toFixed(1)}px 0 0 ${(-width / 2).toFixed(1)}px">${bars}${pins}</div>
    <button type="button" class="sky-reset" data-sky-reset>Reset view</button>
  </div>`;
}

/** Darken a #rrggbb color for the sides of a bar. */
function shade(hex: string, factor: number): string {
  const value = Number.parseInt(hex.slice(1), 16);
  const channel = (shift: number) => Math.round(((value >> shift) & 255) * factor);
  return `rgb(${channel(16)},${channel(8)},${channel(0)})`;
}

function trend(report: TabReport): string {
  return `<div class="card-body">
    <div>
      <p class="eyebrow">Your ${report.year}</p>
      <div class="display trend-hero">${report.avgMinutesPerDay} min<small>average, each day of the year</small></div>
    </div>
    <div class="seg" role="group" aria-label="Year view">
      <button type="button" disabled>D</button>
      <button type="button" disabled>W</button>
      <button type="button" disabled>M</button>
      <button type="button" disabled>6M</button>
      <button type="button" class="on" disabled>Y</button>
    </div>
    <div class="chart-card panel fill">${monthlyChart(report)}</div>
    <div class="pill"><span class="dot"></span> ${esc(report.trendLabel)}</div>
  </div>`;
}

function persona(report: TabReport): string {
  const rows = report.categories
    .map(
      (category) =>
        `<div class="mix-row"><i class="swatch" style="background:${category.color}"></i><span class="lab">${esc(category.label)}</span><span class="pct">${category.pct}%</span></div>`,
    )
    .join("");
  const bar = report.categories
    .map((category) => `<i style="width:${category.pct}%;background:${category.color}"></i>`)
    .join("");
  const top = report.categories[0];
  return `<div class="card-body">
    <div>
      <p class="eyebrow">Your AI personality</p>
      <div class="display persona-name">${esc(report.personality.name)}</div>
      <p class="lede">${esc(report.personality.lede)}</p>
    </div>
    <div class="fill">
      <div class="donut-wrap">
        ${donut(report, top?.pct ?? 0, top?.label ?? "")}
        <div class="mix">${rows || `<p class="fine">No categories yet.</p>`}</div>
        <div class="mix-bar" aria-hidden="true">${bar}</div>
      </div>
    </div>
    ${writingTopics(report)}
  </div>`;
}

function writingTopics(report: TabReport): string {
  const topics = report.writingTopics;
  const most = topics[0]?.hours ?? 0;
  if (!topics.length || most <= 0) return "";
  const rows = topics
    .map(
      (topic) =>
        `<div class="topic-row"><span class="lab">${esc(topic.label)}</span><span class="topic-bar"><i style="width:${Math.max(6, (topic.hours / most) * 100).toFixed(0)}%"></i></span><span class="hrs">${esc(formatDuration(topic.hours))}</span></div>`,
    )
    .join("");
  return `<div class="topics">
      <p class="topics-head">Where the writing went <span>Estimated</span></p>
      ${rows}
    </div>`;
}

function models(report: TabReport): string {
  const top = report.models[0]?.hours || 1;
  const list = report.models.length
    ? report.models
        .map((model, index) => {
          const color = VIRIDIS[VIRIDIS.length - 1 - index] ?? "#2a788e";
          return `<div class="model panel${index === 0 ? " one" : ""}">${markHtml(model.mark)}<div class="who"><div class="rank">#${index + 1}</div><div class="name">${esc(model.name)}</div></div><div class="hrs">${esc(durationParts(model.hours).value)}<span>${durationParts(model.hours).unit}</span></div><div class="bar meter"><span style="width:${Math.round((model.hours / top) * 100)}%;background:${color}"></span></div></div>`;
        })
        .join("")
    : `<div class="panel quote">${esc(report.modelNote)}</div>`;
  return `<div class="card-body">
    <div>
      <p class="eyebrow">Top models</p>
      <p class="fine">${esc(report.modelNote)}</p>
    </div>
    <div class="model-list fill">${list}</div>
  </div>`;
}

function value(report: TabReport): string {
  if (!report.funnel.available) {
    return `<div class="card-body">
      <div>
        <p class="eyebrow">The value check</p>
        <p class="lede">No conversations to score.</p>
      </div>
      <div class="panel quote">A usage CSV can show hours and a printed cost. It cannot show whether a chat finished. ${esc(report.costNote)}</div>
      <div class="cost-box panel"><div class="n">${report.totalSpendLabel ? esc(report.totalSpendLabel) : "n/a"}</div><div class="l">${report.totalSpendLabel ? "in the files and plan prices" : "no cost to show"}</div></div>
    </div>`;
  }
  const started = report.funnel.started || 1;
  const finW = Math.round((report.funnel.finished / started) * 100);
  const useW = Math.round((report.funnel.useful / started) * 100);
  return `<div class="card-body">
    <div>
      <p class="eyebrow">The value check</p>
      <p class="lede">Not every chat paid off.</p>
    </div>
    <div class="split">
      <div class="box panel"><div class="n" style="color:#c2e66b">${report.funnel.finishedPct}<em>%</em></div><div class="l">finished</div></div>
      <div class="box panel"><div class="n" style="color:#8b7aa8">${report.funnel.abandonedPct}<em>%</em></div><div class="l">abandoned</div></div>
    </div>
    <div class="split-bar" aria-hidden="true"><div class="fin" style="width:${report.funnel.finishedPct}%"></div><div class="ab" style="width:${report.funnel.abandonedPct}%"></div></div>
    <p class="fine">${report.funnel.reaskPct}% of ${esc(report.chatNoun)} were a re-ask. You had to try again.</p>
    <div class="funnel panel">
      <div class="funnel-row"><div class="fl">Started</div><div class="funnel-bar"><i style="width:100%;background:#414487"></i></div><div class="fn">${report.funnel.started.toLocaleString("en-US")}</div></div>
      <div class="funnel-row"><div class="fl">Finished</div><div class="funnel-bar"><i style="width:${finW}%;background:#22a884"></i></div><div class="fn">${report.funnel.finished.toLocaleString("en-US")}</div></div>
      <div class="funnel-row"><div class="fl">Useful</div><div class="funnel-bar"><i style="width:${useW}%;background:#d9f0a3"></i></div><div class="fn">${report.funnel.useful.toLocaleString("en-US")}</div></div>
    </div>
    <div class="cost-box panel">
      <div class="n">${report.costPerUseful ? esc(report.costPerUseful) : "n/a"}</div>
      <div class="l">${report.costPerUseful ? "per useful outcome" : "add a plan price to see cost"}</div>
    </div>
  </div>`;
}

function right(report: TabReport): string {
  if (!report.right.available) {
    return `<div class="card-body">
      <div>
        <p class="eyebrow">The right model for the job</p>
        <p class="lede">No premium model was named.</p>
      </div>
      <div class="panel quote">${esc(report.right.quote)}</div>
    </div>`;
  }
  const simple = Math.max(0, Math.min(100, report.right.pct));
  const savings = report.right.savings
    ? `<div class="saved panel">
        <div class="n">${esc(report.right.savings)}</div>
        <div class="l">back if you right-size those simple tasks</div>
        <p class="fine">${esc(report.right.savingsNote)}</p>
        <div class="saved-row"><div class="lab">Now</div><div class="meter"><span style="width:100%;background:#c2e66b"></span></div><div class="val">${esc(report.right.nowLabel ?? "")}</div></div>
        <div class="saved-row"><div class="lab">Right-sized</div><div class="meter"><span style="width:12%;background:#2a788e"></span></div><div class="val">${esc(report.right.rightSizedLabel ?? "")}</div></div>
      </div>`
    : `<p class="fine">No dollar savings to show. That range appears only when a file lists a real premium cost on a simple chat. ${esc(report.right.savingsNote)}</p>`;
  return `<div class="card-body">
    <div>
      <p class="eyebrow">The right model for the job</p>
      <div class="display right-num">${report.right.pct}%</div>
      <p class="lede">${esc(report.right.lede)}</p>
    </div>
    <div class="right-visuals fill">
      <div class="spend-split panel">
        <div class="cap">${esc(report.right.premiumLabel)}</div>
        <div class="spend-track"><div class="simple" style="width:${simple}%"></div><div class="other" style="width:${100 - simple}%"></div></div>
        <div class="spend-legend"><span>${esc(report.right.simpleLabel)}</span><span>${esc(report.right.hardLabel)}</span></div>
      </div>
      <p class="quote panel">${esc(report.right.quote)}</p>
      ${savings}
    </div>
  </div>`;
}

function next(report: TabReport): string {
  const tips = report.suggestions
    .map(
      (tip) =>
        `<div class="tip panel">${markHtml(tip.mark)}<div><div class="t">${esc(tip.title)}</div><div class="d">${esc(tip.body)}</div></div></div>`,
    )
    .join("");
  return `<div class="card-body">
    <div>
      <p class="eyebrow">A few things to try</p>
      <h2 class="display next-title">Next year,<br>try this</h2>
    </div>
    <div class="tips fill">${tips}</div>
  </div>`;
}

function share(report: TabReport): string {
  const tools = report.share.tools
    .map(
      (tool) =>
        `<div class="item">${markHtml(tool.mark)}<span>${esc(tool.name)}</span><span class="hrs">${esc(tool.hours)}</span></div>`,
    )
    .join("");
  return `<div class="card-body share-body">
    <div>
      <div class="display share-title">The Tab</div>
      <p class="share-sub">A year with AI, itemized.</p>
    </div>
    <ul class="share-stats">
      <li><span>${shareHoursLabel(report.hours)}</span><strong>${esc(report.share.hours)}</strong></li>
      <li><span>Personality</span><strong>${esc(report.share.personality)}</strong></li>
      <li><span>Per useful outcome</span><strong>${esc(report.share.perOutcome)}</strong></li>
      <li><span>Most-used model</span><strong>${esc(report.share.topModel)}</strong></li>
    </ul>
    <div>
      <div class="stack-label">Time by tool</div>
      <div class="share-stack panel">${tools}</div>
    </div>
    <p class="share-ready">Your tab is ready</p>
    <div class="share-actions">
      <button type="button" class="primary" data-share="download">Close out your tab</button>
      <button type="button" class="ghost" data-share="share">Share card</button>
      <button type="button" class="see-all" data-summary>See it all on one page →</button>
    </div>
    <p class="share-foot">${esc(report.share.foot)}</p>
  </div>`;
}

const MAP_W = 320;
const MAP_H = 280;

function routeMap(report: TabReport): string {
  const walk = report.walk;
  const journey = journeys.find((item) => item.id === walk.journeyId);
  if (!journey) return "";
  const frame = geoFrames[journey.id];
  const box = frame?.box ?? boxAround(journey.path);
  const at = (lat: number, lon: number) => project(lat, lon, box);
  const points = journey.path.map(([lat, lon]) => at(lat, lon));
  const line = points.map((point) => `${point.x.toFixed(1)} ${point.y.toFixed(1)}`).join(" L ");
  const path = `M ${line}`;
  const you = pointAlong(points, walk.fraction);
  const start = points[0] ?? { x: 0, y: 0 };
  const end = points[points.length - 1] ?? start;
  const loop = Math.hypot(end.x - start.x, end.y - start.y) < 4;
  const land = (frame?.land ?? [])
    .map((d) => `<path d="${d}" fill="#262d38" stroke="#3d4654" stroke-width="0.8"/>`)
    .join("");
  const labels = (frame?.labels ?? [])
    .map(
      (label) =>
        `<text x="${label.x}" y="${label.y}" text-anchor="middle" fill="#484f58" font-size="9" font-weight="600" letter-spacing="1.5">${esc(label.text)}</text>`,
    )
    .join("");
  const near = (journey.near ?? [])
    .map((place) => {
      const point = at(place.lat, place.lon);
      const x = Math.min(MAP_W - 30, Math.max(30, point.x));
      return `<circle cx="${point.x.toFixed(1)}" cy="${point.y.toFixed(1)}" r="2.2" fill="#8b949e"/>
    <text x="${x.toFixed(1)}" y="${(point.y > MAP_H - 20 ? point.y - 7 : point.y + 14).toFixed(1)}" text-anchor="middle" fill="#8b949e" font-size="9.5" font-weight="600" paint-order="stroke" stroke="#0d1117" stroke-width="3">${esc(place.name)}</text>`;
    })
    .join("");
  const clear = (point: { x: number; y: number }) =>
    Math.hypot(you.x - point.x, you.y - point.y) > 40;
  const showYou = walk.fraction > 0 && walk.fraction < 1 && clear(start) && clear(end);
  const youLeft = you.x > MAP_W / 2;
  const youText = showYou
    ? `<text x="${(you.x + (youLeft ? -11 : 11)).toFixed(1)}" y="${(you.y - 8).toFixed(1)}" text-anchor="${youLeft ? "end" : "start"}" fill="#d9f0a3" font-size="12" font-weight="700">${esc(walk.youLabel)}</text>
    <text x="${(you.x + (youLeft ? -11 : 11)).toFixed(1)}" y="${(you.y + 6).toFixed(1)}" text-anchor="${youLeft ? "end" : "start"}" fill="#8b949e" font-size="10" font-weight="600">${esc(walk.milesLabel)}</text>`
    : "";
  const total = `${Math.round(walk.totalMiles).toLocaleString("en-US")} miles`;
  const ends = loop
    ? endLabel(start, `${walk.from} · ${total} round trip`)
    : `${endLabel(start, walk.from)}${endLabel(end, `${walk.to} · ${total}`)}`;
  const dash = walk.straight ? ' stroke-dasharray="1 9"' : "";
  return `<svg class="route-map" viewBox="0 0 ${MAP_W} ${MAP_H}" role="img" aria-label="${esc(walk.sentence)}">
    <defs>
      <linearGradient id="routeGrad" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#440154"/>
        <stop offset="0.5" stop-color="#2a788e"/>
        <stop offset="1" stop-color="#c2e66b"/>
      </linearGradient>
      <clipPath id="mapClip"><rect width="${MAP_W}" height="${MAP_H}" rx="10"/></clipPath>
    </defs>
    <g clip-path="url(#mapClip)">${land}${labels}</g>
    <path d="${path}" fill="none" stroke="#0d1117" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"${dash}/>
    <path d="${path}" fill="none" stroke="url(#routeGrad)" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" pathLength="100" stroke-dasharray="${Math.max(2, walk.fraction * 100).toFixed(1)} 100"/>
    ${near}
    <circle cx="${start.x.toFixed(1)}" cy="${start.y.toFixed(1)}" r="4.5" fill="#8b949e" stroke="#0d1117" stroke-width="2"/>
    ${loop ? "" : `<circle cx="${end.x.toFixed(1)}" cy="${end.y.toFixed(1)}" r="4.5" fill="#8b949e" stroke="#0d1117" stroke-width="2"/>`}
    <circle cx="${you.x.toFixed(1)}" cy="${you.y.toFixed(1)}" r="7" fill="#d9f0a3" stroke="#0d1117" stroke-width="3"/>
    ${ends}
    ${youText}
    ${walk.straight ? `<text x="10" y="${MAP_H - 10}" fill="#6e7681" font-size="10" font-weight="600">Drawn as a straight line</text>` : ""}
  </svg>`;
}

function endLabel(point: { x: number; y: number }, text: string): string {
  const left = point.x > MAP_W * 0.55;
  const below = point.y < 24;
  const x = Math.min(MAP_W - 6, Math.max(6, point.x + (left ? -8 : 8)));
  const y = below ? point.y + 18 : point.y - 9;
  return `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${left ? "end" : "start"}" fill="#e6edf3" font-size="12" font-weight="700" paint-order="stroke" stroke="#0d1117" stroke-width="3">${esc(text)}</text>`;
}

function boxAround(path: [number, number][]): [number, number, number, number] {
  const lats = path.map(([lat]) => lat);
  const lons = path.map(([, lon]) => lon);
  const pad = 0.5;
  return [
    Math.min(...lons) - pad,
    Math.min(...lats) - pad,
    Math.max(...lons) + pad,
    Math.max(...lats) + pad,
  ];
}

function project(
  lat: number,
  lon: number,
  [west, south, east, north]: [number, number, number, number],
): { x: number; y: number } {
  return {
    x: ((lon - west) / (east - west)) * MAP_W,
    y: ((north - lat) / (north - south)) * MAP_H,
  };
}

function pointAlong(
  points: { x: number; y: number }[],
  fraction: number,
): { x: number; y: number } {
  const first = points[0] ?? { x: 0, y: 0 };
  const lengths: number[] = [];
  let total = 0;
  for (let index = 1; index < points.length; index += 1) {
    const a = points[index - 1] ?? first;
    const b = points[index] ?? first;
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    lengths.push(length);
    total += length;
  }
  let target = Math.max(0, Math.min(1, fraction)) * total;
  for (let index = 1; index < points.length; index += 1) {
    const length = lengths[index - 1] ?? 0;
    const a = points[index - 1] ?? first;
    const b = points[index] ?? first;
    if (target <= length && length > 0) {
      const t = target / length;
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
    }
    target -= length;
  }
  return points[points.length - 1] ?? first;
}

function heatmap(report: TabReport): string {
  const cells = padYear(report.daily);
  const weeks: DayCount[][] = [];
  for (let index = 0; index < cells.length; index += 7) weeks.push(cells.slice(index, index + 7));
  let lastLabel = -100;
  const labels = weeks
    .map((week, index) => {
      const first = week.find((day) => day.inYear && day.date.endsWith("-01"));
      if (!first) return "";
      const month = Number(first.date.slice(5, 7)) - 1;
      const left = (index / Math.max(weeks.length, 1)) * 100;
      if (left - lastLabel < 11) return "";
      lastLabel = left;
      return `<span style="left:${left.toFixed(1)}%">${monthShort(month)}</span>`;
    })
    .join("");
  const grid = weeks
    .map((week) =>
      week
        .map((day) => {
          const title = day.inYear ? `${day.date}: ${day.count}` : "";
          return `<div class="hm-cell" style="background:${levelColor(day.inYear ? day.count : 0)}" title="${esc(title)}"></div>`;
        })
        .join(""),
    )
    .join("");
  const legend = ["#21262d", "#440154", "#414487", "#2a788e", "#22a884", "#7ad151", "#d9f0a3"]
    .map((color) => `<i style="background:${color}"></i>`)
    .join("");
  return `<div class="hm-wrap panel">
    <div class="hm-months">${labels}</div>
    <div class="hm-body">
      <div class="hm-dows"><span></span><span>Mon</span><span></span><span>Wed</span><span></span><span>Fri</span><span></span></div>
      <div class="hm-grid" style="aspect-ratio:${Math.max(weeks.length, 1)} / 7">${grid}</div>
    </div>
    <div class="hm-legend"><span>Less</span>${legend}<span>More</span></div>
  </div>`;
}

function padYear(daily: DayCount[]): DayCount[] {
  if (daily.length === 0) return [];
  const first = new Date(`${daily[0]?.date ?? ""}T12:00:00`);
  const last = new Date(`${daily[daily.length - 1]?.date ?? ""}T12:00:00`);
  if (Number.isNaN(first.getTime()) || Number.isNaN(last.getTime())) return daily;
  const start = new Date(first);
  start.setDate(start.getDate() - start.getDay());
  const end = new Date(last);
  end.setDate(end.getDate() + (6 - end.getDay()));
  const known = new Map(daily.map((day) => [day.date, day]));
  const cells: DayCount[] = [];
  for (const cursor = new Date(start); cursor <= end; cursor.setDate(cursor.getDate() + 1)) {
    const key = localDayKeyFromDate(cursor);
    cells.push(known.get(key) ?? { date: key, count: 0, inYear: false });
  }
  return cells;
}

function levelColor(count: number): string {
  if (count <= 0) return "#21262d";
  if (count <= 3) return "#440154";
  if (count <= 6) return "#414487";
  if (count <= 10) return "#2a788e";
  if (count <= 16) return "#22a884";
  if (count <= 24) return "#7ad151";
  if (count <= 36) return "#c2e66b";
  return "#d9f0a3";
}

function monthlyChart(report: TabReport): string {
  const max = Math.max(...report.monthlyHours, 1);
  const average = report.monthlyHours.reduce((sum, hours) => sum + hours, 0) / 12;
  const avgBottom = (average / max) * 100;
  let recent = "";
  if (report.trendFrom != null) {
    const rest = report.monthlyHours.slice(report.trendFrom);
    const restAverage = rest.reduce((sum, hours) => sum + hours, 0) / Math.max(rest.length, 1);
    recent = `<div class="recent" style="bottom:${((restAverage / max) * 100).toFixed(1)}%"></div>`;
  }
  const cols = report.monthlyHours
    .map((hours) => {
      const height = hours <= 0 ? 0 : Math.max(3, (hours / max) * 100);
      const color =
        VIRIDIS[Math.min(VIRIDIS.length - 1, Math.round((hours / max) * (VIRIDIS.length - 1)))] ??
        "#2a788e";
      return `<div class="bar-col"><div class="b" style="height:${height}%;background:${hours <= 0 ? "transparent" : color}"></div></div>`;
    })
    .join("");
  const labels = report.monthlyHours
    .map((_, index) => `<span>${monthLetter(index)}</span>`)
    .join("");
  return `<div class="bars-plot">
    <div class="avg" style="bottom:${avgBottom.toFixed(1)}%"></div>
    ${recent}
    ${cols}
  </div>
  <div class="bar-labels">${labels}</div>`;
}

function donut(report: TabReport, pct: number, label: string): string {
  const slices = report.categories.filter((category) => category.pct > 0);
  const cx = 75;
  const cy = 75;
  const outer = 68;
  const inner = 46;
  let angle = -Math.PI / 2;
  const point = (radius: number, theta: number) => [
    cx + radius * Math.cos(theta),
    cy + radius * Math.sin(theta),
  ];
  const paths = slices
    .map((category) => {
      const delta = (category.pct / 100) * Math.PI * 2;
      const end = angle + Math.min(delta, Math.PI * 2 - 0.0001);
      const large = end - angle > Math.PI ? 1 : 0;
      const [x0, y0] = point(outer, angle);
      const [x1, y1] = point(outer, end);
      const [x2, y2] = point(inner, end);
      const [x3, y3] = point(inner, angle);
      const d = `M${x0.toFixed(2)} ${y0.toFixed(2)} A${outer} ${outer} 0 ${large} 1 ${x1.toFixed(2)} ${y1.toFixed(2)} L${x2.toFixed(2)} ${y2.toFixed(2)} A${inner} ${inner} 0 ${large} 0 ${x3.toFixed(2)} ${y3.toFixed(2)} Z`;
      angle = end;
      return `<path d="${d}" fill="${category.color}"/>`;
    })
    .join("");
  return `<svg viewBox="0 0 150 150" role="img" aria-label="${esc(label)} ${pct}%">
    ${paths || `<circle cx="75" cy="75" r="56" fill="none" stroke="#21262d" stroke-width="22"/>`}
    <text x="75" y="72" text-anchor="middle" fill="#e6edf3" font-size="22" font-weight="800">${pct}%</text>
    <text x="75" y="90" text-anchor="middle" fill="#8b949e" font-size="11" font-weight="650">${esc(label)}</text>
  </svg>`;
}
