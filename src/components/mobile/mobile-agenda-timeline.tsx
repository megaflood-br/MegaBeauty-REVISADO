"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Clock, Plus } from "lucide-react";
import type { MobileAppointmentItem } from "@/lib/mobile-api-server";
import { formatTime, minutesInTz } from "@/lib/dates";
import { STATUS_LABEL, type AppointmentStatus } from "@/lib/constants";
import {
  buildTimelineHourSlots,
  computeCurrentTimeIndicator,
  computeEventBox,
  computeMobileTimelineBounds,
  formatMinutesHHmm,
  layoutTimelineEvents,
} from "@/lib/mobile-agenda-grid";

const PX_PER_HOUR = 84;

function statusDotColor(status: string): string {
  switch (status) {
    case "CONFIRMED":
      return "bg-[#25C17B]";
    case "IN_PROGRESS":
      return "bg-[#FFA500]";
    case "COMPLETED":
      return "bg-[#5D7684]";
    case "CANCELLED":
    case "NO_SHOW":
      return "bg-[#F86B6B]";
    default:
      return "bg-[#1693F6]";
  }
}

export function MobileAgendaTimeline({
  appointments,
  openTime,
  closeTime,
  isToday,
  showProfessionalName,
  canCreate,
  closedReason,
  onSelectAppointment,
  onSelectEmptySlot,
}: {
  appointments: MobileAppointmentItem[];
  openTime: string;
  closeTime: string;
  isToday: boolean;
  showProfessionalName: boolean;
  canCreate: boolean;
  closedReason?: string | null;
  onSelectAppointment: (appt: MobileAppointmentItem) => void;
  onSelectEmptySlot: (hhmm: string) => void;
}) {
  const [nowMin, setNowMin] = useState<number>(() => minutesInTz(new Date()));
  const nowLineRef = useRef<HTMLDivElement | null>(null);
  const autoScrolledRef = useRef<boolean>(false);

  useEffect(() => {
    if (!isToday) return;
    const sync = () => setNowMin(minutesInTz(new Date()));
    sync();
    const timer = window.setInterval(sync, 30_000);
    return () => window.clearInterval(timer);
  }, [isToday]);

  const parsedEvents = useMemo(() => {
    return appointments.map((appt) => {
      const startDate = new Date(appt.startAt);
      const endDate = new Date(appt.endAt);
      const startMin = minutesInTz(startDate);
      const rawEndMin = minutesInTz(endDate);
      const endMin = rawEndMin > startMin ? rawEndMin : startMin + 30;
      return {
        id: appt.id,
        startMin,
        endMin,
        appt,
      };
    });
  }, [appointments]);

  const bounds = useMemo(
    () => computeMobileTimelineBounds(openTime, closeTime, parsedEvents),
    [openTime, closeTime, parsedEvents],
  );

  const hourSlots = useMemo(
    () => buildTimelineHourSlots(bounds.startMin, bounds.endMin),
    [bounds.startMin, bounds.endMin],
  );

  const positioned = useMemo(() => layoutTimelineEvents(parsedEvents), [parsedEvents]);

  const totalHeightPx = hourSlots.length * PX_PER_HOUR;

  const nowIndicator = useMemo(
    () =>
      isToday
        ? computeCurrentTimeIndicator(nowMin, bounds.startMin, bounds.endMin, PX_PER_HOUR)
        : { visible: false, topPx: 0, label: formatMinutesHHmm(nowMin) },
    [isToday, nowMin, bounds.startMin, bounds.endMin],
  );

  const scrollToNow = useCallback(() => {
    if (!nowLineRef.current) return;
    nowLineRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
  }, []);

  useEffect(() => {
    if (!isToday || !nowIndicator.visible) {
      autoScrolledRef.current = false;
      return;
    }
    if (autoScrolledRef.current) return;
    autoScrolledRef.current = true;
    const raf = window.requestAnimationFrame(() => {
      nowLineRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
    return () => window.cancelAnimationFrame(raf);
  }, [isToday, nowIndicator.visible]);

  return (
    <section
      aria-label="Grade de horários do dia"
      className="overflow-hidden rounded-[24px] border border-line bg-paper shadow-xs"
    >
      {/* Compact timeline header bar */}
      <div className="flex items-center justify-between gap-2 border-b border-line/80 bg-sand/45 px-3.5 py-2.5">
        <div className="flex items-center gap-2 text-xs text-ink-soft">
          <Clock size={14} className="shrink-0 text-wine" />
          <span className="font-semibold tabular-nums text-ink">
            {formatMinutesHHmm(bounds.startMin)} – {formatMinutesHHmm(bounds.endMin)}
          </span>
          {canCreate ? (
            <span className="hidden text-[11px] sm:inline">· Toque em um horário livre para agendar</span>
          ) : null}
        </div>

        {isToday && nowIndicator.visible ? (
          <button
            type="button"
            onClick={scrollToNow}
            className="inline-flex min-h-[32px] items-center gap-1.5 rounded-full bg-rose-600/10 px-2.5 text-[11px] font-bold tabular-nums text-rose-700 transition hover:bg-rose-600/15 active:scale-95"
          >
            <span className="h-2 w-2 rounded-full bg-rose-600" />
            Agora · {nowIndicator.label}
          </button>
        ) : null}
      </div>

      {/* Hint on mobile when closed or empty */}
      {closedReason ? (
        <div className="border-b border-rose-200 bg-rose-50 px-3.5 py-2 text-[11px] font-medium text-rose-900">
          Agendamentos bloqueados neste dia ({closedReason})
        </div>
      ) : canCreate && appointments.length === 0 ? (
        <div className="border-b border-line/60 bg-gold-soft/35 px-3.5 py-2 text-[11px] font-medium text-wine-deep">
          Todos os horários livres. Toque em qualquer faixa abaixo para agendar direto no horário.
        </div>
      ) : null}

      {/* Google Calendar–style hourly timeline */}
      <div className="relative flex select-none px-1.5 pb-4 pt-3">
        {/* Left time gutter */}
        <div
          className="relative w-[52px] shrink-0 pr-2 text-right"
          style={{ height: `${totalHeightPx}px` }}
        >
          {hourSlots.map((slot, idx) => (
            <div
              key={slot.startMin}
              className="absolute right-2 -translate-y-1/2 text-[11px] font-semibold tabular-nums text-ink-soft"
              style={{ top: `${idx * PX_PER_HOUR}px` }}
            >
              {slot.label}
            </div>
          ))}
          {/* Closing boundary hour label */}
          <div
            className="absolute right-2 -translate-y-1/2 text-[11px] font-semibold tabular-nums text-ink-soft"
            style={{ top: `${totalHeightPx}px` }}
          >
            {formatMinutesHHmm(bounds.endMin)}
          </div>

          {/* Live current-time label badge in gutter */}
          {nowIndicator.visible ? (
            <div
              className="pointer-events-none absolute right-1 z-30 -translate-y-1/2 rounded-md bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold leading-none tabular-nums text-white shadow-xs"
              style={{ top: `${nowIndicator.topPx}px` }}
            >
              {nowIndicator.label}
            </div>
          ) : null}
        </div>

        {/* Right schedule track */}
        <div
          className="relative min-w-0 flex-1 border-l border-line/80"
          style={{ height: `${totalHeightPx}px` }}
        >
          {/* Hourly background rows + tappable 30-min empty slots */}
          {hourSlots.map((slot, idx) => {
            const topPx = idx * PX_PER_HOUR;
            return (
              <div
                key={slot.startMin}
                className="absolute inset-x-0 border-t border-line/85"
                style={{ top: `${topPx}px`, height: `${PX_PER_HOUR}px` }}
              >
                {canCreate ? (
                  <>
                    <button
                      type="button"
                      onClick={() => onSelectEmptySlot(slot.label)}
                      aria-label={`Agendar às ${slot.label}`}
                      className="group flex h-1/2 w-full items-center justify-end px-2.5 text-left transition hover:bg-wine/[0.04] active:bg-wine/10"
                    >
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold tabular-nums text-ink-soft/0 transition group-hover:text-wine/70 group-active:text-wine">
                        <Plus size={11} />
                        {slot.label}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectEmptySlot(slot.halfLabel)}
                      aria-label={`Agendar às ${slot.halfLabel}`}
                      className="group flex h-1/2 w-full items-center justify-end border-t border-dashed border-line/45 px-2.5 text-left transition hover:bg-wine/[0.04] active:bg-wine/10"
                    >
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold tabular-nums text-ink-soft/0 transition group-hover:text-wine/70 group-active:text-wine">
                        <Plus size={11} />
                        {slot.halfLabel}
                      </span>
                    </button>
                  </>
                ) : (
                  <div className="h-1/2 w-full border-b border-dashed border-line/45" />
                )}
              </div>
            );
          })}

          {/* Closing bottom line */}
          <div
            className="pointer-events-none absolute inset-x-0 border-t border-line/85"
            style={{ top: `${totalHeightPx}px` }}
          />

          {/* Positioned appointment blocks */}
          {positioned.map((ev) => {
            const appt = ev.item.appt;
            const { topPx, heightPx } = computeEventBox(
              ev.startMin,
              ev.visualEndMin,
              bounds.startMin,
              PX_PER_HOUR,
              32,
            );
            const widthPct = 100 / ev.colCount;
            const leftPct = ev.col * widthPct;
            const color = appt.professionalColor || "#b45309";
            const isMuted = appt.status === "CANCELLED" || appt.status === "NO_SHOW";
            const isCompact = heightPx < 54;
            const isNarrow = ev.colCount >= 2;
            const serviceSummary = appt.services.map((s) => s.name).join(" · ") || "Serviço";

            return (
              <button
                key={appt.id}
                type="button"
                onClick={() => onSelectAppointment(appt)}
                style={{
                  top: `${topPx + 1}px`,
                  height: `${heightPx}px`,
                  left: `calc(${leftPct}% + 3px)`,
                  width: `calc(${widthPct}% - 6px)`,
                }}
                className={`absolute z-10 flex overflow-hidden rounded-xl border text-left shadow-xs transition active:scale-[0.99] ${
                  isMuted
                    ? "border-line/70 bg-sand/85 opacity-70"
                    : "border-line/90 bg-paper hover:border-wine/40"
                }`}
              >
                <span
                  className="h-full w-1.5 shrink-0"
                  style={{ backgroundColor: color }}
                />
                <div className="flex min-w-0 flex-1 flex-col justify-center px-2 py-1">
                  {isCompact ? (
                    <div className="flex items-center gap-1.5 overflow-hidden">
                      <span
                        className={`h-2 w-2 shrink-0 rounded-full ${statusDotColor(appt.status)}`}
                        title={STATUS_LABEL[appt.status as AppointmentStatus] ?? appt.status}
                      />
                      <span
                        className={`truncate text-xs font-bold text-ink ${
                          isMuted ? "line-through" : ""
                        }`}
                      >
                        {appt.clientName}
                      </span>
                      {!isNarrow ? (
                        <span className="ml-auto shrink-0 text-[10px] font-semibold tabular-nums text-ink-soft">
                          {formatTime(new Date(appt.startAt))}
                        </span>
                      ) : null}
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className={`truncate text-xs font-bold leading-tight text-ink ${
                            isMuted ? "line-through" : ""
                          }`}
                        >
                          {appt.clientName}
                        </span>
                        <span
                          className={`h-2 w-2 shrink-0 rounded-full ${statusDotColor(appt.status)}`}
                          title={STATUS_LABEL[appt.status as AppointmentStatus] ?? appt.status}
                        />
                      </div>
                      <div className="mt-0.5 flex items-center gap-1.5 text-[10px] font-semibold tabular-nums text-ink-soft">
                        <span>
                          {formatTime(new Date(appt.startAt))}–{formatTime(new Date(appt.endAt))}
                        </span>
                        {showProfessionalName && !isNarrow ? (
                          <span className="truncate font-medium">· {appt.professionalName}</span>
                        ) : null}
                      </div>
                      {heightPx >= 72 ? (
                        <p className="mt-0.5 truncate text-[11px] leading-tight text-ink-soft">
                          {serviceSummary}
                        </p>
                      ) : null}
                    </>
                  )}
                </div>
              </button>
            );
          })}

          {/* Live Google Calendar current-time red indicator line */}
          {nowIndicator.visible ? (
            <div
              ref={nowLineRef}
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 z-20 flex items-center"
              style={{ top: `${nowIndicator.topPx}px`, transform: "translateY(-50%)" }}
            >
              <span className="-ml-[5px] h-2.5 w-2.5 shrink-0 rounded-full bg-rose-600 ring-2 ring-paper" />
              <div className="h-[2px] flex-1 bg-rose-600" />
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
