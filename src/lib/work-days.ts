export interface WorkWeekday {
  day: number;
  short: string;
  label: string;
}

export const WORK_WEEKDAYS: WorkWeekday[] = [
  { day: 0, short: "Dom", label: "Domingo" },
  { day: 1, short: "Seg", label: "Segunda-feira" },
  { day: 2, short: "Ter", label: "Terça-feira" },
  { day: 3, short: "Qua", label: "Quarta-feira" },
  { day: 4, short: "Qui", label: "Quinta-feira" },
  { day: 5, short: "Sex", label: "Sexta-feira" },
  { day: 6, short: "Sáb", label: "Sábado" },
];

export const DEFAULT_WORK_DAYS: number[] = [1, 2, 3, 4, 5, 6];
export const DEFAULT_WORK_DAYS_CSV = "1,2,3,4,5,6";

export function normalizeWorkDays(days: number[]): number[] {
  const unique = new Set<number>();
  for (const day of days) {
    if (Number.isInteger(day) && day >= 0 && day <= 6) {
      unique.add(day);
    }
  }
  return Array.from(unique).sort((a, b) => a - b);
}

export function parseWorkDays(
  raw: string | number[] | null | undefined,
  fallback: number[] = DEFAULT_WORK_DAYS
): number[] {
  if (Array.isArray(raw)) {
    const normalized = normalizeWorkDays(raw);
    return normalized.length ? normalized : [...fallback];
  }
  if (typeof raw !== "string") {
    return [...fallback];
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return [...fallback];
  }
  const parsed = trimmed
    .split(",")
    .map((part) => Number.parseInt(part.trim(), 10))
    .filter((n) => Number.isInteger(n) && n >= 0 && n <= 6);
  const normalized = normalizeWorkDays(parsed);
  return normalized.length ? normalized : [...fallback];
}

export function parseStrictWorkDays(raw: string | number[] | null | undefined): number[] {
  if (Array.isArray(raw)) {
    return normalizeWorkDays(raw);
  }
  if (typeof raw !== "string" || !raw.trim()) {
    return [];
  }
  return normalizeWorkDays(
    raw
      .split(",")
      .map((part) => Number.parseInt(part.trim(), 10))
      .filter((n) => Number.isInteger(n) && n >= 0 && n <= 6)
  );
}

export function serializeWorkDays(days: number[]): string {
  return normalizeWorkDays(days).join(",");
}

export function weekdayOfCalendarDate(dateStr: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) {
    const parsed = new Date(dateStr);
    return Number.isNaN(parsed.getTime()) ? -1 : parsed.getUTCDay();
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return new Date(Date.UTC(year, month - 1, day, 12, 0, 0)).getUTCDay();
}

export function isWorkingOnDate(
  workDays: string | number[] | null | undefined,
  dateStr: string
): boolean {
  if (workDays == null) return true;
  if (typeof workDays === "string" && !workDays.trim()) return true;
  if (Array.isArray(workDays) && workDays.length === 0) return true;

  const weekday = weekdayOfCalendarDate(dateStr);
  if (weekday < 0 || weekday > 6) return true;

  const allowed = parseStrictWorkDays(workDays);
  if (!allowed.length) return true;
  return allowed.includes(weekday);
}

export function formatWorkDaysSummary(
  workDays: string | number[] | null | undefined
): string {
  const days = parseWorkDays(workDays, DEFAULT_WORK_DAYS);
  if (days.length === 7) return "Todos os dias";
  if (days.length === 0) return "Sem dias definidos";

  const shortByDay = new Map(WORK_WEEKDAYS.map((w) => [w.day, w.short]));

  // Check if days form a single contiguous range (e.g., 1..5 -> "Seg a Sex", 1..6 -> "Seg a Sáb")
  const isContiguous = days.every(
    (d, index) => index === 0 || d === days[index - 1] + 1
  );
  if (isContiguous && days.length >= 3) {
    return `${shortByDay.get(days[0])} a ${shortByDay.get(days[days.length - 1])}`;
  }

  return days.map((d) => shortByDay.get(d) ?? String(d)).join(", ");
}

export const ALL_WORK_DAYS: number[] = [0, 1, 2, 3, 4, 5, 6];
export const ALL_WORK_DAYS_CSV = "0,1,2,3,4,5,6";

export type SalonScheduleConfig = {
  openTime?: string | null;
  closeTime?: string | null;
  workDays?: string | number[] | null;
};

export type ProfessionalScheduleConfig = {
  name?: string | null;
  workStart?: string | null;
  workEnd?: string | null;
  workDays?: string | number[] | null;
};

export type WorkingScheduleFailureCode =
  | "SALON_CLOSED_DAY"
  | "SALON_OUTSIDE_HOURS"
  | "PROFESSIONAL_OFF_DAY"
  | "PROFESSIONAL_OUTSIDE_HOURS";

export type WorkingScheduleCheck =
  | { ok: true }
  | { ok: false; code: WorkingScheduleFailureCode; error: string };

