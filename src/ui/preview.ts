import type { TabReport } from "../core/types";
import { CARD_ORDER } from "./cards";
import { mosaicSvg } from "./mosaic";

/** Draw the hero figure: the year as hexagons, with 26 picked out in lime. A click plays the example. */
export function mountHeroPreview(onPlay: () => void): void {
  const holder = document.getElementById("hero-mosaic");
  const button = document.getElementById("hero-preview");
  if (holder) holder.innerHTML = mosaicSvg();
  button?.addEventListener("click", onPlay);
}

type CardId = (typeof CARD_ORDER)[number];

/** Fill the four answer cards from the sample, so the landing shows only numbers the sample produces. Each card opens its own card in the sample. */
export function mountAnswers(sample: TabReport, onOpen: (card: CardId) => void): void {
  const fill = (key: string, text: string) => {
    const node = document.querySelector(`.ask [data-fill="${key}"]`);
    if (node) node.textContent = text;
  };
  const tools = sample.tools.length;
  fill("hours", `${Math.round(sample.hours).toLocaleString("en-US")} hours`);
  fill("hoursNote", `across ${tools} tool${tools === 1 ? "" : "s"}`);
  if (sample.costPerUseful) fill("cost", sample.costPerUseful);
  if (sample.right.available) fill("right", `${sample.right.pct}%`);
  if (sample.funnel.available && sample.funnel.started > 0) {
    const pct = Math.round((sample.funnel.useful / sample.funnel.started) * 100);
    fill("useful", `${pct}%`);
    fill(
      "usefulNote",
      `of ${sample.funnel.started.toLocaleString("en-US")} ${sample.chatNoun} ended useful`,
    );
  }
  document.querySelectorAll<HTMLButtonElement>(".ask-card").forEach((button) => {
    const card = button.dataset.card as CardId | undefined;
    if (card && (CARD_ORDER as string[]).includes(card)) {
      button.addEventListener("click", () => onOpen(card));
    }
  });
}
