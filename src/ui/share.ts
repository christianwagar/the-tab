import type { TabReport } from "../core/types";
import { shareHoursLabel } from "../core/format";
import { markLabel, markPath } from "./marks";
import { drawMosaic } from "./mosaic";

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
  if (document.fonts?.load) {
    await Promise.all(FACES.map((face) => document.fonts.load(face).catch(() => [])));
  }
  if (document.fonts?.ready) await document.fonts.ready;
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1920;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "Could not draw the card.";
  drawCard(ctx, report);
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((value) => resolve(value), "image/png"),
  );
  if (!blob) return "Could not encode the card.";
  const file = new File([blob], "26-the-tab.png", { type: "image/png" });

  if (
    mode === "share" &&
    typeof navigator.share === "function" &&
    navigator.canShare?.({ files: [file] })
  ) {
    try {
      await navigator.share({
        files: [file],
        title: "’26 — The Tab",
        text: report.example ? "Example data from The Tab." : "My year with AI, from The Tab.",
      });
      return "Shared.";
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return "Share cancelled.";
    }
  }

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "26-the-tab.png";
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  return mode === "share"
    ? "Downloaded the card. There is no video stitch in this version."
    : "Downloaded.";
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
  ctx.fillStyle = "#c2e66b";
  ctx.fillText("’26", 84, 280);
  const prefix = ctx.measureText("’26").width;
  ctx.fillStyle = "#e6edf3";
  ctx.fillText(" —", 84 + prefix, 280);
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
