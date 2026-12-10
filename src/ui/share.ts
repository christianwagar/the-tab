import type { TabReport } from "../core/types";
import { shareHoursLabel } from "../core/format";
import { markLabel, markPath } from "./marks";
import { drawMosaic } from "./mosaic";
import { buildSummary, type Summary, type SummaryTile } from "../core/summary";
import { isoMonths } from "./iso";

const DISPLAY = "'Barlow Condensed', 'Arial Narrow', sans-serif";
const TEXT = "'IBM Plex Sans', sans-serif";
const MONO = "'IBM Plex Mono', monospace";
const FACES = [
  `700 120px ${DISPLAY}`,
  `500 32px ${TEXT}`,
  `600 26px ${TEXT}`,
  `700 26px ${TEXT}`,
  `500 22px ${MONO}`,
];

/** Draw the 9:16 share card. Tokens are not on it. */
export async function exportShareCard(
  report: TabReport,
  mode: "download" | "share",
): Promise<string> {
  await loadFaces();
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1920;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "Could not draw the card.";
  drawCard(ctx, report);
  return deliver(canvas, mode, "26-the-tab.png", {
    title: "The Tab",
    text: report.example ? "Example data from The Tab." : "My year with AI, from The Tab.",
    shared: "Shared.",
    downloaded:
      mode === "share"
        ? "Downloaded the card. There is no video stitch in this version."
        : "Downloaded.",
  });
}

/** The one-page summary as an image. Same numbers as the summary page, including the comparisons. */
export async function exportSummaryImage(
  report: TabReport,
  mode: "download" | "share",
): Promise<string> {
  await loadFaces();
  const summary = buildSummary(report);
  const frame = summaryFrame(summary);
  const canvas = document.createElement("canvas");
  canvas.width = SUM_W;
  canvas.height = frame.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "Could not draw the summary.";
  drawSummary(ctx, report, summary, frame);
  return deliver(canvas, mode, `the-tab-${report.year}-summary.png`, {
    title: "The Tab",
    text: report.example ? "Example data from The Tab." : "My year with AI, on one page.",
    shared: "Shared.",
    downloaded: "Saved the image.",
  });
}

async function loadFaces(): Promise<void> {
  if (document.fonts?.load) {
    await Promise.all(FACES.map((face) => document.fonts.load(face).catch(() => [])));
  }
  if (document.fonts?.ready) await document.fonts.ready;
}

async function deliver(
  canvas: HTMLCanvasElement,
  mode: "download" | "share",
  name: string,
  words: { title: string; text: string; shared: string; downloaded: string },
): Promise<string> {
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((value) => resolve(value), "image/png"),
  );
  if (!blob) return "Could not encode the image.";
  const file = new File([blob], name, { type: "image/png" });

  if (
    mode === "share" &&
    typeof navigator.share === "function" &&
    navigator.canShare?.({ files: [file] })
  ) {
    try {
      await navigator.share({ files: [file], title: words.title, text: words.text });
      return words.shared;
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return "Share cancelled.";
    }
  }

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  return words.downloaded;
}

