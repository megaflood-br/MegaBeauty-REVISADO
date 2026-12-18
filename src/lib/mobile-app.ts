import { calendarDate, shiftCalendarDate } from "@/lib/dates";

export type MobileTabId = "hoje" | "agenda" | "comandas" | "chat" | "mais";

export type MobileWeekDay = {
  dateStr: string;
  weekdayShort: string;
  dayNumber: number;
  isToday: boolean;
  isSelected: boolean;
};

export type MobileTodayStats = {
  revenueTodayCents: number;
  appointmentsToday: number;
  appointmentsCompleted: number;
  appointmentsRemaining: number;
  openComandasCount: number;
  openComandasTotalCents: number;
  unreadChatsCount: number;
  lowStockCount: number;
};

const WEEKDAY_SHORT_PT = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"] as const;

export function parseMobileTab(value?: string | null): MobileTabId {
  const raw = String(value ?? "").trim().toLowerCase();
  if (raw === "agenda" || raw === "comandas" || raw === "chat" || raw === "mais") {
    return raw;
  }
  return "hoje";
}

export function buildMobileWeekStrip(
  selectedDateStr: string,
  todayStr: string = calendarDate(),
): MobileWeekDay[] {
  const safeSelected = /^\d{4}-\d{2}-\d{2}$/.test(selectedDateStr) ? selectedDateStr : todayStr;
  const weekday = new Date(`${safeSelected}T12:00:00Z`).getUTCDay(); // 0=Sun..6=Sat
  const sunday = shiftCalendarDate(safeSelected, -weekday);

  const days: MobileWeekDay[] = [];
  for (let i = 0; i < 7; i += 1) {
    const dateStr = shiftCalendarDate(sunday, i);
    days.push({
      dateStr,
      weekdayShort: WEEKDAY_SHORT_PT[i] ?? "",
      dayNumber: Number(dateStr.slice(8, 10)),
      isToday: dateStr === todayStr,
      isSelected: dateStr === safeSelected,
    });
  }
  return days;
}

export function computeMobileTodayStats(input: {
  appointments: { status: string }[];
  openComandas: { totalCents: number }[];
  closedTodayComandas: { totalCents: number }[];
  unreadChatsCount: number;
  lowStockCount: number;
}): MobileTodayStats {
  const activeAppts = input.appointments.filter(
    (row) => row.status !== "CANCELLED" && row.status !== "NO_SHOW",
  );
  const completed = activeAppts.filter((row) => row.status === "COMPLETED").length;

  return {
    revenueTodayCents: input.closedTodayComandas.reduce((sum, row) => sum + Math.max(0, row.totalCents), 0),
    appointmentsToday: activeAppts.length,
    appointmentsCompleted: completed,
    appointmentsRemaining: Math.max(0, activeAppts.length - completed),
    openComandasCount: input.openComandas.length,
    openComandasTotalCents: input.openComandas.reduce((sum, row) => sum + Math.max(0, row.totalCents), 0),
    unreadChatsCount: input.unreadChatsCount,
    lowStockCount: input.lowStockCount,
  };
}

export function greetingForHour(hour: number): string {
  if (hour < 12) return "Bom dia";
  if (hour < 18) return "Boa tarde";
  return "Boa noite";
}

export const MOBILE_NATIVE_MODULE_IDS = [
  "financeiro",
  "estoque",
  "servicos",
  "pacotes",
  "comissoes",
  "metas",
  "marketing",
  "recepcionista",
  "promocoes",
  "equipe",
  "anamneses",
  "checklists",
  "notas",
  "fornecedores",
  "documentacao",
  "suporte",
  "configuracoes",
] as const;

export type MobileNativeModuleId = (typeof MOBILE_NATIVE_MODULE_IDS)[number];

export function parseMobileModule(value?: string | null): MobileNativeModuleId | null {
  const raw = String(value ?? "").trim().toLowerCase();
  if ((MOBILE_NATIVE_MODULE_IDS as readonly string[]).includes(raw)) {
    return raw as MobileNativeModuleId;
  }
  return null;
}

export function mobileAppUrlForPanelPath(pathname?: string | null): string {
  const clean = String(pathname ?? "")
    .split("?")[0]
    .replace(/\/+$/, "")
    .toLowerCase();

  if (!clean || clean === "/" || clean === "/dashboard" || clean === "/app") {
    return "/app";
  }

  const firstSegment = clean.replace(/^\/+/, "").split("/")[0] || "";
  if (firstSegment === "agenda") return "/app?tab=agenda";
  if (firstSegment === "comandas") return "/app?tab=comandas";
  if (firstSegment === "atendimento") return "/app?tab=chat";

  const matchedModule = parseMobileModule(firstSegment);
  if (matchedModule) {
    return `/app?module=${matchedModule}`;
  }

  return "/app";
}


