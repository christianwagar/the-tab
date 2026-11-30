/**
 * The landing figure: 365 hexagons, one per day of a year, 26 to a row.
 * The cells under a big "26" are lit lime. The rest take the darker end of the
 * viridis ramp. It is a picture, not anyone's data, so a fixed seed draws it.
 */
const COLS = 26;
const DAYS = 365;
const PITCH = 20;
const RADIUS = PITCH / Math.sqrt(3);
const ROW_STEP = RADIUS * 1.5;

// 5 x 7 digits, drawn two cells per pixel.
const TWO = [".###.", "#...#", "....#", "...#.", "..#..", ".#...", "#####"];
const SIX = ["..##.", ".#...", "#....", "####.", "#...#", "#...#", ".###."];

const LIT = ["#d9f0a3", "#c2e66b", "#d9f0a3", "#7ad151"];
const DIM = ["#440154", "#440154", "#414487", "#414487", "#2a788e", "#22a884", "#21262d"];

export interface MosaicCell {
  cx: number;
  cy: number;
  color: string;
}

export interface Mosaic {
  width: number;
  height: number;
  radius: number;
  cells: MosaicCell[];
}

export function mosaic(): Mosaic {
  const lit = litCells();
  const random = seeded(2026);
  const rows = Math.ceil(DAYS / COLS);
  const cells: MosaicCell[] = [];
  for (let day = 0; day < DAYS; day += 1) {
    const row = Math.floor(day / COLS);
    const col = day % COLS;
    const palette = lit.has(`${col},${row}`) ? LIT : DIM;
    cells.push({
      cx: PITCH / 2 + col * PITCH + (row % 2 ? PITCH / 2 : 0),
      cy: RADIUS + row * ROW_STEP,
      color: palette[Math.floor(random() * palette.length)] ?? "#21262d",
    });
  }
  return {
    width: COLS * PITCH + PITCH / 2,
    height: (rows - 1) * ROW_STEP + RADIUS * 2,
    radius: RADIUS * 0.9,
    cells,
  };
}

export function mosaicSvg(): string {
  const { width, height, radius, cells } = mosaic();
  const shapes = cells.map(
    (cell) => `<polygon points="${hexPoints(cell.cx, cell.cy, radius)}" fill="${cell.color}"/>`,
  );
  return `<svg viewBox="0 0 ${width.toFixed(1)} ${height.toFixed(1)}" aria-hidden="true" focusable="false">${shapes.join("")}</svg>`;
}

/** Draws the same picture on a canvas, `width` wide, with its top left at x, y. */
export function drawMosaic(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
): void {
  const map = mosaic();
  const scale = width / map.width;
  for (const cell of map.cells) {
    ctx.beginPath();
    for (let corner = 0; corner < 6; corner += 1) {
      const angle = (Math.PI / 3) * corner - Math.PI / 2;
      const px = x + (cell.cx + map.radius * Math.cos(angle)) * scale;
      const py = y + (cell.cy + map.radius * Math.sin(angle)) * scale;
      if (corner === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = cell.color;
    ctx.fill();
  }
}

function litCells(): Set<string> {
  const lit = new Set<string>();
  const digits: [number, string[]][] = [
    [2, TWO],
    [14, SIX],
  ];
  for (const [left, pattern] of digits) {
    pattern.forEach((line, y) => {
      [...line].forEach((pixel, x) => {
        if (pixel !== "#") return;
        for (const dx of [0, 1])
          for (const dy of [0, 1]) lit.add(`${left + x * 2 + dx},${y * 2 + dy}`);
      });
    });
  }
  return lit;
}

function hexPoints(cx: number, cy: number, radius: number): string {
  const points: string[] = [];
  for (let corner = 0; corner < 6; corner += 1) {
    const angle = (Math.PI / 3) * corner - Math.PI / 2;
    points.push(
      `${(cx + radius * Math.cos(angle)).toFixed(1)},${(cy + radius * Math.sin(angle)).toFixed(1)}`,
    );
  }
  return points.join(" ");
}

function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
