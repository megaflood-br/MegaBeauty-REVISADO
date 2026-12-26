"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import {
  ALL_WORK_DAYS,
  WORK_WEEKDAYS,
  formatWorkDaysSummary,
  parseWorkDays,
  serializeWorkDays,
} from "@/lib/work-days";

const PRESETS: { label: string; days: number[]; csv: string }[] = [
  { label: "Seg a Sex", days: [1, 2, 3, 4, 5], csv: "1,2,3,4,5" },
  { label: "Ter a Sáb", days: [2, 3, 4, 5, 6], csv: "2,3,4,5,6" },
  { label: "Seg a Sáb", days: [1, 2, 3, 4, 5, 6], csv: "1,2,3,4,5,6" },
  { label: "Todos os dias", days: [0, 1, 2, 3, 4, 5, 6], csv: "0,1,2,3,4,5,6" },
];

export function SalonWorkDaysField({ defaultValue }: { defaultValue?: string | null }) {
  const [days, setDays] = useState<number[]>(() => parseWorkDays(defaultValue, ALL_WORK_DAYS));
  const serialized = serializeWorkDays(days);

  return (
    <div className="space-y-3 rounded-xl border border-line bg-slate-50/70 p-4">
      <input type="hidden" name="workDays" value={serialized} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-sm font-semibold text-ink">Dias de funcionamento do salão</div>
          <p className="text-xs text-ink-soft">
            Agendamentos na agenda, no app e no link online ficam bloqueados nos dias em que o salão estiver fechado.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {PRESETS.map((preset) => (
            <button
              key={preset.csv}
              type="button"
              onClick={() => setDays(preset.days)}
              className={cn(
                "rounded-md border px-2 py-1 text-[11px] font-medium transition",
                serialized === preset.csv
                  ? "border-blue-600 bg-blue-50 text-blue-700"
                  : "border-line bg-white text-ink-soft hover:border-slate-300 hover:text-ink",
              )}
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1.5" role="group" aria-label="Dias de funcionamento do salão">
        {WORK_WEEKDAYS.map((weekday) => {
          const selected = days.includes(weekday.day);
          return (
            <button
              key={weekday.day}
              type="button"
              aria-pressed={selected}
              title={weekday.label}
              onClick={() =>
                setDays((current) => {
                  if (current.includes(weekday.day)) {
                    // Always keep at least one day enabled
                    if (current.length <= 1) return current;
                    return current.filter((d) => d !== weekday.day);
                  }
                  return [...current, weekday.day].sort((a, b) => a - b);
                })
              }
              className={cn(
                "flex flex-col items-center justify-center rounded-xl border py-2.5 text-xs font-semibold transition",
                selected
                  ? "border-blue-600 bg-blue-600 text-white shadow-sm"
                  : "border-line bg-white text-slate-500 hover:border-slate-300 hover:bg-slate-50 hover:text-ink",
              )}
            >
              <span>{weekday.short}</span>
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-between text-xs text-ink-soft">
        <span>
          Expediente do salão:{" "}
          <strong className="font-medium text-ink">{formatWorkDaysSummary(days)}</strong>
        </span>
        <span>
          {days.length} {days.length === 1 ? "dia" : "dias"}
        </span>
      </div>
    </div>
  );
}
