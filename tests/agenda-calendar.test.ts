import { describe, expect, it } from "vitest";
import {
  buildMonthGrid,
  formatCalendarMonthHeader,
  shiftYearMonth,
  yearMonthFromDate,
} from "@/lib/agenda-calendar";

describe("agenda calendar helpers", () => {
  it("builds a 42-day Sunday-first month grid with accurate in-month boundaries", () => {
    const dec2026 = buildMonthGrid("2026-12");
    expect(dec2026).toHaveLength(42);
    // Dec 1, 2026 is a Tuesday (weekday 2), so Sunday is Nov 29
    expect(dec2026[0]).toEqual({
      date: "2026-11-29",
      day: 29,
      inMonth: false,
      weekday: 0,
    });
    expect(dec2026[2]).toEqual({
      date: "2026-12-01",
      day: 1,
      inMonth: true,
      weekday: 2,
    });
    const inMonthDays = dec2026.filter((d) => d.inMonth);
    expect(inMonthDays).toHaveLength(31);
    expect(inMonthDays[30].date).toBe("2026-12-31");
  });

  it("shifts months and years cleanly across year boundaries", () => {
    expect(shiftYearMonth("2026-12", 1)).toBe("2027-01");
    expect(shiftYearMonth("2026-01", -1)).toBe("2025-12");
    expect(shiftYearMonth("2026-12", 12)).toBe("2027-12");
    expect(shiftYearMonth("2026-12", -12)).toBe("2025-12");
  });

  it("formats current month and adjacent month headers matching the agenda calendar", () => {
    expect(formatCalendarMonthHeader("2026-12", "2026-12", true)).toBe(
      "Esse mês - dezembro, 2026",
    );
    expect(formatCalendarMonthHeader("2027-01", "2026-12", false)).toBe("janeiro de 2027");
    expect(formatCalendarMonthHeader("2026-11", "2026-12", true)).toBe("novembro de 2026");
    expect(yearMonthFromDate("2026-12-26")).toBe("2026-12");
  });
});
