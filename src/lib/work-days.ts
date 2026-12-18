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