function drawCard(ctx: CanvasRenderingContext2D, report: TabReport): void {
  const width = 1080;
  const height = 1920;
  ctx.fillStyle = "#0d1117";
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = "#c2e66b";
  ctx.fillRect(72, 0, width - 144, 8);

  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.font = `700 120px ${DISPLAY}`;
  ctx.fillStyle = "#e6edf3";
  ctx.fillText("THE TAB", 84, 392);
  ctx.font = `500 40px ${TEXT}`;
  ctx.fillStyle = "#8b949e";
  ctx.fillText("A year with AI, itemized.", 84, 458);
  // The 26 mark from the landing page. A picture, not this person's days.
  drawMosaic(ctx, 596, 176, 400);

  if (report.example) {
    roundPill(ctx, 84, 494, "EXAMPLE DATA");
  }

  const rows: [string, string][] = [
    [shareHoursLabel(report.hours), report.share.hours],
    ["Personality", report.share.personality],
    ["Per useful outcome", report.share.perOutcome],
    ["Most-used model", report.share.topModel],
  ];
  let y = report.example ? 610 : 540;
  ctx.strokeStyle = "#30363d";
  ctx.lineWidth = 2;
  for (const [label, value] of rows) {
    ctx.beginPath();
    ctx.moveTo(84, y);
    ctx.lineTo(width - 84, y);
    ctx.stroke();
    y += 86;
    ctx.font = `500 32px ${TEXT}`;
    ctx.fillStyle = "#8b949e";
    ctx.textAlign = "left";
    ctx.fillText(label, 84, y);
    ctx.font = `700 44px ${DISPLAY}`;
    ctx.fillStyle = "#e6edf3";
    ctx.textAlign = "right";
    ctx.fillText(fit(ctx, value, 520), width - 84, y);
    y += 36;
  }
  ctx.textAlign = "left";
  ctx.beginPath();
  ctx.moveTo(84, y);
  ctx.lineTo(width - 84, y);
  ctx.stroke();

  y += 72;
  ctx.font = `500 22px ${MONO}`;
  ctx.fillStyle = "#8b949e";
  ctx.fillText("TIME BY TOOL", 84, y);
  y += 48;
  const tools = report.share.tools.slice(0, 4);
  const col = tools.length > 0 ? (width - 168) / tools.length : 0;
  tools.forEach((tool, index) => {
    const x = 84 + index * col;
    drawMark(ctx, tool.mark, x + col / 2 - 18, y, 36);
    ctx.font = `600 26px ${TEXT}`;
    ctx.fillStyle = "#8b949e";
    ctx.textAlign = "center";
    ctx.fillText(tool.name, x + col / 2, y + 78);
    ctx.font = `700 32px ${DISPLAY}`;
    ctx.fillStyle = "#e6edf3";
    ctx.fillText(tool.hours, x + col / 2, y + 116);
  });

  ctx.textAlign = "center";
  ctx.font = `500 26px ${TEXT}`;
  ctx.fillStyle = "#6e7681";
  ctx.fillText(report.share.foot, width / 2, height - 96);
}

function fit(ctx: CanvasRenderingContext2D, text: string, max: number): string {
  if (ctx.measureText(text).width <= max) return text;
  let clipped = text;
  while (clipped.length > 1 && ctx.measureText(`${clipped}…`).width > max)
    clipped = clipped.slice(0, -1);
  return `${clipped}…`;
}

function roundPill(ctx: CanvasRenderingContext2D, x: number, y: number, text: string): void {
  ctx.font = `500 22px ${MONO}`;
  const pad = 18;
  const w = ctx.measureText(text).width + pad * 2;
  const h = 42;
  ctx.fillStyle = "#161b22";
  ctx.strokeStyle = "#30363d";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 21);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#8b949e";
  ctx.textAlign = "left";
  ctx.fillText(text, x + pad, y + 29);
}

