import { readdirSync } from "node:fs";
import { join } from "node:path";

/**
 * Claude Code transcripts live in <config>/projects/**\/*.jsonl.
 * CLAUDE_CONFIG_DIR replaces ~/.claude when it is set.
 * Cursor usage is a dashboard CSV, not a local log, so it is not scanned.
 * Codex rollouts use a different line shape and are not scanned.
 */
export function findClaudeCodeLogs(
  home: string,
  env: Record<string, string | undefined>,
): string[] {
  const configured = env.CLAUDE_CONFIG_DIR?.trim();
  const root = configured ? configured : join(home, ".claude");
  return walkJsonl(join(root, "projects"));
}

function walkJsonl(dir: string): string[] {
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return [];
  }
  const found: string[] = [];
  for (const entry of entries) {
    if (entry.name.startsWith(".")) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) found.push(...walkJsonl(full));
    else if (entry.isFile() && entry.name.endsWith(".jsonl")) found.push(full);
  }
  return found.sort();
}
