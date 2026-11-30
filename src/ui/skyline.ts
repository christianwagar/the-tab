import { countOf } from "../core/format";

/**
 * Makes the 3D year card move. Drag turns it, a pinch or the scroll wheel zooms,
 * and a tap on a bar shows that day. Touches on the chart never reach the story's
 * swipe, so turning it does not change the card.
 */
const HOME = { spin: -32, tilt: 58, zoom: 1 };
const TAP_SLOP = 6;

interface View {
  spin: number;
  tilt: number;
  zoom: number;
}

export function mountSkylines(root: ParentNode): void {
  root.querySelectorAll<HTMLElement>("[data-sky]").forEach(bindSkyline);
}

function bindSkyline(stage: HTMLElement): void {
  if (stage.dataset.bound) return;
  stage.dataset.bound = "1";
  const plane = stage.querySelector<HTMLElement>(".sky-plane");
  const read = stage.closest(".card")?.querySelector<HTMLElement>("[data-sky-read]") ?? null;
  const reset = stage.querySelector<HTMLButtonElement>("[data-sky-reset]");
  const noun = stage.dataset.noun ?? "chats";
  if (!plane) return;

  let view: View = { ...HOME };
  const points = new Map<number, { x: number; y: number }>();
  let moved = 0;
  let picked: HTMLElement | null = null;
  const hint = read?.innerHTML ?? "";

  const apply = () => {
    plane.style.transform = `scale3d(${view.zoom}, ${view.zoom}, ${view.zoom}) rotateX(${view.tilt}deg) rotateZ(${view.spin}deg)`;
  };

  const pick = (bar: HTMLElement | null) => {
    picked?.classList.remove("is-picked");
    picked = bar;
    if (!read) return;
    if (!bar) {
      read.innerHTML = hint;
      return;
    }
    bar.classList.add("is-picked");
    const date = new Date(`${bar.dataset.day ?? ""}T12:00:00`);
    const label = Number.isNaN(date.getTime())
      ? (bar.dataset.day ?? "")
      : date.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
    const count = Number(bar.dataset.count ?? 0);
    read.innerHTML = `<span class="sky-date">${label}</span><strong>${count > 0 ? countOf(count, noun) : `No ${noun}`}</strong>`;
  };

  stage.addEventListener("pointerdown", (event) => {
    if ((event.target as Element).closest("[data-sky-reset]")) return;
    points.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (points.size === 1) moved = 0;
  });

  stage.addEventListener("pointermove", (event) => {
    const point = points.get(event.pointerId);
    if (!point) return;
    if (points.size === 1) {
      const dx = event.clientX - point.x;
      const dy = event.clientY - point.y;
      moved += Math.abs(dx) + Math.abs(dy);
      if (moved > TAP_SLOP) {
        if (!stage.hasPointerCapture(event.pointerId)) stage.setPointerCapture(event.pointerId);
        view.spin += dx * 0.45;
        view.tilt = Math.max(0, Math.min(85, view.tilt - dy * 0.35));
      }
    } else if (points.size === 2) {
      const other = [...points.entries()].find(([id]) => id !== event.pointerId)?.[1];
      if (other) {
        const before = Math.hypot(point.x - other.x, point.y - other.y);
        const after = Math.hypot(event.clientX - other.x, event.clientY - other.y);
        if (before > 0) view.zoom = clamp(view.zoom * (after / before), 0.6, 4);
      }
      moved = Number.POSITIVE_INFINITY;
    }
    point.x = event.clientX;
    point.y = event.clientY;
    apply();
  });

  const release = (event: PointerEvent) => {
    points.delete(event.pointerId);
  };
  stage.addEventListener("pointerup", release);
  stage.addEventListener("pointercancel", release);

  stage.addEventListener(
    "wheel",
    (event) => {
      event.preventDefault();
      view.zoom = clamp(view.zoom * Math.exp(-event.deltaY * 0.0015), 0.6, 4);
      apply();
    },
    { passive: false },
  );

  // Keep the story's swipe and edge taps out of the chart.
  for (const type of ["touchstart", "touchmove", "touchend"] as const) {
    stage.addEventListener(type, (event) => event.stopPropagation(), { passive: true });
  }

  stage.addEventListener("click", (event) => {
    event.stopPropagation();
    if (moved > TAP_SLOP) return;
    const bar = (event.target as Element).closest<HTMLElement>(".sky-bar");
    if (bar) pick(bar === picked ? null : bar);
  });

  reset?.addEventListener("click", (event) => {
    event.stopPropagation();
    view = { ...HOME };
    moved = 0;
    apply();
    pick(null);
  });
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
