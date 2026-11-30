import { decodeTabFragment } from "../core/bundle";
import { esc, formatDuration } from "../core/format";
import { exampleReport } from "../core/example";
import { buildReport } from "../core/metrics/report";
import { chipsFor, intakeFiles, type SourceChip } from "../core/parse/intake";
import type { ParseIssue, PlanPrices, SourceId, TabEvent } from "../core/types";
import { closeStory, openStory } from "./player";
import { mountHeroPreview } from "./preview";

let events: TabEvent[] = [];
let issues: ParseIssue[] = [];

export function bootTab(): void {
  const see = document.getElementById("see-example");
  const browse = document.getElementById("tab-browse");
  const input = document.getElementById("tab-files");
  const drop = document.getElementById("tab-drop");
  const play = document.getElementById("tab-play");
  const reset = document.getElementById("tab-reset");
  const pasteToggle = document.getElementById("tab-paste-toggle");
  const paste = document.getElementById("tab-paste");
  const pasteUse = document.getElementById("tab-paste-use");

  const playExample = () => openStory(exampleReport());
  see?.addEventListener("click", playExample);
  mountHeroPreview(playExample);
  browse?.addEventListener("click", () => input?.click());
  input?.addEventListener("change", () => {
    const files = input instanceof HTMLInputElement ? [...(input.files ?? [])] : [];
    void ingest(files);
    if (input instanceof HTMLInputElement) input.value = "";
  });
  play?.addEventListener("click", () => {
    if (events.length === 0) return;
    openStory(buildReport(events, { plans: readPlans() }));
  });
  reset?.addEventListener("click", () => {
    events = [];
    issues = [];
    closeStory();
    const box = document.getElementById("tab-paste-text");
    if (box instanceof HTMLTextAreaElement) box.value = "";
    paint();
  });
  pasteToggle?.addEventListener("click", () => {
    if (!paste) return;
    paste.hidden = !paste.hidden;
    if (!paste.hidden) document.getElementById("tab-paste-text")?.focus();
  });
  pasteUse?.addEventListener("click", () => {
    const box = document.getElementById("tab-paste-text");
    const text = box instanceof HTMLTextAreaElement ? box.value.trim() : "";
    if (!text) return;
    addParsed([{ name: "pasted.csv", bytes: new TextEncoder().encode(text) }]);
  });

  if (drop) {
    drop.addEventListener("dragover", (event) => {
      event.preventDefault();
      drop.classList.add("is-over");
    });
    drop.addEventListener("dragleave", () => drop.classList.remove("is-over"));
    drop.addEventListener("drop", (event) => {
      event.preventDefault();
      drop.classList.remove("is-over");
      const files = [...(event.dataTransfer?.files ?? [])];
      void ingest(files);
    });
  }

  document.querySelectorAll<HTMLInputElement>("[data-plan]").forEach((field) => {
    field.addEventListener("change", () => paint());
  });

  const fromLink = readFragment();
  if (fromLink) {
    events = fromLink.events;
    issues = fromLink.issues;
    paint();
    if (events.length > 0) openStory(buildReport(events, { plans: readPlans() }));
    const clean = `${location.origin}${location.pathname}${location.search}`;
    history.replaceState(null, "", clean);
    if (location.hash) location.hash = "";
  }
}

async function ingest(files: File[]): Promise<void> {
  if (files.length === 0) return;
  const status = document.getElementById("tab-status");
  if (status) status.textContent = "Reading files on this device…";
  await new Promise((resolve) => setTimeout(resolve, 20));
  const prepared = await Promise.all(
    files.map(async (file) => ({
      name: file.name,
      bytes: new Uint8Array(await file.arrayBuffer()),
    })),
  );
  addParsed(prepared);
}

function addParsed(files: { name: string; bytes: Uint8Array }[]): void {
  const intake = intakeFiles(files);
  events = events.concat(intake.events);
  issues = issues.concat(intake.issues);
  paint();
}

function readFragment(): { events: TabEvent[]; issues: ParseIssue[] } | null {
  const hash = location.hash;
  if (!hash.startsWith("#data=")) return null;
  const payload = hash.slice("#data=".length);
  try {
    return decodeTabFragment(decodeURIComponent(payload));
  } catch {
    return decodeTabFragment(payload);
  }
}

function paint(): void {
  const status = document.getElementById("tab-status");
  const issueList = document.getElementById("tab-issues");
  const play = document.getElementById("tab-play");
  const chips = chipsFor(events);
  paintChips(chips);
  if (play instanceof HTMLButtonElement) play.disabled = events.length === 0;
  if (issueList) {
    issueList.innerHTML = issues
      .map((issue) => `<li><strong>${esc(issue.file)}</strong>: ${esc(issue.message)}</li>`)
      .join("");
  }
  if (!status) return;
  if (events.length === 0) {
    status.textContent = issues.length ? "Nothing usable in those files." : "No files yet.";
    return;
  }
  const preview = buildReport(events, { plans: readPlans() });
  const found = chips
    .map((chip) => `${chip.name} · ${chip.count.toLocaleString("en-US")} ${chip.unit}`)
    .join(", ");
  status.textContent = `${found}. ${preview.year} is the year on the tab, with ${formatDuration(preview.hours)} modeled. Still on this device.`;
}

function paintChips(chips: SourceChip[]): void {
  const list = document.getElementById("tab-chips");
  if (!list) return;
  list.innerHTML = chips
    .map(
      (chip) =>
        `<li><strong>${esc(chip.name)}</strong> ${chip.count.toLocaleString("en-US")} ${chip.unit}</li>`,
    )
    .join("");
}

function readPlans(): PlanPrices {
  const plans: PlanPrices = {};
  document.querySelectorAll<HTMLInputElement>("[data-plan]").forEach((field) => {
    const source = field.dataset.plan as SourceId | undefined;
    if (!source) return;
    const value = Number(field.value);
    if (Number.isFinite(value) && value > 0) plans[source] = value;
  });
  return plans;
}