function drawMark(
  ctx: CanvasRenderingContext2D,
  id: TabReport["share"]["tools"][number]["mark"],
  x: number,
  y: number,
  size: number,
): void {
  const path = markPath(id);
  ctx.save();
  ctx.translate(x, y);
  if (!path) {
    ctx.fillStyle = "#21262d";
    ctx.strokeStyle = "#30363d";
    ctx.beginPath();
    ctx.roundRect(0, 0, size, size, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#e6edf3";
    ctx.font = `700 ${Math.round(size * 0.46)}px ${TEXT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(id === "xai" ? "X" : markLabel(id).slice(0, 1), size / 2, size / 2 + 1);
    ctx.restore();
    return;
  }
  ctx.scale(size / 24, size / 24);
  ctx.fillStyle = "#e6edf3";
  ctx.fill(new Path2D(path));
  ctx.restore();
}

const SUM_W = 1920;
const SUM_H = 1200;
const COMPARE_ROW = 100;

interface SummaryFrame {
  height: number;
  bandTop: number;
  tileTop: number;
}

/** Room under the hours note for the boxed comparisons, then the same tiles. */
function summaryFrame(summary: Summary): SummaryFrame {
  const heroY = summary.example ? 408 : 380;
  const noteLines = 1 + summary.guessLines.length;
  const noteBottom = heroY + 52 + noteLines * 40;
  const count = summary.compares.length;
  if (count === 0) return { height: SUM_H, bandTop: 0, tileTop: 520 };
  const bandTop = noteBottom + 16;
  const tileTop = bandTop + Math.ceil(count / 2) * COMPARE_ROW + 8;
  return { height: tileTop + 300 + 20 + 300 + 80, bandTop, tileTop };
}

function drawSummary(
  ctx: CanvasRenderingContext2D,
  report: TabReport,
  summary: Summary,
  frame: SummaryFrame,
): void {
  const pad = 72;
  ctx.fillStyle = "#0d1117";
  ctx.fillRect(0, 0, SUM_W, frame.height);
  ctx.fillStyle = "#c2e66b";
  ctx.fillRect(pad, 0, SUM_W - pad * 2, 8);
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";

  ctx.font = `700 56px ${DISPLAY}`;
  ctx.fillStyle = "#e6edf3";
  ctx.fillText("THE TAB", pad, 112);
  ctx.font = `500 28px ${TEXT}`;
  ctx.fillStyle = "#8b949e";
  ctx.fillText(`Your ${summary.year} Tab · the whole year on one page`, pad, 158);
  if (summary.example) roundPill(ctx, pad, 186, "EXAMPLE DATA");

  const heroY = summary.example ? 408 : 380;
  ctx.font = `700 200px ${DISPLAY}`;
  ctx.fillStyle = "#e6edf3";
  ctx.fillText(summary.hours.value, pad, heroY);
  const heroW = ctx.measureText(summary.hours.value).width;
  ctx.font = `600 40px ${TEXT}`;
  ctx.fillStyle = "#c2e66b";
  ctx.fillText(`${summary.hours.unit} with AI`, pad + heroW + 28, heroY);
  ctx.font = `500 28px ${TEXT}`;
  ctx.fillStyle = "#8b949e";
  let lineY = heroY + 52;
  for (const line of [summary.hoursNote, ...summary.guessLines]) {
    ctx.fillText(fit(ctx, line, 1100), pad, lineY);
    lineY += 40;
  }
  drawMosaic(ctx, SUM_W - pad - 330, 96, 330);
  if (summary.compares.length > 0) {
    drawCompareGrid(ctx, summary.compares, pad, frame.bandTop, SUM_W - pad * 2);
  }

  const cols = 4;
  const gap = 20;
  const top = frame.tileTop;
  const tileW = (SUM_W - pad * 2 - gap * (cols - 1)) / cols;
  const tileH = 300;
  summary.tiles.forEach((tile, index) => {
    const x = pad + (index % cols) * (tileW + gap);
    const y = top + Math.floor(index / cols) * (tileH + gap);
    drawTile(ctx, tile, x, y, tileW, tileH);
  });

  ctx.textAlign = "center";
  ctx.font = `500 24px ${TEXT}`;
  ctx.fillStyle = "#6e7681";
  ctx.fillText(report.share.foot, SUM_W / 2, frame.height - 30);
  ctx.textAlign = "left";
}

function drawCompareGrid(
  ctx: CanvasRenderingContext2D,
  lines: Summary["compares"],
  x: number,
  y: number,
  width: number,
): void {
  const gap = 16;
  const colW = (width - gap) / 2;
  const boxH = 88;
  lines.forEach((line, index) => {
    const col = index % 2;
    const row = Math.floor(index / 2);
    const bx = x + col * (colW + gap);
    const by = y + row * COMPARE_ROW;
    ctx.fillStyle = "#161b22";
    ctx.strokeStyle = "#30363d";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(bx, by, colW, boxH, 16);
    ctx.fill();
    ctx.stroke();
    ctx.font = `600 26px ${TEXT}`;
    ctx.fillStyle = "#e6edf3";
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    const wrapped = wrap(ctx, line.sentence, colW - 40, 2);
    wrapped.forEach((text, lineIndex) => {
      ctx.fillText(text, bx + 20, by + 36 + lineIndex * 32);
    });
  });
}

function drawTile(
  ctx: CanvasRenderingContext2D,
  tile: SummaryTile,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  const inner = w - 48;
  ctx.fillStyle = "#161b22";
  ctx.strokeStyle = "#30363d";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 18);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = "left";
  ctx.font = `500 20px ${MONO}`;
  ctx.fillStyle = "#8b949e";
  ctx.fillText(tile.label.toUpperCase(), x + 24, y + 44);

  ctx.font = `700 64px ${DISPLAY}`;
  ctx.fillStyle = "#e6edf3";
  ctx.fillText(fit(ctx, tile.value.toUpperCase(), inner), x + 24, y + 110);
  if (tile.unit) {
    ctx.font = `500 21px ${TEXT}`;
    ctx.fillStyle = "#c2e66b";
    ctx.fillText(fit(ctx, tile.unit, inner), x + 24, y + 142);
  }

  const visualTop = y + 160;
  if (tile.months && tile.months.some((hours) => hours > 0)) {
    for (const face of isoMonths(tile.months, Math.min(inner, 320), 84)) {
      ctx.beginPath();
      face.points.forEach(([px, py], corner) => {
        if (corner === 0) ctx.moveTo(x + 24 + px, visualTop + py);
        else ctx.lineTo(x + 24 + px, visualTop + py);
      });
      ctx.closePath();
      ctx.fillStyle = face.fill;
      ctx.fill();
    }
  } else if (tile.bars?.length) {
    tile.bars.slice(0, 4).forEach((bar, row) => {
      const ry = visualTop + row * 21;
      let lx = x + 24;
      if (bar.mark) {
        drawMark(ctx, bar.mark, lx, ry + 1, 15);
        lx += 22;
      }
      ctx.font = `600 16px ${TEXT}`;
      ctx.fillStyle = "#e6edf3";
      ctx.fillText(fit(ctx, bar.label, 150), lx, ry + 14);
      ctx.font = `500 15px ${MONO}`;
      ctx.fillStyle = "#8b949e";
      ctx.textAlign = "right";
      ctx.fillText(bar.text, x + w - 24, ry + 14);
      ctx.textAlign = "left";
      const trackX = x + 24 + 180;
      const trackW = inner - 180 - 70;
      ctx.fillStyle = "#21262d";
      ctx.fillRect(trackX, ry + 6, trackW, 6);
      ctx.fillStyle = bar.color;
      ctx.fillRect(trackX, ry + 6, Math.max(2, (trackW * Math.min(100, bar.pct)) / 100), 6);
    });
  }

  if (tile.note) {
    ctx.font = `500 19px ${TEXT}`;
    ctx.fillStyle = "#8b949e";
    const lines = wrap(ctx, tile.note, inner, 2);
    lines.forEach((line, index) => ctx.fillText(line, x + 24, y + h - 46 + index * 26));
  }
}

function wrap(ctx: CanvasRenderingContext2D, text: string, max: number, limit: number): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width <= max || !line) {
      line = next;
      continue;
    }
    lines.push(line);
    line = word;
  }
  if (line) lines.push(line);
  if (lines.length <= limit) return lines;
  const kept = lines.slice(0, limit);
  kept[limit - 1] = fit(ctx, `${kept[limit - 1]} ${lines.slice(limit).join(" ")}`, max);
  return kept;
}
