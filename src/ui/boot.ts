import { decodeTabFragment } from "../core/bundle";
import { esc, formatDuration } from "../core/format";
import { exampleReport } from "../core/example";
import { buildReport } from "../core/metrics/report";
import { chipsFor, intakeFiles, type SourceChip } from "../core/parse/intake";
import type { ParseIssue, PlanPrices, SourceId, TabEvent } from "../core/types";
import { closeStory, openStory } from "./player";
import { mountAnswers, mountHeroPreview } from "./preview";

let events: TabEvent[] = [];
let issues: ParseIssue[] = [];

export function bootTab(): void {
  const see = document.getElementById("see-example");
  const sample = document.getElementById("try-sample");
  const browse = document.getElementById("tab-browse");
  const input = document.getElementById("tab-files");
  const drop = document.getElementById("tab-drop");
  const play = document.getElementById("tab-play");
  const reset = document.getElementById("tab-reset");
  const pasteToggle = document.getElementById("tab-paste-toggle");
  const paste = document.getElementById("tab-paste");
  const pasteUse = document.getElementById("tab-paste-use");

  mountPicker();
  const playExample = () => openStory(exampleReport());
  see?.addEventListener("click", playExample);
  sample?.addEventListener("click", playExample);
  mountHeroPreview(playExample);
  mountAnswers(exampleReport(), (card) => openStory(exampleReport(), card));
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
      if (files.length === 0) {
        const status = document.getElementById("tab-status");
        if (status) {
          status.textContent =
            "That drop didn't include a file. Choose the ZIP, CSV, or .jsonl itself.";
        }
        return;
      }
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
  status?.classList.remove("is-ready");
  for (const [index, file] of files.entries()) {
    if (status) {
      const count = files.length > 1 ? `${index + 1} of ${files.length}: ` : "";
      status.textContent = `Reading ${count}${file.name} (${sizeLabel(file.size)}) on this device. Nothing is uploaded.`;
    }
    // Let the status paint before a big file blocks the page.
    await new Promise((resolve) => setTimeout(resolve, 30));
    const bytes = new Uint8Array(await file.arrayBuffer());
    addParsed([{ name: file.name, bytes }], index < files.length - 1);
  }
}

function addParsed(files: { name: string; bytes: Uint8Array }[], more = false): void {
  const intake = intakeFiles(files);
  events = events.concat(intake.events);
  issues = issues.concat(intake.issues);
  if (!more) paint(intake.events.length > 0);
}

function sizeLabel(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(bytes < 10 * 1024 * 1024 ? 1 : 0)} MB`;
}

const PICK_KEY = "the-tab:picked";

/** Step 1: show only the tools they use. Remembered on this device only. */
function mountPicker(): void {
  const buttons = [...document.querySelectorAll<HTMLButtonElement>("[data-pick]")];
  if (buttons.length === 0) return;
  let picked = new Set<string>();
  try {
    const saved = localStorage.getItem(PICK_KEY);
    if (saved) picked = new Set(JSON.parse(saved) as string[]);
  } catch {
    picked = new Set();
  }
  const apply = () => {
    for (const button of buttons) {
      button.setAttribute("aria-pressed", String(picked.has(button.dataset.pick ?? "")));
    }
    document.querySelectorAll<HTMLElement>(".source-card[data-source]").forEach((card) => {
      card.hidden = picked.size > 0 && !picked.has(card.dataset.source ?? "");
    });
    const later = document.getElementById("later-note");
    if (later) {
      const slow = picked.size === 0 || picked.has("chatgpt") || picked.has("claude");
      later.hidden = !slow;
    }
    try {
      localStorage.setItem(PICK_KEY, JSON.stringify([...picked]));
    } catch {
      // Private windows can block storage. The picker still works for this visit.
    }
  };
  for (const button of buttons) {
    button.addEventListener("click", () => {
      const id = button.dataset.pick ?? "";
      if (picked.has(id)) picked.delete(id);
      else picked.add(id);
      apply();
    });
  }
  apply();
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

function paint(fresh = false): void {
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
    status.classList.remove("is-ready");
    play?.classList.remove("is-ready");
    status.textContent = issues.length
      ? "Nothing usable in those files yet. The notes below say what to try."
      : "No files yet.";
    return;
  }
  const preview = buildReport(events, { plans: readPlans() });
  const found = chips
    .map((chip) => `${chip.name} · ${chip.count.toLocaleString("en-US")} ${chip.unit}`)
    .join(", ");
  status.textContent = `Ready: ${found}. ${preview.year}, ${formatDuration(preview.hours)} modeled. Press Play, or drop more files to add them. Nothing has left this device.`;
  status.classList.add("is-ready");
  play?.classList.add("is-ready");
  if (fresh && play instanceof HTMLButtonElement) {
    play.scrollIntoView({ behavior: "smooth", block: "center" });
    play.focus({ preventScroll: true });
  }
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
