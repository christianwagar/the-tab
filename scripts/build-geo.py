#!/usr/bin/env python3
"""Build src/ui/geo-frames.ts: small land outlines behind each walk on the hours card.

Outlines come from Natural Earth (public domain, naturalearthdata.com). Download
ne_50m_admin_0_countries.geojson from the natural-earth-vector repository, put it
in a folder, and point NE_DIR at it. No other packages are needed.

Each frame is a lon/lat box around one journey in src/core/data/journeys.ts.
Countries are clipped to the box, projected to the card's 320 x 280 map, and
simplified to about one pixel, so the whole file stays small.
"""

import json
import math
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
NE_DIR = Path(os.environ.get("NE_DIR", ROOT / "ne"))
OUT = ROOT / "src" / "ui" / "geo-frames.ts"
W, H = 320, 280

# id: (west, south, east, north, labels). The box grows to fit the map's shape.
# Labels are seas and countries, placed by hand in lon/lat.
FRAMES = {
    "ebc": (86.45, 27.55, 87.15, 28.15, [("NEPAL", 86.62, 27.62), ("CHINA", 86.98, 28.1)]),
    "west-highland-way": (
        -6.4,
        55.55,
        -3.4,
        57.15,
        [("SCOTLAND", -3.9, 56.95), ("ATLANTIC", -6.15, 55.75)],
    ),
    "london-manchester": (
        -4.6,
        50.9,
        1.6,
        54.2,
        [("ENGLAND", -1.0, 52.6), ("WALES", -3.75, 52.2), ("IRISH SEA", -4.4, 53.9), ("NORTH SEA", 1.2, 53.5)],
    ),
    "pennine-way": (
        -3.6,
        53.1,
        -0.9,
        55.75,
        [("ENGLAND", -1.2, 53.6), ("SCOTLAND", -3.3, 55.65), ("NORTH SEA", -0.9, 54.6)],
    ),
    "kyoto-nagasaki": (
        128.8,
        31.4,
        137.0,
        36.4,
        [("JAPAN", 134.2, 34.95), ("SEA OF JAPAN", 131.0, 35.9), ("PACIFIC", 134.8, 32.2)],
    ),
    "camino-frances": (
        -9.6,
        41.4,
        -0.6,
        44.2,
        [("SPAIN", -4.6, 41.75), ("FRANCE", -1.1, 44.0), ("BAY OF BISCAY", -4.4, 44.0), ("PORTUGAL", -8.9, 41.55)],
    ),
    "new-york-miami": (
        -86.0,
        24.6,
        -70.5,
        41.6,
        [("ATLANTIC", -74.5, 30.5), ("UNITED STATES", -84.0, 37.2)],
    ),
    "appalachian-trail": (
        -86.0,
        33.2,
        -66.5,
        46.8,
        [("ATLANTIC", -71.0, 38.5), ("UNITED STATES", -82.5, 41.5), ("CANADA", -73.0, 46.4)],
    ),
}

PAD = 0.0


def frame_box(west, south, east, north):
    """Grow the box so it fills W x H with a cos(latitude) squash."""
    mid = math.radians((south + north) / 2)
    k = math.cos(mid)
    width = (east - west) * k
    height = north - south
    want = W / H
    if width / height < want:
        extra = (height * want - width) / k / 2
        west, east = west - extra, east + extra
    else:
        extra = (width / want - height) / 2
        south, north = south - extra, north + extra
    return west, south, east, north, k


def project(lon, lat, box):
    west, south, east, north, k = box
    x = (lon - west) / (east - west) * W
    y = (north - lat) / (north - south) * H
    return x, y


def clip(ring, box):
    """Sutherland-Hodgman against the frame box, in lon/lat."""
    west, south, east, north, _ = box
    edges = [
        (lambda p: p[0] >= west, lambda a, b: cross_x(a, b, west)),
        (lambda p: p[0] <= east, lambda a, b: cross_x(a, b, east)),
        (lambda p: p[1] >= south, lambda a, b: cross_y(a, b, south)),
        (lambda p: p[1] <= north, lambda a, b: cross_y(a, b, north)),
    ]
    out = ring
    for inside, cut in edges:
        if not out:
            break
        src, out = out, []
        prev = src[-1]
        for cur in src:
            if inside(cur):
                if not inside(prev):
                    out.append(cut(prev, cur))
                out.append(cur)
            elif inside(prev):
                out.append(cut(prev, cur))
            prev = cur
    return out


