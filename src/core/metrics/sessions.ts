import type { Assumptions } from "../assumptions";
import { clamp } from "../format";
import type { SourceId, TabEvent } from "../types";

export interface Session {
  source: SourceId;
  start: string;
  end: string;
  minutes: number;
  events: TabEvent[];
}

/**
 * Group events into sessions per product. A gap larger than
 * sessionGapMinutes starts a new session. Duration is the span from the
 * first timestamp to the last, then lifted to the floor and cut at the cap.
 */
export function buildSessions(events: TabEvent[], config: Assumptions): Session[] {
  const bySource = new Map<SourceId, TabEvent[]>();
  for (const event of events) {
    if (!event.timestamp) continue;
    const list = bySource.get(event.source) ?? [];
    list.push(event);
    bySource.set(event.source, list);
  }

  const sessions: Session[] = [];
  const gapMs = config.sessionGapMinutes * 60_000;
  for (const [source, list] of bySource) {
    const sorted = [...list].sort((a, b) => a.timestamp.localeCompare(b.timestamp));
    let current: TabEvent[] = [];
    for (const event of sorted) {
      const previous = current[current.length - 1];
      if (!previous) {
        current = [event];
        continue;
      }
      const gap = new Date(event.timestamp).getTime() - new Date(previous.timestamp).getTime();
      if (!Number.isFinite(gap) || gap > gapMs) {
        sessions.push(closeSession(source, current, config));
        current = [event];
      } else {
        current.push(event);
      }
    }
    if (current.length > 0) sessions.push(closeSession(source, current, config));
  }
  return sessions;
}

function closeSession(source: SourceId, events: TabEvent[], config: Assumptions): Session {
  const start = events[0]?.timestamp ?? "";
  const end = events[events.length - 1]?.timestamp ?? start;
  const span = (new Date(end).getTime() - new Date(start).getTime()) / 60_000;
  const minutes = clamp(
    Number.isFinite(span) ? span : 0,
    config.sessionFloorMinutes,
    config.sessionCapMinutes,
  );
  return { source, start, end, minutes, events };
}
