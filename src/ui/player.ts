import type { TabReport } from "../core/types";
import { CARD_CAPS, CARD_ORDER, cardArticle } from "./cards";
import { esc } from "../core/format";
import { exportShareCard, exportSummaryImage } from "./share";
import { summaryHtml } from "./summary";
import { hasGuess, shareFrom } from "../core/guess";
import { mountSkylines } from "./skyline";

let report: TabReport | null = null;
let index = 0;
/** How many times a story has opened on this page. The hours card rotates its comparison on each replay. */
let plays = -1;
let deepOpen = false;
let summary = false;
const HINT_KEY = "the-tab:nav-hint";
let onKey: ((event: KeyboardEvent) => void) | null = null;
let touchX: number | null = null;

/** Open the story, on its first card or on the card named by `start`. */
export function openStory(next: TabReport, start?: (typeof CARD_ORDER)[number]): void {
  report = next;
  plays += 1;
  index = start ? Math.max(0, CARD_ORDER.indexOf(start)) : 0;
  deepOpen = false;
  summary = false;
  const root = document.getElementById("tab-story");
  const landing = document.getElementById("tab-landing");
  if (!root) return;
  root.hidden = false;
  root.classList.remove("is-summary");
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
  const chapters = CARD_CAPS.map((cap, cardIndex) => {
    const [num, ...name] = cap.split(" ");
    return `<button type="button" data-go="${cardIndex}"><span class="ch-n">${num}</span><span class="ch-name">${name.join(" ")}</span></button>`;
  }).join("");
  root.innerHTML = `
    <header class="story-chrome">
      <div class="wordmark">The Tab</div>
      <div class="chrome-actions">
        <span class="chrome-note">${note}</span>
        <button type="button" id="tab-story-sum" aria-pressed="false">See it all</button>
        <button type="button" id="tab-story-close">Close</button>
      </div>
    </header>
    <div class="stage">
      <nav class="chapters" aria-label="Cards">
        ${chapters}
        <button type="button" class="ch-all" data-summary><span class="ch-n">All</span><span class="ch-name">See it all</span></button>
      </nav>
      <div class="deck">
        <button type="button" class="arrow prev" id="tab-arrow-prev" aria-label="Previous card">${CHEVRON_LEFT}</button>
        <div class="phone">
          <div class="phone-screen" id="tab-screen">
            <div class="progress" id="tab-progress" role="group" aria-label="Jump to a card"></div>
            <div class="cards" id="tab-cards"></div>
            <button type="button" class="hit prev" id="tab-prev" aria-label="Previous card" tabindex="-1"></button>
            <button type="button" class="hit next" id="tab-next" aria-label="Next card" tabindex="-1"></button>
            <p class="nav-hint" id="tab-hint" hidden></p>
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
        <button type="button" class="arrow next" id="tab-arrow-next" aria-label="Next card">${CHEVRON_RIGHT}</button>
        <p class="deck-meta" id="tab-meta" aria-live="polite"></p>
      </div>
      <aside class="side-detail" aria-label="Dig deeper">
        <p class="side-kicker">Dig deeper</p>
        <div class="q" id="tab-side-q"></div>
        <h3 id="tab-side-title"></h3>
        <dl id="tab-side-dl"></dl>
        <p class="note" id="tab-side-note"></p>
        <p class="token-fn" id="tab-side-fn"></p>
      </aside>
    </div>
    <div class="sum-page" id="tab-sum"></div>
  `;
  mountCards();
  renderProgress();
  show(index, false);
  showHint();
}

const CHEVRON_LEFT = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const CHEVRON_RIGHT = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

/** A one-time nudge on the first card, so nobody wonders how to move on. */
function showHint(): void {
  const hint = document.getElementById("tab-hint");
  if (!hint || index !== 0 || hintSeen()) return;
  const touch = window.matchMedia?.("(pointer: coarse)").matches ?? false;
  hint.textContent = touch ? "Tap the right side or swipe →" : "Press → or click the arrows";
  hint.hidden = false;
}

function hideHint(): void {
  const hint = document.getElementById("tab-hint");
  if (!hint || hint.hidden) return;
  hint.hidden = true;
  try {
    window.localStorage.setItem(HINT_KEY, "1");
  } catch {
    // Private windows can refuse storage. The hint then shows again next time, which is fine.
  }
}

