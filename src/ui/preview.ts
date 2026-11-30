import { mosaicSvg } from "./mosaic";

/** Draw the hero figure: the year as hexagons, with 26 picked out in lime. A click plays the example. */
export function mountHeroPreview(onPlay: () => void): void {
  const holder = document.getElementById("hero-mosaic");
  const button = document.getElementById("hero-preview");
  if (holder) holder.innerHTML = mosaicSvg();
  button?.addEventListener("click", onPlay);
}
