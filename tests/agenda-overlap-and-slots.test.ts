import { describe, expect, it } from "vitest";
import {
  AGENDA_SLOT_MINUTE_OPTIONS,
  agendaSlotHeightPx,
  computeOverlapClusterLayout,
  formatConflictSummary,
  normalizeSlotMinutes,
  shouldShowAgendaSlotLabel,
} from "@/lib/appointments";

describe("agenda slot spacing (5 to 45 min)", () => {
  it("exposes every 5-minute step from 5 to 45", () => {
    expect([...AGENDA_SLOT_MINUTE_OPTIONS]).toEqual([5, 10, 15, 20, 25, 30, 35, 40, 45]);
  });

  it("normalizes, rounds to 5-min steps, clamps to [5, 45], and falls back on invalid inputs", () => {
    expect(normalizeSlotMinutes("5")).toBe(5);
    expect(normalizeSlotMinutes("25")).toBe(25);
    expect(normalizeSlotMinutes("45")).toBe(45);
    expect(normalizeSlotMinutes(13)).toBe(15);
    expect(normalizeSlotMinutes(2)).toBe(5);
    expect(normalizeSlotMinutes(60)).toBe(45);
    expect(normalizeSlotMinutes("invalid", 30)).toBe(30);
    expect(normalizeSlotMinutes(undefined)).toBe(15);
  });

  it("scales slot row heights monotonically across 5..45 min", () => {
    const heights = AGENDA_SLOT_MINUTE_OPTIONS.map((step) => agendaSlotHeightPx(step));
    for (let i = 1; i < heights.length; i += 1) {
      expect(heights[i]).toBeGreaterThan(heights[i - 1]);
    }
  });

  it("selects readable gutter labels for every slot interval including 5, 15, 25, 30, and 45", () => {
    expect(shouldShowAgendaSlotLabel("09:00", 5)).toBe("major");
    expect(shouldShowAgendaSlotLabel("09:05", 5)).toBe("none");
    expect(shouldShowAgendaSlotLabel("09:15", 5)).toBe("minor");
    expect(shouldShowAgendaSlotLabel("09:30", 5)).toBe("minor");

    expect(shouldShowAgendaSlotLabel("09:00", 15)).toBe("major");
    expect(shouldShowAgendaSlotLabel("09:15", 15)).toBe("none");
    expect(shouldShowAgendaSlotLabel("09:30", 15)).toBe("minor");

    expect(shouldShowAgendaSlotLabel("09:00", 25)).toBe("major");
    expect(shouldShowAgendaSlotLabel("09:25", 25)).toBe("minor");
    expect(shouldShowAgendaSlotLabel("09:50", 25)).toBe("minor");

    expect(shouldShowAgendaSlotLabel("09:00", 45)).toBe("major");
    expect(shouldShowAgendaSlotLabel("09:45", 45)).toBe("minor");
  });
});

describe("computeOverlapClusterLayout", () => {
  it("keeps back-to-back non-overlapping appointments full-width (1 lane)", () => {
    const layout = computeOverlapClusterLayout([
      { id: "a", top: 0, height: 60 },
      { id: "b", top: 60, height: 60 },
      { id: "c", top: 120, height: 40 },
    ]);
    expect(layout.every((entry) => entry.lane === 0 && entry.lanes === 1)).toBe(true);
  });

  it("places two overlapping appointments side-by-side in 2 lanes", () => {
    const layout = computeOverlapClusterLayout([
      { id: "a", top: 0, height: 100 },
      { id: "b", top: 40, height: 60 },
    ]);
    const byId = new Map(layout.map((e) => [e.item.id, e]));
    expect(byId.get("a")).toMatchObject({ lane: 0, lanes: 2 });
    expect(byId.get("b")).toMatchObject({ lane: 1, lanes: 2 });
  });

  it("partitions a 4-way chained overlap cluster cleanly and isolates the next touching slot", () => {
    // Mirrors the real-world salon scenario:
    // 09:30-11:10 (top 0, h 100), 10:30-11:10 (top 60, h 40),
    // 11:00-12:00 (top 90, h 60), 11:05-11:45 (top 95, h 40),
    // 12:00-13:00 (top 150, h 60) -> separate non-overlapping cluster
    const layout = computeOverlapClusterLayout([
      { id: "cleide", top: 0, height: 100 },
      { id: "willani-1", top: 60, height: 40 },
      { id: "fernanda", top: 90, height: 60 },
      { id: "willani-2", top: 95, height: 40 },
      { id: "nathaly", top: 150, height: 60 },
    ]);

    const byId = new Map(layout.map((e) => [e.item.id, e]));

    // All 4 overlapping cards belong to one 4-lane cluster and receive distinct lanes
    const clusterIds = ["cleide", "willani-1", "fernanda", "willani-2"];
    const lanesUsed = new Set(clusterIds.map((id) => byId.get(id)?.lane));
    expect(lanesUsed.size).toBe(4);
    for (const id of clusterIds) {
      expect(byId.get(id)?.lanes).toBe(4);
    }

    // No two cards in the same lane overlap vertically
    for (let i = 0; i < layout.length; i += 1) {
      for (let j = i + 1; j < layout.length; j += 1) {
        const a = layout[i];
        const b = layout[j];
        if (a.lane !== b.lane) continue;
        const aEnd = a.item.top + a.item.height;
        const bEnd = b.item.top + b.item.height;
        expect(a.item.top < bEnd - 0.5 && aEnd > b.item.top + 0.5).toBe(false);
      }
    }

    // 12:00-13:00 starts exactly when 11:00-12:00 ends -> full width
    expect(byId.get("nathaly")).toMatchObject({ lane: 0, lanes: 1 });
  });
});

describe("formatConflictSummary", () => {
  it("formats single and multiple conflicts clearly for warning dialogs", () => {
    expect(
      formatConflictSummary([
        {
          id: "1",
          clientName: "Cleide Flordebio",
          professionalName: "Ana",
          startTime: "09:30",
          endTime: "11:10",
          services: ["Esmaltação em Gel"],
        },
        {
          id: "2",
          clientName: "Willani",
          professionalName: "Ana",
          startTime: "10:30",
          endTime: "11:10",
          services: [],
        },
      ]),
    ).toBe(
      "Cleide Flordebio (09:30–11:10 · Esmaltação em Gel) com Ana; Willani (10:30–11:10) com Ana",
    );
  });
});