function hintSeen(): boolean {
  try {
    return window.localStorage.getItem(HINT_KEY) === "1";
  } catch {
    return false;
  }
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
    const name = (CARD_CAPS[cardIndex] ?? "").replace(/^\d+ /, "");
    return `<button type="button" data-go="${cardIndex}" aria-label="Card ${cardIndex + 1} of ${CARD_ORDER.length}: ${name}"${cardIndex === index ? ` aria-current="step"` : ""}><i class="${state}"><em></em></i></button>`;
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
  const last = index === CARD_ORDER.length - 1;
  const prev = document.getElementById("tab-arrow-prev") as HTMLButtonElement | null;
  if (prev) prev.disabled = index === 0;
  const nextArrow = document.getElementById("tab-arrow-next");
  nextArrow?.setAttribute("aria-label", last ? "See it all on one page" : "Next card");
  nextArrow?.classList.toggle("is-last", last);
  const meta = document.getElementById("tab-meta");
  if (meta) {
    const name = (CARD_CAPS[index] ?? "").replace(/^\d+ /, "");
    meta.textContent = `${index + 1} of ${CARD_ORDER.length} · ${name}`;
  }
  document.querySelectorAll<HTMLElement>(".chapters [data-go]").forEach((node) => {
    const on = Number(node.dataset.go) === index;
    node.classList.toggle("on", on);
    if (on) node.setAttribute("aria-current", "step");
    else node.removeAttribute("aria-current");
  });
  if (animate) hideHint();
  fillSheet();
}

function go(step: number): void {
  if (deepOpen) {
    setDeep(false);
    return;
  }
  if (step > 0 && index === CARD_ORDER.length - 1) {
    hideHint();
    setSummary(true);
    return;
  }
  show(index + step, true);
}

function fillSheet(): void {
  if (!report) return;
  const id = CARD_ORDER[index] ?? "welcome";
  const sheet = report.deep[id];
  for (const prefix of ["tab-sheet", "tab-side"]) {
    const q = document.getElementById(`${prefix}-q`);
    const title = document.getElementById(`${prefix}-title`);
    const list = document.getElementById(`${prefix}-dl`);
    const note = document.getElementById(`${prefix}-note`);
    const fn = document.getElementById(`${prefix}-fn`);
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

function setSummary(open: boolean): void {
  if (!report) return;
  summary = open;
  if (open && deepOpen) setDeep(false);
  const root = document.getElementById("tab-story");
  root?.classList.toggle("is-summary", open);
  const button = document.getElementById("tab-story-sum");
  if (button) {
    button.textContent = open ? "Back to cards" : "See it all";
    button.setAttribute("aria-pressed", open ? "true" : "false");
  }
  const page = document.getElementById("tab-sum");
  if (!page) return;
  if (!open) {
    page.replaceChildren();
    return;
  }
  page.innerHTML = summaryHtml(report);
  page.scrollTop = 0;
  page.querySelector<HTMLElement>(".sum-btn")?.focus();
}

async function saveSummary(button: HTMLButtonElement): Promise<void> {
  if (!report) return;
  const status = document.querySelector(".sum-status");
  button.disabled = true;
  const message = await exportSummaryImage(report, "download");
  if (status) status.textContent = message;
  button.disabled = false;
}

/** One click handler for every jump: chapter list, progress bar, summary tiles and "See it all". */
function onJump(event: Event): void {
  const target = event.target;
  if (!(target instanceof HTMLElement)) return;
  const save = target.closest<HTMLButtonElement>("[data-summary-save]");
  if (save) {
    void saveSummary(save);
    return;
  }
  if (target.closest("[data-summary-play]")) {
    setSummary(false);
    return;
  }
  if (target.closest("[data-summary]")) {
    event.stopPropagation();
    hideHint();
    setSummary(true);
    return;
  }
  const jump = target.closest<HTMLElement>("[data-go]");
  if (!jump) return;
  event.stopPropagation();
  if (summary) setSummary(false);
  if (deepOpen) setDeep(false);
  show(Number(jump.dataset.go), true);
}

function bind(): void {
  unbind();
  document.getElementById("tab-story-close")?.addEventListener("click", closeStory);
  document.getElementById("tab-story-sum")?.addEventListener("click", () => setSummary(!summary));
  document.querySelector("#tab-story .stage")?.addEventListener("click", onJump);
  document.getElementById("tab-sum")?.addEventListener("click", onJump);
  document.getElementById("tab-prev")?.addEventListener("click", () => go(-1));
  document.getElementById("tab-next")?.addEventListener("click", () => go(1));
  document.getElementById("tab-arrow-prev")?.addEventListener("click", () => go(-1));
  document.getElementById("tab-arrow-next")?.addEventListener("click", () => go(1));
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
      go(dx < 0 ? 1 : -1);
    },
    { passive: true },
  );
  onKey = (event: KeyboardEvent) => {
    const root = document.getElementById("tab-story");
    if (!root || root.hidden) return;
    if (event.key === "Escape") {
      if (summary) setSummary(false);
      else if (deepOpen) setDeep(false);
      else closeStory();
      return;
    }
    if (summary) return;
    if (event.key === "ArrowRight") {
      event.preventDefault();
      go(1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      go(-1);
    } else if (event.key === "d" || event.key === "D") {
      setDeep(!deepOpen);
    }
  };
  document.addEventListener("keydown", onKey);
}

function unbind(): void {
  if (onKey) document.removeEventListener("keydown", onKey);
  onKey = null;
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
