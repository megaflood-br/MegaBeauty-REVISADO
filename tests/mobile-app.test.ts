import { describe, expect, it } from "vitest";
import {
  buildMobileWeekStrip,
  computeMobileTodayStats,
  greetingForHour,
  MOBILE_NATIVE_MODULE_IDS,
  parseMobileModule,
  parseMobileTab,
} from "@/lib/mobile-app";
import {
  defaultPlatformModules,
  PLATFORM_MODULES,
  parsePlatformModules,
} from "@/lib/platform-modules";

describe("mobile app helpers", () => {
  it("normalizes tab query parameter safely", () => {
    expect(parseMobileTab("agenda")).toBe("agenda");
    expect(parseMobileTab("COMANDAS")).toBe("comandas");
    expect(parseMobileTab("chat")).toBe("chat");
    expect(parseMobileTab("mais")).toBe("mais");
    expect(parseMobileTab("desconhecida")).toBe("hoje");
    expect(parseMobileTab(undefined)).toBe("hoje");
  });

  it("supports all 17 native salon mobile modules", () => {
    expect(MOBILE_NATIVE_MODULE_IDS).toHaveLength(17);
    expect(parseMobileModule("FINANCEIRO")).toBe("financeiro");
    expect(parseMobileModule("marketing")).toBe("marketing");
    expect(parseMobileModule("checklists")).toBe("checklists");
    expect(parseMobileModule("configuracoes")).toBe("configuracoes");
    expect(parseMobileModule("invalido")).toBeNull();
    expect(parseMobileModule(undefined)).toBeNull();
  });

  it("builds a 7-day Sunday-to-Saturday week strip around the selected date", () => {
    // 2026-04-15 is a Wednesday (weekday = 3), so week is 2026-04-12 (Dom) .. 2026-04-18 (Sáb)
    const strip = buildMobileWeekStrip("2026-04-15", "2026-04-14");
    expect(strip).toHaveLength(7);
    expect(strip[0]).toMatchObject({
      dateStr: "2026-04-12",
      weekdayShort: "Dom",
      dayNumber: 12,
      isToday: false,
      isSelected: false,
    });
    expect(strip[2]).toMatchObject({
      dateStr: "2026-04-14",
      weekdayShort: "Ter",
      isToday: true,
      isSelected: false,
    });
    expect(strip[3]).toMatchObject({
      dateStr: "2026-04-15",
      weekdayShort: "Qua",
      isToday: false,
      isSelected: true,
    });
    expect(strip[6].dateStr).toBe("2026-04-18");
    expect(strip[6].weekdayShort).toBe("Sáb");
  });

  it("computes today KPI stats excluding cancelled/no-show appointments", () => {
    const stats = computeMobileTodayStats({
      appointments: [
        { status: "COMPLETED" },
        { status: "CONFIRMED" },
        { status: "IN_PROGRESS" },
        { status: "CANCELLED" },
        { status: "NO_SHOW" },
      ],
      openComandas: [{ totalCents: 12000 }, { totalCents: 8500 }],
      closedTodayComandas: [{ totalCents: 25000 }, { totalCents: 15000 }],
      unreadChatsCount: 4,
      lowStockCount: 2,
    });

    expect(stats).toEqual({
      revenueTodayCents: 40000,
      appointmentsToday: 3,
      appointmentsCompleted: 1,
      appointmentsRemaining: 2,
      openComandasCount: 2,
      openComandasTotalCents: 20500,
      unreadChatsCount: 4,
      lowStockCount: 2,
    });
  });

  it("returns Portuguese greeting by hour of day", () => {
    expect(greetingForHour(8)).toBe("Bom dia");
    expect(greetingForHour(14)).toBe("Boa tarde");
    expect(greetingForHour(20)).toBe("Boa noite");
  });

  it("registers mobileApp in global platform modules with default enabled and toggleable persistence", () => {
    expect(PLATFORM_MODULES.some((m) => m.key === "mobileApp")).toBe(true);
    expect(defaultPlatformModules().mobileApp).toBe(true);
    expect(parsePlatformModules(JSON.stringify({ mobileApp: false })).mobileApp).toBe(false);
    expect(parsePlatformModules(JSON.stringify({ mobileApp: true })).mobileApp).toBe(true);
  });
});
