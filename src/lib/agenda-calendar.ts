export type CalendarGridDay = {
  date: string; // YYYY-MM-DD
  day: number;
  inMonth: boolean;
  weekday: number; // 0 = Sunday .. 6 = Saturday
};

export const CALENDAR_WEEKDAYS_PT = ["DOM", "SEG", "TER", "QUA", "QUI", "SEX", "SÁB"] as const;

export const CALENDAR_MONTHS_PT = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
] as const;

export const CALENDAR_MONTHS_SHORT_PT = [
  "Jan",
  "Fev",
  "Mar",
  "Abr",
  "Mai",
  "Jun",
  "Jul",
  "Ago",
  "Set",
  "Out",
  "Nov",
  "Dez",
] as const;

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export function yearMonthFromDate(dateStr: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return dateStr.slice(0, 7);
  }
  const now = new Date();
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}`;
}

export function shiftYearMonth(yearMonth: string, deltaMonths: number): string {
  const [yStr, mStr] = yearMonth.split("-");
  const year = Number(yStr) || 2026;
  const monthIndex = (Number(mStr) || 1) - 1;
  const shifted = new Date(Date.UTC(year, monthIndex + deltaMonths, 1));
  return `${shifted.getUTCFullYear()}-${pad2(shifted.getUTCMonth() + 1)}`;
}

export function parseYearMonth(yearMonth: string): { year: number; monthIndex: number } {
  const [yStr, mStr] = yearMonth.split("-");
  const year = Number(yStr) || 2026;
  const monthIndex = Math.max(0, Math.min(11, (Number(mStr) || 1) - 1));
  return { year, monthIndex };
}

export function formatCalendarMonthHeader(
  yearMonth: string,
  currentYearMonth: string,
  highlightCurrentMonth: boolean,
): string {
  const { year, monthIndex } = parseYearMonth(yearMonth);
  const monthName = CALENDAR_MONTHS_PT[monthIndex] ?? "janeiro";
  if (highlightCurrentMonth && yearMonth === currentYearMonth) {
    return `Esse mês - ${monthName}, ${year}`;
  }
  return `${monthName} de ${year}`;
}

/**
 * Builds a fixed 42-cell (6 weeks × 7 days) Sunday-first calendar grid for a YYYY-MM month.
 */
export function buildMonthGrid(yearMonth: string): CalendarGridDay[] {
  const { year, monthIndex } = parseYearMonth(yearMonth);
  const firstOfMonth = new Date(Date.UTC(year, monthIndex, 1));
  const startWeekday = firstOfMonth.getUTCDay(); // 0 = Sunday
  const gridStart = new Date(Date.UTC(year, monthIndex, 1 - startWeekday));

  const cells: CalendarGridDay[] = [];
  for (let i = 0; i < 42; i++) {
    const cellDate = new Date(gridStart.getTime() + i * 86_400_000);
    const cy = cellDate.getUTCFullYear();
    const cm = cellDate.getUTCMonth();
    const cd = cellDate.getUTCDate();
    cells.push({
      date: `${cy}-${pad2(cm + 1)}-${pad2(cd)}`,
      day: cd,
      inMonth: cy === year && cm === monthIndex,
      weekday: cellDate.getUTCDay(),
    });
  }
  return cells;
}
