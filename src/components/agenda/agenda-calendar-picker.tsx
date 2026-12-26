"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Settings,
} from "lucide-react";
import {
  buildMonthGrid,
  CALENDAR_MONTHS_SHORT_PT,
  CALENDAR_WEEKDAYS_PT,
  formatCalendarMonthHeader,
  parseYearMonth,
  shiftYearMonth,
  yearMonthFromDate,
} from "@/lib/agenda-calendar";
import { calendarDate, shiftCalendarDate } from "@/lib/dates";
import { isWorkingOnDate } from "@/lib/work-days";

type Props = {
  selectedDate: string;
  salonWorkDays?: string | null;
  onSelectDate: (dateStr: string) => void;
  open?: boolean;
  onOpenChange?: (next: boolean) => void;
};

export function AgendaCalendarPicker({
  selectedDate,
  salonWorkDays,
  onSelectDate,
  open: controlledOpen,
  onOpenChange,
}: Props) {
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = controlledOpen !== undefined ? controlledOpen : internalOpen;

  const setOpen = useCallback(
    (next: boolean) => {
      if (controlledOpen === undefined) setInternalOpen(next);
      onOpenChange?.(next);
    },
    [controlledOpen, onOpenChange],
  );

  const todayStr = useMemo(() => calendarDate(), []);
  const currentYearMonth = useMemo(() => yearMonthFromDate(todayStr), [todayStr]);
  const [baseMonth, setBaseMonth] = useState<string>(() => yearMonthFromDate(selectedDate));
  const [yearPickerMode, setYearPickerMode] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const rightMonth = useMemo(() => shiftYearMonth(baseMonth, 1), [baseMonth]);
  const leftDays = useMemo(() => buildMonthGrid(baseMonth), [baseMonth]);
  const rightDays = useMemo(() => buildMonthGrid(rightMonth), [rightMonth]);
  const baseParts = useMemo(() => parseYearMonth(baseMonth), [baseMonth]);

  useEffect(() => {
    if (!isOpen) return;
    function handleOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setYearPickerMode(false);
      }
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
        setYearPickerMode(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [isOpen, setOpen]);

  function handleToggle() {
    const next = !isOpen;
    if (next) {
      setBaseMonth(yearMonthFromDate(selectedDate));
      setYearPickerMode(false);
    }
    setOpen(next);
  }

  function pickDate(dateStr: string) {
    setOpen(false);
    setYearPickerMode(false);
    onSelectDate(dateStr);
  }

  function renderMonthGrid(yearMonth: string, days: ReturnType<typeof buildMonthGrid>) {
    return (
      <div className="w-[266px]">
        <div className="grid grid-cols-7 gap-y-1 text-center">
          {CALENDAR_WEEKDAYS_PT.map((label) => (
            <div
              key={label}
              className="pb-1.5 text-[10px] font-semibold tracking-wide text-slate-500 underline decoration-slate-300 underline-offset-4"
            >
              {label}
            </div>
          ))}
          {days.map((cell) => {
            const isSelected = cell.date === selectedDate;
            const isToday = cell.date === todayStr;
            const isWeekend = cell.weekday === 0 || cell.weekday === 6;
            const isSalonClosed = !isWorkingOnDate(salonWorkDays, cell.date);

            let cellStyle = "text-slate-700 hover:bg-slate-100";
            if (!cell.inMonth) {
              cellStyle = "text-slate-400 hover:bg-slate-100/70";
            } else if (isSelected && isToday) {
              cellStyle = "bg-[#1A73E8] font-semibold text-white ring-2 ring-[#FFE44D] ring-offset-1";
            } else if (isSelected) {
              cellStyle = "bg-[#1A73E8] font-semibold text-white shadow-2xs";
            } else if (isToday) {
              cellStyle = "bg-[#FFF05A] font-semibold text-slate-900 hover:bg-[#FCE63A]";
            } else if (isSalonClosed || isWeekend) {
              cellStyle = "text-rose-500 hover:bg-rose-50";
            }

            return (
              <button
                key={`${yearMonth}-${cell.date}`}
                type="button"
                onClick={() => pickDate(cell.date)}
                title={
                  isToday
                    ? `Hoje (${cell.date})`
                    : isSalonClosed
                      ? `Salão fechado neste dia (${cell.date})`
                      : undefined
                }
                className={`mx-auto flex h-8 w-8 items-center justify-center rounded-[4px] text-xs tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1A73E8] ${cellStyle}`}
              >
                {cell.day}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="pointer-events-none absolute right-0 bottom-4 left-0 z-40 flex flex-col items-center px-3"
    >
      {isOpen ? (
        <div
          role="dialog"
          aria-label="Selecionar data na agenda"
          className="pointer-events-auto mb-3 max-w-[calc(100vw-2rem)] rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_14px_40px_rgba(15,23,42,0.16)]"
        >
          {yearPickerMode ? (
            <div className="w-[300px] sm:w-[560px]">
              <div className="mb-4 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setBaseMonth(shiftYearMonth(baseMonth, -12))}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                  aria-label="Ano anterior"
                >
                  <ChevronLeft size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => setYearPickerMode(false)}
                  className="rounded-lg px-3 py-1 text-sm font-semibold tabular-nums text-slate-900 hover:bg-slate-100"
                >
                  {baseParts.year} · Voltar aos dias
                </button>
                <button
                  type="button"
                  onClick={() => setBaseMonth(shiftYearMonth(baseMonth, 12))}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                  aria-label="Próximo ano"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {CALENDAR_MONTHS_SHORT_PT.map((label, idx) => {
                  const ym = `${baseParts.year}-${String(idx + 1).padStart(2, "0")}`;
                  const isActive = ym === baseMonth;
                  const isCurrent = ym === currentYearMonth;
                  return (
                    <button
                      key={ym}
                      type="button"
                      onClick={() => {
                        setBaseMonth(ym);
                        setYearPickerMode(false);
                      }}
                      className={`h-10 rounded-xl text-xs font-medium transition-colors ${
                        isActive
                          ? "bg-[#1A73E8] text-white"
                          : isCurrent
                            ? "border border-amber-300 bg-amber-50 text-slate-900 hover:bg-amber-100"
                            : "border border-slate-200 bg-slate-50/70 text-slate-700 hover:border-[#1A73E8] hover:bg-blue-50/50 hover:text-[#1A73E8]"
                      }`}
                    >
                      {label} {baseParts.year}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:gap-6">
              {/* Left Month Panel */}
              <div>
                <div className="mb-3 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setBaseMonth(shiftYearMonth(baseMonth, -1))}
                    className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-800 sm:hidden"
                    aria-label="Mês anterior"
                  >
                    <ChevronLeft size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setYearPickerMode(true)}
                    title="Clique para escolher mês e ano rapidamente"
                    className="mx-auto rounded-lg px-2 py-1 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-950"
                  >
                    {formatCalendarMonthHeader(baseMonth, currentYearMonth, true)}
                  </button>
                  <button
                    type="button"
                    onClick={() => setBaseMonth(shiftYearMonth(baseMonth, 1))}
                    className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-800 sm:hidden"
                    aria-label="Próximo mês"
                  >
                    <ChevronRight size={15} />
                  </button>
                </div>
                {renderMonthGrid(baseMonth, leftDays)}
              </div>

              {/* Divider + Right Month Panel (desktop/tablet) */}
              <div className="hidden border-l border-slate-200/90 pl-6 sm:block">
                <div className="mb-3 flex items-center justify-between gap-1">
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => setBaseMonth(shiftYearMonth(baseMonth, -12))}
                      title="Voltar 1 ano"
                      aria-label="Voltar 1 ano"
                      className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
                    >
                      <ChevronsLeft size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setBaseMonth(shiftYearMonth(baseMonth, -1))}
                      title="Mês anterior"
                      aria-label="Mês anterior"
                      className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
                    >
                      <ChevronLeft size={15} />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setYearPickerMode(true)}
                    title="Clique para escolher mês e ano rapidamente"
                    className="rounded-lg px-2 py-1 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-950 whitespace-nowrap"
                  >
                    {formatCalendarMonthHeader(rightMonth, currentYearMonth, false)}
                  </button>

                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => setBaseMonth(shiftYearMonth(baseMonth, 1))}
                      title="Próximo mês"
                      aria-label="Próximo mês"
                      className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
                    >
                      <ChevronRight size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setBaseMonth(shiftYearMonth(baseMonth, 12))}
                      title="Avançar 1 ano"
                      aria-label="Avançar 1 ano"
                      className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
                    >
                      <ChevronsRight size={15} />
                    </button>
                  </div>
                </div>
                {renderMonthGrid(rightMonth, rightDays)}
              </div>
            </div>
          )}

          {/* Bottom Quick-Jump Footer (matching screenshot: Ontem | Hoje | Amanhã + quick jumps + gear) */}
          <div className="mt-4 flex items-center justify-between gap-3 border-t border-slate-100 pt-3">
            <div className="flex flex-wrap items-center gap-1 text-xs font-medium">
              <button
                type="button"
                onClick={() => pickDate(shiftCalendarDate(todayStr, -1))}
                className="rounded-md px-2 py-1 text-[#3B5BFF] transition-colors hover:bg-blue-50"
              >
                Ontem
              </button>
              <span className="text-slate-200" aria-hidden="true">|</span>
              <button
                type="button"
                onClick={() => pickDate(todayStr)}
                className="rounded-md px-2 py-1 text-[#3B5BFF] transition-colors hover:bg-blue-50"
              >
                Hoje
              </button>
              <span className="text-slate-200" aria-hidden="true">|</span>
              <button
                type="button"
                onClick={() => pickDate(shiftCalendarDate(todayStr, 1))}
                className="rounded-md px-2 py-1 text-[#3B5BFF] transition-colors hover:bg-blue-50"
              >
                Amanhã
              </button>
              <span className="hidden text-slate-200 sm:inline" aria-hidden="true">|</span>
              <button
                type="button"
                onClick={() => pickDate(shiftCalendarDate(todayStr, 7))}
                className="hidden rounded-md px-2 py-1 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 sm:inline"
              >
                +7 dias
              </button>
              <button
                type="button"
                onClick={() => pickDate(shiftCalendarDate(todayStr, 30))}
                className="hidden rounded-md px-2 py-1 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 sm:inline"
              >
                +30 dias
              </button>
            </div>

            <Link
              href="/configuracoes"
              title="Configurações da agenda e expediente"
              aria-label="Configurações da agenda e expediente"
              className="flex h-7 w-7 items-center justify-center rounded-lg text-[#3B5BFF] transition-colors hover:bg-blue-50"
            >
              <Settings size={15} strokeWidth={1.8} />
            </Link>
          </div>
        </div>
      ) : null}

      {/* Floating bottom-center pill trigger matching screenshot */}
      <button
        type="button"
        onClick={handleToggle}
        aria-expanded={isOpen}
        className={`pointer-events-auto inline-flex items-center gap-2 rounded-full border px-5 py-2.5 text-sm font-medium whitespace-nowrap shadow-[0_6px_22px_rgba(15,23,42,0.12)] backdrop-blur-sm transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B5BFF] ${
          isOpen
            ? "border-[#3B5BFF]/40 bg-white text-[#3B5BFF]"
            : "border-slate-200/90 bg-[#F3F4F6]/95 text-slate-700 hover:bg-white hover:text-slate-950"
        }`}
      >
        <Calendar size={16} className="text-[#3B5BFF]" strokeWidth={1.9} />
        <span>Calendário</span>
      </button>
    </div>
  );
}
