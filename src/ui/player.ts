import type { TabReport } from "../core/types";
import { CARD_CAPS, CARD_ORDER, cardArticle } from "./cards";
import { esc } from "../core/format";
import { exportShareCard } from "./share";
import { hasGuess, shareFrom } from "../core/guess";
import { mountSkylines } from "./skyline";

let report: TabReport | null = null;
let index = 0;
/** How many times a story has opened on this page. The hours card rotates its comparison on each replay. */
let plays = -1;
let deepOpen = false;
let grid = false;
let onKey: ((event: KeyboardEvent) => void) | null = null;
let touchX: number | null = null;

/** Open the story, on its first card or on the card named by `start`. */
export function openStory(next: TabReport, start?: (typeof CARD_ORDER)[number]): void {
  report = next;
  plays += 1;
  index = start ? Math.max(0, CARD_ORDER.indexOf(start)) : 0;
  deepOpen = false;
  grid = false;
  const root = document.getElementById("tab-story");
  const landing = document.getElementById("tab-landing");
  if (!root) return;
  root.hidden = false;
  root.classList.remove("is-grid");
  if (landing) landing.hidden = true;
  document.body.style.overflow = "hidden";
  renderShell();
  bind();
  const close = document.getElementById("tab-story-close");
  close?.focus();
}

export function closeStory(): void {
  const root = document.getElementById("tab-story");
  const landing = document.getElementById("tab-landing");
  if (root) {
    root.hidden = true;
    root.replaceChildren();
  }
  if (landing) landing.hidden = false;
  document.body.style.overflow = "";
  unbind();
  document.getElementById("see-example")?.focus();
}

function renderShell(): void {
  const root = document.getElementById("tab-story");
  if (!root || !report) return;
  const note = report.example ? "Example data" : "On this device";
  root.innerHTML = `
    <header class="story-chrome">
      <div class="wordmark">The Tab</div>
      <div class="chrome-actions">
        <span class="chrome-note">${note}</span>
        <button type="button" id="tab-story-grid">All cards</button>
        <button type="button" id="tab-story-close">Close</button>
      </div>
    </header>
    <div class="stage">
      <div class="phone">
        <div class="phone-screen" id="tab-screen">
          <div class="progress" id="tab-progress"></div>
          <div class="cards" id="tab-cards"></div>
          <button type="button" class="hit prev" id="tab-prev" aria-label="Previous card"></button>
          <button type="button" class="hit next" id="tab-next" aria-label="Next card"></button>
          <button type="button" class="dig" id="tab-dig" aria-expanded="false">Dig deeper</button>
          <div class="sheet-bg" id="tab-sheet-bg"></div>
          <aside class="sheet" id="tab-sheet" role="dialog" aria-modal="true" aria-labelledby="tab-sheet-title">
            <div class="handle"></div>
            <button type="button" class="sheet-close" id="tab-sheet-close" aria-label="Close details">×</button>
            <div class="q" id="tab-sheet-q"></div>
            <h3 id="tab-sheet-title"></h3>
            <dl id="tab-sheet-dl"></dl>
            <p class="note" id="tab-sheet-note"></p>
            <p class="token-fn" id="tab-sheet-fn"></p>
          </aside>
        </div>
      </div>
      <p class="hint">Tap the edges, swipe, or use the arrow keys. Dig deeper is optional detail.</p>
    </div>
    <div class="grid-page" id="tab-grid"></div>
  `;
  mountCards();
  renderProgress();
  show(0, false);
}

function mountCards(): void {
  const cards = document.getElementById("tab-cards");
  if (!cards || !report) return;
  cards.innerHTML = CARD_ORDER.map((id, cardIndex) =>
    cardArticle(report as TabReport, id, cardIndex === index, plays),
  ).join("");
  mountSkylines(cards);
}

function renderProgress(): void {
  const progress = document.getElementById("tab-progress");
  if (!progress) return;
  progress.innerHTML = CARD_ORDER.map((_, cardIndex) => {
    const state = cardIndex < index ? "done" : cardIndex === index ? "active" : "";
    return `<i class="${state}"><em></em></i>`;
  }).join("");
}

function show(next: number, animate: boolean): void {
  index = Math.max(0, Math.min(CARD_ORDER.length - 1, next));
  document.querySelectorAll("#tab-cards .card").forEach((node, cardIndex) => {
    node.classList.toggle("on", cardIndex === index);
    node.classList.toggle("enter", cardIndex === index && animate);
  });
  // The 3D card needs the middle of the screen for dragging, so the tap zones shrink to the edges.
  document
    .getElementById("tab-screen")
    ?.classList.toggle("is-sky", CARD_ORDER[index] === "skyline");
  renderProgress();
  if (deepOpen) fillSheet();
}

function fillSheet(): void {
  if (!report) return;
  const id = CARD_ORDER[index] ?? "welcome";
  const sheet = report.deep[id];
  const q = document.getElementById("tab-sheet-q");
  const title = document.getElementById("tab-sheet-title");
  const list = document.getElementById("tab-sheet-dl");
  const note = document.getElementById("tab-sheet-note");
  const fn = document.getElementById("tab-sheet-fn");
  if (q) q.textContent = sheet.q;
  if (title) title.textContent = sheet.title;
  if (list) {
    list.innerHTML = sheet.rows
      .map(([label, value]) => `<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`)
      .join("");
  }
  if (note) note.textContent = sheet.note;
  if (fn) {
    fn.textContent = sheet.fn;
    fn.hidden = !sheet.fn;
  }
}

