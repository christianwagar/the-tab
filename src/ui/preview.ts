import { exampleReport } from "../core/example";
import type { CardId } from "../core/types";
import { cardArticle } from "./cards";

/** Cards fanned in the hero, back to front. The last one sits on top. */
const HERO_CARDS: CardId[] = ["persona", "activity", "hours"];

/** Render a few real example cards into the landing hero. */
export function mountHeroPreview(onPlay: () => void): void {
  const stack = document.getElementById("hero-stack");
  const button = document.getElementById("hero-preview");
  if (!stack) return;
  const report = exampleReport();
  stack.innerHTML = HERO_CARDS.map(
    (id) =>
      `<span class="preview-frame" aria-hidden="true"><span class="grid-scale">${cardArticle(report, id, true)}</span></span>`,
  ).join("");
  fit(stack);
  window.addEventListener("resize", () => fit(stack));
  button?.addEventListener("click", onPlay);
}

function fit(stack: HTMLElement): void {
  stack.style.setProperty("--fit", String(stack.clientWidth / 390));
}
