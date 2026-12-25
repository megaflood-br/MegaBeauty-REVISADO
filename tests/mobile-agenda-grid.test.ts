import { describe, expect, it } from "vitest";
import {
  buildTimelineHourSlots,
  computeCurrentTimeIndicator,
  computeEventBox,
  computeMobileTimelineBounds,
  formatMinutesHHmm,
  layoutTimelineEvents,
} from "@/lib/mobile-agenda-grid";

describe("mobile-agenda-grid", () => {
  it("computes full-hour timeline bounds from salon open/close times and expands for early/late bookings", () => {
    expect(computeMobileTimelineBounds("08:30", "19:30", [])).toEqual({
      startMin: 8 * 60,
      endMin: 20 * 60,
    });

    expect(
      computeMobileTimelineBounds("09:00", "18:00", [
        { startMin: 7 * 60 + 15, endMin: 8 * 60 },
        { startMin: 18 * 60 + 30, endMin: 20 * 60 + 10 },
      ]),
    ).toEqual({
      startMin: 7 * 60,
      endMin: 21 * 60,
    });

    // Falls back gracefully when open/close are missing or invalid
    expect(computeMobileTimelineBounds(null, "invalid", [])).toEqual({
      startMin: 8 * 60,
      endMin: 20 * 60,
    });
  });

  it("builds whole-hour slot descriptors with half-hour labels", () => {
    const slots = buildTimelineHourSlots(8 * 60, 11 * 60);
    expect(slots).toEqual([
      { startMin: 480, endMin: 540, label: "08:00", halfLabel: "08:30" },
      { startMin: 540, endMin: 600, label: "09:00", halfLabel: "09:30" },
      { startMin: 600, endMin: 660, label: "10:00", halfLabel: "10:30" },
    ]);
  });

  it("keeps back-to-back appointments full-width and splits overlapping appointments into columns", () => {
    const laidOut = layoutTimelineEvents([
      { id: "a", startMin: 9 * 60, endMin: 10 * 60 },
      { id: "b", startMin: 10 * 60, endMin: 11 * 60 }, // touches a, not overlapping
      { id: "c", startMin: 10 * 60 + 30, endMin: 11 * 60 + 30 }, // overlaps b
      { id: "d", startMin: 11 * 60, endMin: 12 * 60 }, // overlaps c, reuses col 0
    ]);

    const byId = Object.fromEntries(laidOut.map((e) => [e.item.id, e]));
    expect(byId.a.col).toBe(0);
    expect(byId.a.colCount).toBe(1);

    // b, c, d form one connected cluster needing 2 columns
    expect(byId.b.col).toBe(0);
    expect(byId.b.colCount).toBe(2);
    expect(byId.c.col).toBe(1);
    expect(byId.c.colCount).toBe(2);
    expect(byId.d.col).toBe(0);
    expect(byId.d.colCount).toBe(2);
  });

  it("computes current-time indicator visibility and pixel offset accurately", () => {
    expect(computeCurrentTimeIndicator(10 * 60 + 30, 8 * 60, 20 * 60, 80)).toEqual({
      visible: true,
      topPx: 200,
      label: "10:30",
    });

    expect(computeCurrentTimeIndicator(6 * 60, 8 * 60, 20 * 60, 80).visible).toBe(false);
    expect(computeCurrentTimeIndicator(21 * 60, 8 * 60, 20 * 60, 80).visible).toBe(false);
  });

  it("formats minutes and computes minimum readable block heights", () => {
    expect(formatMinutesHHmm(9 * 60 + 5)).toBe("09:05");
    expect(computeEventBox(9 * 60, 9 * 60 + 10, 8 * 60, 80, 32)).toEqual({
      topPx: 80,
      heightPx: 32,
    });
  });
});