function setDeep(open: boolean): void {
  deepOpen = open;
  document.getElementById("tab-sheet")?.classList.toggle("on", open);
  document.getElementById("tab-sheet-bg")?.classList.toggle("on", open);
  const button = document.getElementById("tab-dig");
  if (button) {
    button.textContent = open ? "Hide detail" : "Dig deeper";
    button.setAttribute("aria-expanded", open ? "true" : "false");
  }
  if (open) fillSheet();
}

function setGrid(open: boolean): void {
  if (!report) return;
  grid = open;
  const root = document.getElementById("tab-story");
  root?.classList.toggle("is-grid", open);
  const button = document.getElementById("tab-story-grid");
  if (button) button.textContent = open ? "Story" : "All cards";
  const page = document.getElementById("tab-grid");
  if (!open || !page) return;
  page.innerHTML = `
    <div class="grid-head">
      <h2>The Tab</h2>
      <p>${report.example ? "Example card sequence. Time is the headline. Tokens stay in Dig deeper." : "Your card sequence. Time is the headline. Tokens stay in Dig deeper."}</p>
    </div>
    <div class="card-grid">
      ${CARD_ORDER.map(
        (id, cardIndex) =>
          `<div class="grid-item"><div class="grid-cap">${CARD_CAPS[cardIndex] ?? ""}</div><div class="grid-frame" data-fit><div class="grid-scale">${cardArticle(report as TabReport, id, true, plays)}</div></div></div>`,
      ).join("")}
    </div>
  `;
  fitFrames();
}

function fitFrames(): void {
  document.querySelectorAll<HTMLElement>("[data-fit]").forEach((frame) => {
    const scale = frame.clientWidth / 390;
    const inner = frame.querySelector<HTMLElement>(".grid-scale");
    if (inner) inner.style.transform = `scale(${scale})`;
  });
}

function bind(): void {
  unbind();
  document.getElementById("tab-story-close")?.addEventListener("click", closeStory);
  document.getElementById("tab-story-grid")?.addEventListener("click", () => setGrid(!grid));
  document.getElementById("tab-prev")?.addEventListener("click", () => {
    if (!deepOpen) show(index - 1, true);
  });
  document.getElementById("tab-next")?.addEventListener("click", () => {
    if (!deepOpen) show(index + 1, true);
  });
  document.getElementById("tab-dig")?.addEventListener("click", (event) => {
    event.stopPropagation();
    setDeep(!deepOpen);
  });
  document.getElementById("tab-sheet-bg")?.addEventListener("click", () => setDeep(false));
  document.getElementById("tab-sheet-close")?.addEventListener("click", () => setDeep(false));
  document.getElementById("tab-cards")?.addEventListener("click", onShareClick);
  const screen = document.getElementById("tab-screen");
  screen?.addEventListener(
    "touchstart",
    (event) => {
      touchX = event.changedTouches[0]?.screenX ?? null;
    },
    { passive: true },
  );
  screen?.addEventListener(
    "touchend",
    (event) => {
      if (touchX == null) return;
      const dx = (event.changedTouches[0]?.screenX ?? touchX) - touchX;
      touchX = null;
      if (Math.abs(dx) < 40) return;
      if (deepOpen) {
        setDeep(false);
        return;
      }
      show(index + (dx < 0 ? 1 : -1), true);
    },
    { passive: true },
  );
  onKey = (event: KeyboardEvent) => {
    const root = document.getElementById("tab-story");
    if (!root || root.hidden) return;
    if (event.key === "Escape") {
      if (grid) setGrid(false);
      else if (deepOpen) setDeep(false);
      else closeStory();
      return;
    }
    if (grid) return;
    if (event.key === "ArrowRight") {
      event.preventDefault();
      if (deepOpen) setDeep(false);
      else show(index + 1, true);
    } else if (event.key === "ArrowLeft") {
      if (deepOpen) setDeep(false);
      else show(index - 1, true);
    } else if (event.key === "d" || event.key === "D") {
      setDeep(!deepOpen);
    }
  };
  document.addEventListener("keydown", onKey);
  window.addEventListener("resize", fitFrames);
}

function unbind(): void {
  if (onKey) document.removeEventListener("keydown", onKey);
  onKey = null;
  window.removeEventListener("resize", fitFrames);
}

async function onShareClick(event: Event): Promise<void> {
  const target = event.target;
  if (!(target instanceof HTMLElement) || !report) return;
  const guessButton = target.closest<HTMLButtonElement>("[data-guess-share]");
  if (guessButton) {
    event.stopPropagation();
    await sendGuess(guessButton);
    return;
  }
  const button = target.closest<HTMLButtonElement>("[data-share]");
  if (!button) return;
  event.stopPropagation();
  const mode = button.dataset.share === "share" ? "share" : "download";
  const ready = document.querySelector(".card.on .share-ready");
  button.disabled = true;
  const message = await exportShareCard(report, mode);
  if (ready) ready.textContent = message;
  button.disabled = false;
}

/** Only on a press of "Add my guess anonymously": send the rounded numbers, nothing else. */
async function sendGuess(button: HTMLButtonElement): Promise<void> {
  if (!report || report.example || !hasGuess(report.guess)) return;
  button.disabled = true;
  button.textContent = "Adding…";
  try {
    const response = await fetch("/api/guess", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(shareFrom(report, report.guess)),
    });
    button.textContent = response.ok ? "Added. Thank you." : "Couldn't add it right now.";
    if (!response.ok) button.disabled = false;
  } catch {
    button.textContent = "Couldn't add it right now.";
    button.disabled = false;
  }
}