export type EffectiveWorkingWindow = {
  open: boolean;
  startMin: number;
  endMin: number;
  openLabel: string;
  closeLabel: string;
  closedCode: "SALON_CLOSED_DAY" | "PROFESSIONAL_OFF_DAY" | "INVALID_WINDOW" | null;
  closedReason: string | null;
};

function parseClockMinutes(value: string | null | undefined, fallback: number): number {
  if (!value) return fallback;
  const match = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(value.trim());
  if (!match) return fallback;
  return Number(match[1]) * 60 + Number(match[2]);
}

function formatClockMinutes(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(totalMinutes)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function effectiveWorkingWindow(input: {
  date: string;
  salon?: SalonScheduleConfig | null;
  professional?: ProfessionalScheduleConfig | null;
}): EffectiveWorkingWindow {
  const salonOpen = parseClockMinutes(input.salon?.openTime, 8 * 60);
  const salonClose = parseClockMinutes(input.salon?.closeTime, 20 * 60);
  const proOpen = parseClockMinutes(input.professional?.workStart, salonOpen);
  const proClose = parseClockMinutes(input.professional?.workEnd, salonClose);

  const startMin = input.professional ? Math.max(salonOpen, proOpen) : salonOpen;
  const endMin = input.professional ? Math.min(salonClose, proClose) : salonClose;
  const openLabel = formatClockMinutes(startMin);
  const closeLabel = formatClockMinutes(endMin);

  if (input.salon && !isWorkingOnDate(input.salon.workDays, input.date)) {
    return {
      open: false,
      startMin,
      endMin,
      openLabel,
      closeLabel,
      closedCode: "SALON_CLOSED_DAY",
      closedReason: `O salão não funciona neste dia da semana (expediente: ${formatWorkDaysSummary(input.salon.workDays)}).`,
    };
  }

  if (input.professional && !isWorkingOnDate(input.professional.workDays, input.date)) {
    const profName = input.professional.name?.trim() || "Este profissional";
    return {
      open: false,
      startMin,
      endMin,
      openLabel,
      closeLabel,
      closedCode: "PROFESSIONAL_OFF_DAY",
      closedReason: `${profName} não atende neste dia da semana (expediente: ${formatWorkDaysSummary(input.professional.workDays)}).`,
    };
  }

  if (endMin <= startMin) {
    return {
      open: false,
      startMin,
      endMin,
      openLabel,
      closeLabel,
      closedCode: "INVALID_WINDOW",
      closedReason: "Não há horário compatível entre o expediente do salão e o do profissional.",
    };
  }

  return {
    open: true,
    startMin,
    endMin,
    openLabel,
    closeLabel,
    closedCode: null,
    closedReason: null,
  };
}

/**
 * Validates whether a booking interval `[startMin, endMin]` on `date` falls strictly
 * within both the salon's operating schedule and the professional's working schedule.
 */
export function validateWorkingSchedule(input: {
  date: string;
  startMin: number;
  endMin: number;
  salon?: SalonScheduleConfig | null;
  professional?: ProfessionalScheduleConfig | null;
}): WorkingScheduleCheck {
  if (input.salon) {
    if (!isWorkingOnDate(input.salon.workDays, input.date)) {
      return {
        ok: false,
        code: "SALON_CLOSED_DAY",
        error: `O salão não funciona neste dia da semana (expediente: ${formatWorkDaysSummary(input.salon.workDays)}).`,
      };
    }
    const salonOpen = parseClockMinutes(input.salon.openTime, 8 * 60);
    const salonClose = parseClockMinutes(input.salon.closeTime, 20 * 60);
    if (salonClose > salonOpen && (input.startMin < salonOpen || input.endMin > salonClose)) {
      return {
        ok: false,
        code: "SALON_OUTSIDE_HOURS",
        error: `Horário fora do expediente do salão (${formatClockMinutes(salonOpen)} às ${formatClockMinutes(salonClose)}).`,
      };
    }
  }

  if (input.professional) {
    const profName = input.professional.name?.trim() || "O profissional";
    if (!isWorkingOnDate(input.professional.workDays, input.date)) {
      return {
        ok: false,
        code: "PROFESSIONAL_OFF_DAY",
        error: `${profName} não atende neste dia da semana (expediente: ${formatWorkDaysSummary(input.professional.workDays)}).`,
      };
    }
    const fallbackOpen = parseClockMinutes(input.salon?.openTime, 8 * 60);
    const fallbackClose = parseClockMinutes(input.salon?.closeTime, 20 * 60);
    const proOpen = parseClockMinutes(input.professional.workStart, fallbackOpen);
    const proClose = parseClockMinutes(input.professional.workEnd, fallbackClose);
    if (proClose > proOpen && (input.startMin < proOpen || input.endMin > proClose)) {
      return {
        ok: false,
        code: "PROFESSIONAL_OUTSIDE_HOURS",
        error: `Horário fora do expediente de ${profName} (${formatClockMinutes(proOpen)} às ${formatClockMinutes(proClose)}).`,
      };
    }
  }

  return { ok: true };
}

