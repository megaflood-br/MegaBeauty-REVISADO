import { parseHHmm } from "@/lib/dates";

export interface TimelineEventInput {
  id: string;
  startMin: number;
  endMin: number;
}

export interface TimelinePositionedEvent<T extends TimelineEventInput> {
  item: T;
  startMin: number;
  endMin: number;
  visualEndMin: number;
  col: number;
  colCount: number;
}

export interface TimelineHourSlot {
  startMin: number;
  endMin: number;
  label: string;
  halfLabel: string;
}

export interface CurrentTimeIndicator {
  visible: boolean;
  topPx: number;
  label: string;
}

const DEFAULT_OPEN_MIN = 8 * 60;
const DEFAULT_CLOSE_MIN = 20 * 60;
const MIN_DURATION_VISUAL_MIN = 20;

function pad2(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(2, "0");
}

export function formatMinutesHHmm(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(24 * 60, Math.round(totalMinutes)));
  const hours = Math.floor(clamped / 60);
  const mins = clamped % 60;
  return `${pad2(hours)}:${pad2(mins)}`;
}

function safeParseTime(hhmm: string | null | undefined, fallback: number): number {
  if (!hhmm || !/^\d{1,2}:\d{2}$/.test(hhmm.trim())) return fallback;
  const parsed = parseHHmm(hhmm.trim());
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > 24 * 60) return fallback;
  return parsed;
}

/**
 * Computes full-hour start/end boundaries (in minutes from midnight) for the
 * mobile day timeline grid, starting from salon open/close hours and expanding
 * automatically if any appointment sits outside normal business hours.
 */
export function computeMobileTimelineBounds(
  openTime: string | null | undefined,
  closeTime: string | null | undefined,
  events: ReadonlyArray<Pick<TimelineEventInput, "startMin" | "endMin">>,
): { startMin: number; endMin: number } {
  let openMin = safeParseTime(openTime, DEFAULT_OPEN_MIN);
  let closeMin = safeParseTime(closeTime, DEFAULT_CLOSE_MIN);

  if (closeMin <= openMin) {
    openMin = DEFAULT_OPEN_MIN;
    closeMin = DEFAULT_CLOSE_MIN;
  }

  let earliest = openMin;
  let latest = closeMin;

  for (const ev of events) {
    if (Number.isFinite(ev.startMin) && ev.startMin < earliest) {
      earliest = ev.startMin;
    }
    if (Number.isFinite(ev.endMin) && ev.endMin > latest) {
      latest = ev.endMin;
    }
  }

  const snappedStart = Math.max(0, Math.floor(earliest / 60) * 60);
  let snappedEnd = Math.min(24 * 60, Math.ceil(latest / 60) * 60);

  if (snappedEnd - snappedStart < 120) {
    snappedEnd = Math.min(24 * 60, snappedStart + 120);
  }

  return { startMin: snappedStart, endMin: snappedEnd };
}

/** Builds whole-hour grid rows from startMin up to endMin. */
export function buildTimelineHourSlots(startMin: number, endMin: number): TimelineHourSlot[] {
  const slots: TimelineHourSlot[] = [];
  for (let m = startMin; m < endMin; m += 60) {
    slots.push({
      startMin: m,
      endMin: Math.min(endMin, m + 60),
      label: formatMinutesHHmm(m),
      halfLabel: formatMinutesHHmm(m + 30),
    });
  }
  return slots;
}

/**
 * Google Calendar–style overlap partitioning.
 * Connected overlapping clusters are laid out into side-by-side columns.
 * Back-to-back appointments (end === next.start) do not overlap and stay full width.
 */
export function layoutTimelineEvents<T extends TimelineEventInput>(
  events: ReadonlyArray<T>,
): Array<TimelinePositionedEvent<T>> {
  if (events.length === 0) return [];

  const normalized = events
    .map((item) => {
      const startMin = Math.max(0, Math.min(24 * 60 - 5, item.startMin));
      const rawEnd = Math.max(startMin + 5, Math.min(24 * 60, item.endMin));
      const visualEndMin = Math.min(24 * 60, Math.max(rawEnd, startMin + MIN_DURATION_VISUAL_MIN));
      return { item, startMin, endMin: rawEnd, visualEndMin };
    })
    .sort((a, b) => {
      if (a.startMin !== b.startMin) return a.startMin - b.startMin;
      return b.endMin - a.endMin;
    });

  const positioned: Array<TimelinePositionedEvent<T>> = [];
  let cluster: typeof normalized = [];
  let clusterEnd = -1;

  const flushCluster = () => {
    if (cluster.length === 0) return;
    const colEnds: number[] = [];
    const assigned: Array<{ entry: (typeof normalized)[number]; col: number }> = [];

    for (const entry of cluster) {
      let chosenCol = -1;
      for (let i = 0; i < colEnds.length; i++) {
        if (colEnds[i] <= entry.startMin) {
          chosenCol = i;
          break;
        }
      }
      if (chosenCol === -1) {
        chosenCol = colEnds.length;
        colEnds.push(entry.endMin);
      } else {
        colEnds[chosenCol] = entry.endMin;
      }
      assigned.push({ entry, col: chosenCol });
    }

    const colCount = Math.max(1, colEnds.length);
    for (const { entry, col } of assigned) {
      positioned.push({
        item: entry.item,
        startMin: entry.startMin,
        endMin: entry.endMin,
        visualEndMin: entry.visualEndMin,
        col,
        colCount,
      });
    }
    cluster = [];
    clusterEnd = -1;
  };

  for (const entry of normalized) {
    if (cluster.length === 0) {
      cluster = [entry];
      clusterEnd = entry.endMin;
      continue;
    }
    if (entry.startMin < clusterEnd) {
      cluster.push(entry);
      if (entry.endMin > clusterEnd) {
        clusterEnd = entry.endMin;
      }
    } else {
      flushCluster();
      cluster = [entry];
      clusterEnd = entry.endMin;
    }
  }
  flushCluster();

  return positioned;
}

/** Computes vertical position and height (px) of an appointment block in the grid. */
export function computeEventBox(
  startMin: number,
  visualEndMin: number,
  gridStartMin: number,
  pxPerHour: number,
  minHeightPx = 30,
): { topPx: number; heightPx: number } {
  const topPx = Math.max(0, ((startMin - gridStartMin) / 60) * pxPerHour);
  const rawHeight = ((visualEndMin - startMin) / 60) * pxPerHour;
  return {
    topPx,
    heightPx: Math.max(minHeightPx, rawHeight - 2),
  };
}

/** Computes visibility, pixel offset, and HH:mm label for the live current-time line. */
export function computeCurrentTimeIndicator(
  nowMin: number,
  startMin: number,
  endMin: number,
  pxPerHour: number,
): CurrentTimeIndicator {
  const label = formatMinutesHHmm(nowMin);
  if (!Number.isFinite(nowMin) || nowMin < startMin || nowMin > endMin) {
    return { visible: false, topPx: 0, label };
  }
  return {
    visible: true,
    topPx: ((nowMin - startMin) / 60) * pxPerHour,
    label,
  };
}