def cross_x(a, b, x):
    t = (x - a[0]) / (b[0] - a[0])
    return (x, a[1] + t * (b[1] - a[1]))


def cross_y(a, b, y):
    t = (y - a[1]) / (b[1] - a[1])
    return (a[0] + t * (b[0] - a[0]), y)


def simplify(points, tol):
    """Douglas-Peucker. A closed ring is split at its farthest point first."""
    if len(points) > 3 and points[0] == points[-1]:
        ring = points[:-1]
        x0, y0 = ring[0]
        far = max(range(len(ring)), key=lambda m: math.hypot(ring[m][0] - x0, ring[m][1] - y0))
        return simplify(ring[: far + 1], tol) + simplify(ring[far:] + [ring[0]], tol)[1:-1]
    if len(points) < 3:
        return points
    keep = [False] * len(points)
    keep[0] = keep[-1] = True
    stack = [(0, len(points) - 1)]
    while stack:
        i, j = stack.pop()
        ax, ay = points[i]
        bx, by = points[j]
        dx, dy = bx - ax, by - ay
        norm = math.hypot(dx, dy) or 1e-9
        best, index = 0.0, None
        for m in range(i + 1, j):
            px, py = points[m]
            dist = abs(dy * (px - ax) - dx * (py - ay)) / norm
            if dist > best:
                best, index = dist, m
        if index is not None and best > tol:
            keep[index] = True
            stack.append((i, index))
            stack.append((index, j))
    return [p for p, k in zip(points, keep) if k]


def rings(geometry):
    if geometry["type"] == "Polygon":
        yield from geometry["coordinates"][:1]
    elif geometry["type"] == "MultiPolygon":
        for polygon in geometry["coordinates"]:
            yield polygon[0]


def main():
    countries = json.loads((NE_DIR / "ne_50m_admin_0_countries.geojson").read_text())
    lines = [
        "// Generated by scripts/build-geo.py from Natural Earth (public domain). Do not edit.",
        "",
        "export interface GeoFrame {",
        "  /** Lon/lat box the map shows: west, south, east, north. */",
        "  box: [number, number, number, number];",
        "  /** Land, one SVG path per country, in the 320 x 280 map space. */",
        "  land: string[];",
        "  labels: { text: string; x: number; y: number }[];",
        "}",
        "",
        "export const geoFrames: Record<string, GeoFrame> = {",
    ]
    for frame_id, (west, south, east, north, labels) in FRAMES.items():
        box = frame_box(west, south, east, north)
        paths = []
        for feature in countries["features"]:
            parts = []
            for ring in rings(feature["geometry"]):
                clipped = clip([tuple(p) for p in ring], box)
                if len(clipped) < 3:
                    continue
                pts = simplify([project(lon, lat, box) for lon, lat in clipped], 0.9)
                if len(pts) < 3:
                    continue
                xs = [p[0] for p in pts]
                ys = [p[1] for p in pts]
                if max(xs) - min(xs) < 1.5 and max(ys) - min(ys) < 1.5:
                    continue
                parts.append("M" + "L".join(f"{x:.0f} {y:.0f}" for x, y in pts) + "Z")
            if parts:
                paths.append("".join(parts))
        placed = []
        for text, lon, lat in labels:
            x, y = project(lon, lat, box)
            x = min(W - 40, max(40, x))
            y = min(H - 8, max(14, y))
            placed.append(f'{{ text: "{text}", x: {x:.0f}, y: {y:.0f} }}')
        lines.append(f'  "{frame_id}": {{')
        lines.append(f"    box: [{box[0]:.3f}, {box[1]:.3f}, {box[2]:.3f}, {box[3]:.3f}],")
        lines.append("    land: [")
        for path in paths:
            lines.append(f'      "{path}",')
        lines.append("    ],")
        lines.append(f"    labels: [{', '.join(placed)}],")
        lines.append("  },")
    lines.append("};")
    lines.append("")
    OUT.write_text("\n".join(lines))
    print(f"wrote {OUT} ({OUT.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
