import { countOf, esc } from "../core/format";

/**
 * Makes the 3D year card move. Drag turns it, a pinch or the scroll wheel zooms,
 * and a tap on a bar shows that day. A tap on a marker chip, or its pin, says what
 * happened that day and how much you used. Touches on the chart and the chips never
 * reach the story's swipe, so turning it does not change the card.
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
  const card = stage.closest(".card");
  const read = card?.querySelector<HTMLElement>("[data-sky-read]") ?? null;
  const chips = card?.querySelector<HTMLElement>("[data-sky-chips]") ?? null;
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

  let marked: HTMLElement[] = [];
  const clearMarks = () => {
    marked.forEach((node) => node.classList.remove("is-picked"));
    marked = [];
  };

  const usage = (day: string) => {
    const bar = stage.querySelector<HTMLElement>(`.sky-bar[data-day="${CSS.escape(day)}"]`);
    const count = Number(bar?.dataset.count ?? 0);
    return count > 0 ? `${countOf(count, noun)} that day` : `No ${noun} that day`;
  };

  const weekLine = (week: string | undefined) => {
    if (week === undefined) return "";
    const count = Number(week);
    return `<span class="sky-week">${count > 0 ? `${countOf(count, noun)} that week` : `No ${noun} that week`}</span>`;
  };

  const pickEvent = (at: string | null) => {
    clearMarks();
    picked?.classList.remove("is-picked");
    picked = null;
    if (at === null) {
      if (read) read.innerHTML = hint;
      return;
    }
    const chip = chips?.querySelector<HTMLElement>(`[data-sky-event="${at}"]`);
    const pin = stage.querySelector<HTMLElement>(`[data-sky-pin="${at}"]`);
    marked = [chip, pin].filter((node): node is HTMLElement => Boolean(node));
    marked.forEach((node) => node.classList.add("is-picked"));
    if (!read || !chip) return;
    read.innerHTML = `<span class="sky-date">${dayLabel(chip.dataset.day ?? "")}</span><span class="sky-what">${esc(chip.dataset.detail ?? "")}</span><strong>${usage(chip.dataset.day ?? "")}</strong>${weekLine(chip.dataset.week)}`;
  };

  const pick = (bar: HTMLElement | null) => {
    clearMarks();
    picked?.classList.remove("is-picked");
    picked = bar;
    if (!read) return;
    if (!bar) {
      read.innerHTML = hint;
      return;
    }
    bar.classList.add("is-picked");
    const label = dayLabel(bar.dataset.day ?? "");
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
    const pin = (event.target as Element).closest<HTMLElement>("[data-sky-pin]");
    if (pin) {
      pickEvent(marked.includes(pin) ? null : (pin.dataset.skyPin ?? null));
      return;
    }
    const bar = (event.target as Element).closest<HTMLElement>(".sky-bar");
    if (bar) pick(bar === picked ? null : bar);
  });

  if (chips) {
    for (const type of ["touchstart", "touchmove", "touchend"] as const) {
      chips.addEventListener(type, (event) => event.stopPropagation(), { passive: true });
    }
    chips.addEventListener("click", (event) => {
      event.stopPropagation();
      const chip = (event.target as Element).closest<HTMLElement>("[data-sky-event]");
      if (chip) pickEvent(marked.includes(chip) ? null : (chip.dataset.skyEvent ?? null));
    });
  }

  reset?.addEventListener("click", (event) => {
    event.stopPropagation();
    view = { ...HOME };
    moved = 0;
    apply();
    pick(null);
  });
}

function dayLabel(day: string): string {
  const date = new Date(`${day}T12:00:00`);
  return Number.isNaN(date.getTime())
    ? day
    : date.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
