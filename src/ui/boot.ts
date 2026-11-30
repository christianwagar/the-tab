import { buildReport } from "../core/metrics/report";
import { parseExports } from "../core/parse/index";
import type { PlanPrices, SourceId, TabEvent } from "../core/types";
import { formatHours } from "../core/format";
import { exampleReport } from "../core/example";
import { closeStory, openStory } from "./player";
import { mountHeroPreview } from "./preview";

let events: TabEvent[] = [];

export function bootTab(): void {
  const see = document.getElementById("see-example");
  const browse = document.getElementById("tab-browse");
  const input = document.getElementById("tab-files");
  const drop = document.getElementById("tab-drop");
  const play = document.getElementById("tab-play");
  const reset = document.getElementById("tab-reset");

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
    closeStory();
    paintStatus();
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
    field.addEventListener("change", () => paintStatus());
  });
}

async function ingest(files: File[]): Promise<void> {
  const status = document.getElementById("tab-status");
  if (files.length === 0) return;
  if (status) status.textContent = "Reading files on this device…";
  await new Promise((resolve) => setTimeout(resolve, 20));
  const parsed = parseExports(
    await Promise.all(
      files.map(async (file) => ({
        name: file.name,
        bytes: new Uint8Array(await file.arrayBuffer()),
      })),
    ),
  );
  events = parsed.events;
  paintStatus(parsed.issues);
}

function paintStatus(issues: { file: string; message: string }[] = []): void {
  const status = document.getElementById("tab-status");
  const issueList = document.getElementById("tab-issues");
  const play = document.getElementById("tab-play");
  if (play instanceof HTMLButtonElement) play.disabled = events.length === 0;
  if (issueList) {
    issueList.innerHTML = issues
      .map(
        (issue) =>
          `<li><strong>${escapeHtml(issue.file)}</strong>: ${escapeHtml(issue.message)}</li>`,
      )
      .join("");
  }
  if (!status) return;
  if (events.length === 0) {
    status.textContent = issues.length ? "Nothing usable in those files." : "No files yet.";
    return;
  }
  const preview = buildReport(events, { plans: readPlans() });
  status.textContent = `${events.length.toLocaleString("en-US")} events from this device. ${preview.year} is the year on the tab, with ${formatHours(preview.hours)} modeled hours.`;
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

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => {
    switch (char) {
      case "&":
        return "&amp;";
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case '"':
        return "&quot;";
      default:
        return "&#39;";
    }
  });
}
