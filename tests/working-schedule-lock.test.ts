import { describe, expect, it } from "vitest";
import { effectiveWorkingWindow, validateWorkingSchedule } from "@/lib/work-days";
import { publicBookingAggregateSlots } from "@/lib/booking-availability";

// 2026-12-27 = Domingo (0)
// 2026-12-28 = Segunda (1)
// 2026-12-29 = Terça (2)
const SUNDAY = "2026-12-27";
const MONDAY = "2026-12-28";
const TUESDAY = "2026-12-29";

describe("validateWorkingSchedule", () => {
  it("blocks booking on Sunday when salon works Tuesday to Saturday", () => {
    const check = validateWorkingSchedule({
      date: SUNDAY,
      startMin: 10 * 60,
      endMin: 11 * 60,
      salon: { openTime: "09:00", closeTime: "19:00", workDays: "2,3,4,5,6" },
      professional: { name: "Ana", workStart: "09:00", workEnd: "19:00", workDays: "0,1,2,3,4,5,6" },
    });
    expect(check.ok).toBe(false);
    if (!check.ok) {
      expect(check.code).toBe("SALON_CLOSED_DAY");
      expect(check.error).toContain("salão não funciona");
    }
  });

  it("blocks booking on Sunday or Monday when professional works Tuesday to Saturday", () => {
    for (const offDate of [SUNDAY, MONDAY]) {
      const check = validateWorkingSchedule({
        date: offDate,
        startMin: 10 * 60,
        endMin: 11 * 60,
        salon: { openTime: "08:00", closeTime: "20:00", workDays: "0,1,2,3,4,5,6" },
        professional: { name: "Camila", workStart: "09:00", workEnd: "18:00", workDays: "2,3,4,5,6" },
      });
      expect(check.ok).toBe(false);
      if (!check.ok) {
        expect(check.code).toBe("PROFESSIONAL_OFF_DAY");
        expect(check.error).toContain("Camila");
      }
    }
  });

  it("blocks booking that starts before or ends after salon operating hours", () => {
    const tooEarly = validateWorkingSchedule({
      date: TUESDAY,
      startMin: 8 * 60 + 30,
      endMin: 9 * 60 + 30,
      salon: { openTime: "09:00", closeTime: "19:00", workDays: "2,3,4,5,6" },
      professional: { name: "Ana", workStart: "08:00", workEnd: "20:00", workDays: "2,3,4,5,6" },
    });
    expect(tooEarly.ok).toBe(false);
    if (!tooEarly.ok) expect(tooEarly.code).toBe("SALON_OUTSIDE_HOURS");

    const tooLate = validateWorkingSchedule({
      date: TUESDAY,
      startMin: 18 * 60 + 30,
      endMin: 19 * 60 + 30,
      salon: { openTime: "09:00", closeTime: "19:00", workDays: "2,3,4,5,6" },
      professional: { name: "Ana", workStart: "08:00", workEnd: "20:00", workDays: "2,3,4,5,6" },
    });
    expect(tooLate.ok).toBe(false);
    if (!tooLate.ok) expect(tooLate.code).toBe("SALON_OUTSIDE_HOURS");
  });

  it("blocks booking outside professional working hours even when salon is open", () => {
    const check = validateWorkingSchedule({
      date: TUESDAY,
      startMin: 17 * 60 + 30,
      endMin: 18 * 60 + 30,
      salon: { openTime: "08:00", closeTime: "20:00", workDays: "2,3,4,5,6" },
      professional: { name: "Bruna", workStart: "10:00", workEnd: "18:00", workDays: "2,3,4,5,6" },
    });
    expect(check.ok).toBe(false);
    if (!check.ok) {
      expect(check.code).toBe("PROFESSIONAL_OUTSIDE_HOURS");
      expect(check.error).toContain("Bruna");
      expect(check.error).toContain("10:00 às 18:00");
    }
  });

  it("allows booking strictly within both salon and professional schedules", () => {
    const check = validateWorkingSchedule({
      date: TUESDAY,
      startMin: 10 * 60,
      endMin: 18 * 60,
      salon: { openTime: "08:00", closeTime: "20:00", workDays: "2,3,4,5,6" },
      professional: { name: "Bruna", workStart: "10:00", workEnd: "18:00", workDays: "2,3,4,5,6" },
    });
    expect(check).toEqual({ ok: true });
  });
});

describe("effectiveWorkingWindow & publicBookingAggregateSlots", () => {
  it("intersects salon and professional hours and flags closed days", () => {
    const openWin = effectiveWorkingWindow({
      date: TUESDAY,
      salon: { openTime: "09:00", closeTime: "19:00", workDays: "2,3,4,5,6" },
      professional: { name: "Ana", workStart: "08:00", workEnd: "18:00", workDays: "2,3,4,5,6" },
    });
    expect(openWin).toMatchObject({
      open: true,
      openLabel: "09:00",
      closeLabel: "18:00",
    });

    const closedWin = effectiveWorkingWindow({
      date: SUNDAY,
      salon: { openTime: "09:00", closeTime: "19:00", workDays: "2,3,4,5,6" },
      professional: { name: "Ana", workStart: "09:00", workEnd: "18:00", workDays: "0,1,2,3,4,5,6" },
    });
    expect(closedWin.open).toBe(false);
    expect(closedWin.closedCode).toBe("SALON_CLOSED_DAY");
  });

  it("returns no public booking slots on closed salon days and clamps hours to salon window", () => {
    const sundaySlots = publicBookingAggregateSlots({
      date: SUNDAY,
      openTime: "09:00",
      closeTime: "18:00",
      salonWorkDays: "2,3,4,5,6",
      slotMinutes: 30,
      durationMin: 60,
      professionals: [{ id: "p1", workStart: "08:00", workEnd: "20:00", workDays: "0,1,2,3,4,5,6" }],
      busy: [],
      today: "2026-12-26",
    });
    expect(sundaySlots).toEqual([]);

    const tuesdaySlots = publicBookingAggregateSlots({
      date: TUESDAY,
      openTime: "09:00",
      closeTime: "18:00",
      salonWorkDays: "2,3,4,5,6",
      slotMinutes: 30,
      durationMin: 60,
      professionals: [{ id: "p1", workStart: "08:00", workEnd: "20:00", workDays: "2,3,4,5,6" }],
      busy: [],
      today: "2026-12-26",
    });
    expect(tuesdaySlots[0]?.start).toBe("09:00");
    expect(tuesdaySlots[tuesdaySlots.length - 1]?.start).toBe("17:00");
  });
});
