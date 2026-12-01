/** A small isometric bar chart of the twelve months. Shared by the summary page and its image. */
export interface IsoFace {
  points: [number, number][];
  fill: string;
}

const RAMP = ["#440154", "#414487", "#2a788e", "#22a884", "#7ad151", "#c2e66b", "#d9f0a3"];
const COS = Math.cos(Math.PI / 6);
const SIN = 0.5;
const STEP = 1.45;

/** Faces to paint in order, back to front, inside a `width` × `height` box. */
export function isoMonths(months: number[], width: number, height: number): IsoFace[] {
  const count = months.length;
  if (count === 0) return [];
  const size = Math.min(
    width / (COS * (STEP * (count - 1) + 2)),
    height / ((count - 1) * STEP * SIN + 6),
  );
  const room = Math.max(height - ((count - 1) * STEP * SIN + 1) * size - size * 0.2, size);
  const max = Math.max(...months, 0);
  const faces: IsoFace[] = [];
  for (let index = count - 1; index >= 0; index -= 1) {
    const hours = months[index] ?? 0;
    const tall = max > 0 && hours > 0 ? Math.max(size * 0.25, (hours / max) * room) : size * 0.08;
    const color =
      max > 0 && hours > 0
        ? (RAMP[Math.min(RAMP.length - 1, Math.round((hours / max) * (RAMP.length - 1)))] ??
          RAMP[2])
        : "#21262d";
    const x = COS * size + index * STEP * COS * size;
    const y = height - index * STEP * SIN * size;
    const p: [number, number] = [x, y];
    const u: [number, number] = [x + COS * size, y - SIN * size];
    const v: [number, number] = [x - COS * size, y - SIN * size];
    const uv: [number, number] = [x, y - 2 * SIN * size];
    const up = (point: [number, number]): [number, number] => [point[0], point[1] - tall];
    faces.push({ points: [p, v, up(v), up(p)], fill: shade(color, 0.62) });
    faces.push({ points: [p, u, up(u), up(p)], fill: shade(color, 0.8) });
    faces.push({ points: [up(p), up(u), up(uv), up(v)], fill: color });
  }
  return faces;
}

export function isoSvg(months: number[], width: number, height: number): string {
  const faces = isoMonths(months, width, height)
    .map(
      (face) =>
        `<polygon points="${face.points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ")}" fill="${face.fill}"/>`,
    )
    .join("");
  return `<svg class="iso" viewBox="0 0 ${width} ${height}" role="img" aria-label="Hours by month, in 3D">${faces}</svg>`;
}

function shade(hex: string, factor: number): string {
  const value = Number.parseInt(hex.slice(1), 16);
  const channel = (shift: number) =>
    Math.round(((value >> shift) & 255) * factor)
      .toString(16)
      .padStart(2, "0");
  return `#${channel(16)}${channel(8)}${channel(0)}`;
}
