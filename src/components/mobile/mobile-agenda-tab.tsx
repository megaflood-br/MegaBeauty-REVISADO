"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import {
  Calendar,
  CalendarPlus,
  CalendarRange,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Clock,
  List,
  Lock,
  PlayCircle,
  Receipt,
  Scissors,
  User,
  XCircle,
} from "lucide-react";
import type { MobileAppointmentItem, MobileBootstrapPayload } from "@/lib/mobile-api-server";
import { buildMobileWeekStrip } from "@/lib/mobile-app";
import {
  buildMonthGrid,
  CALENDAR_MONTHS_SHORT_PT,
  CALENDAR_WEEKDAYS_PT,
  formatCalendarMonthHeader,
  parseYearMonth,
  shiftYearMonth,
  yearMonthFromDate,
} from "@/lib/agenda-calendar";
import { formatTime, shiftCalendarDate } from "@/lib/dates";
import { effectiveWorkingWindow, isWorkingOnDate } from "@/lib/work-days";
import { formatBRL } from "@/lib/money";
import { STATUS_LABEL, type AppointmentStatus } from "@/lib/constants";
import { updateAppointmentStatus } from "@/app/actions/appointments";
import { createComandaFromAppointment } from "@/app/actions/comandas";
import { MobileBottomSheet } from "@/components/mobile/mobile-sheet";
import { MobileAgendaTimeline } from "@/components/mobile/mobile-agenda-timeline";
import type { MobileAppointmentPrefill } from "@/components/mobile/mobile-action-sheets";

type AgendaViewMode = "list" | "timeline";
const AGENDA_VIEW_STORAGE_KEY = "mobile_agenda_view_mode_v1";
const AGENDA_VIEW_CHANGE_EVENT = "mobile-agenda-view-change";
let fallbackAgendaViewMode: AgendaViewMode | null = null;

function readAgendaViewMode(): AgendaViewMode {
  try {
    const saved = window.localStorage.getItem(AGENDA_VIEW_STORAGE_KEY);
    if (saved === "timeline" || saved === "list") return saved;
  } catch {
    // Ignore storage errors in private mode
  }
  return fallbackAgendaViewMode ?? "list";
}

function subscribeAgendaViewMode(callback: () => void): () => void {
  const handler = () => callback();
  window.addEventListener("storage", handler);
  window.addEventListener(AGENDA_VIEW_CHANGE_EVENT, handler);
  return () => {
    window.removeEventListener("storage", handler);
    window.removeEventListener(AGENDA_VIEW_CHANGE_EVENT, handler);
  };
}

function statusChipStyle(status: string) {
  switch (status) {
    case "CONFIRMED":
      return "bg-[#25C17B]/15 text-[#147A4B] border-[#25C17B]/40";
    case "IN_PROGRESS":
      return "bg-[#FFA500]/15 text-[#A86500] border-[#FFA500]/40";
    case "COMPLETED":
      return "bg-[#5D7684]/15 text-[#3F535E] border-[#5D7684]/40";
    case "CANCELLED":
    case "NO_SHOW":
      return "bg-[#F86B6B]/15 text-[#B42323] border-[#F86B6B]/40";
    default:
      return "bg-[#1693F6]/15 text-[#0B5FA5] border-[#1693F6]/40";
  }
}

export function MobileAgendaTab({
  data,
  selectedDate,
  loadingDate,
  selectedAppointment,
  onSelectDate,
  onSelectAppointment,
  onOpenNewAppointment,
  onRefresh,
  onOpenComanda,
  onToast,
}: {
  data: MobileBootstrapPayload;
  selectedDate: string;
  loadingDate: boolean;
  selectedAppointment: MobileAppointmentItem | null;
  onSelectDate: (dateStr: string) => void;
  onSelectAppointment: (appt: MobileAppointmentItem | null) => void;
  onOpenNewAppointment: (prefill?: MobileAppointmentPrefill) => void;
  onRefresh: () => Promise<void>;
  onOpenComanda: (comandaId: string) => void;
  onToast: (message: string) => void;
}) {
  const [profFilter, setProfFilter] = useState<string>("ALL");
  const [calendarSheetOpen, setCalendarSheetOpen] = useState(false);
  const [calendarMonth, setCalendarMonth] = useState<string>(() => yearMonthFromDate(selectedDate));
  const [calendarYearMode, setCalendarYearMode] = useState(false);
  const viewMode = useSyncExternalStore<AgendaViewMode>(
    subscribeAgendaViewMode,
    readAgendaViewMode,
    () => "list",
  );
  const [busyAction, setBusyAction] = useState<string | null>(null);

  const calendarCurrentYM = useMemo(() => yearMonthFromDate(data.today), [data.today]);
  const calendarDays = useMemo(() => buildMonthGrid(calendarMonth), [calendarMonth]);
  const calendarParts = useMemo(() => parseYearMonth(calendarMonth), [calendarMonth]);

  function changeViewMode(next: AgendaViewMode) {
    fallbackAgendaViewMode = next;
    try {
      window.localStorage.setItem(AGENDA_VIEW_STORAGE_KEY, next);
    } catch {
      // Ignore storage errors in private mode
    }
    window.dispatchEvent(new Event(AGENDA_VIEW_CHANGE_EVENT));
  }

  const weekDays = useMemo(
    () => buildMobileWeekStrip(selectedDate, data.today),
    [selectedDate, data.today],
  );

  const canViewAllAgenda = data.permissions.agendaViewAll;
  const scopedAppointments = useMemo(() => {
    if (canViewAllAgenda) return data.appointments;
    if (!data.user.professionalId) return [];
    return data.appointments.filter((item) => item.professionalId === data.user.professionalId);
  }, [canViewAllAgenda, data.appointments, data.user.professionalId]);

  const filteredAppointments = useMemo(() => {
    if (!canViewAllAgenda || profFilter === "ALL") return scopedAppointments;
    return scopedAppointments.filter((item) => item.professionalId === profFilter);
  }, [canViewAllAgenda, profFilter, scopedAppointments]);

  const focusedProfessional = useMemo(() => {
    const targetId = !canViewAllAgenda
      ? data.user.professionalId
      : profFilter !== "ALL"
        ? profFilter
        : null;
    if (!targetId) return null;
    return data.professionals.find((p) => p.id === targetId) ?? null;
  }, [canViewAllAgenda, data.professionals, data.user.professionalId, profFilter]);

  const dayWorkingWindow = useMemo(
    () =>
      effectiveWorkingWindow({
        date: selectedDate,
        salon: {
          openTime: data.tenant.openTime,
          closeTime: data.tenant.closeTime,
          workDays: data.tenant.workDays,
        },
        professional: focusedProfessional
          ? {
              name: focusedProfessional.nickname || focusedProfessional.name,
              workStart: focusedProfessional.workStart,
              workEnd: focusedProfessional.workEnd,
              workDays: focusedProfessional.workDays,
            }
          : null,
      }),
    [
      data.tenant.closeTime,
      data.tenant.openTime,
      data.tenant.workDays,
      focusedProfessional,
      selectedDate,
    ],
  );

  const monthLabel = useMemo(() => {
    const dt = new Date(`${selectedDate}T12:00:00Z`);
    return dt.toLocaleDateString("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" });
  }, [selectedDate]);

  async function handleStatusChange(appointmentId: string, nextStatus: string) {
    setBusyAction(nextStatus);
    try {
      const res = await updateAppointmentStatus(appointmentId, nextStatus);
      if (res && "error" in res && res.error) {
        onToast(res.error);
        return;
      }
      onToast(`Status atualizado para ${STATUS_LABEL[nextStatus as AppointmentStatus] ?? nextStatus}.`);
      onSelectAppointment(null);
      await onRefresh();
    } finally {
      setBusyAction(null);
    }
  }

  async function handleOpenComanda(appointmentId: string) {
    setBusyAction("COMANDA");
    try {
      const res = await createComandaFromAppointment(appointmentId);
      if (res && "error" in res && res.error) {
        onToast(res.error);
        return;
      }
      await onRefresh();
      onSelectAppointment(null);
      if (res && "id" in res && res.id) {
        onOpenComanda(res.id);
      }
    } finally {
      setBusyAction(null);
    }
  }

  return (
    <div className="space-y-4 pb-4">
      {/* Compact calendar week strip */}
      <section className="rounded-[24px] border border-line bg-paper p-3.5 shadow-xs">
        <div className="flex items-center justify-between gap-2 pb-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setCalendarMonth(yearMonthFromDate(selectedDate));
                setCalendarYearMode(false);
                setCalendarSheetOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-sand/75 px-3 py-1.5 text-sm font-bold capitalize text-ink transition active:scale-95"
            >
              <Calendar size={15} className="text-wine" />
              <span>{monthLabel}</span>
              <ChevronDown size={14} className="text-ink-soft" />
            </button>
            {selectedDate !== data.today ? (
              <button
                type="button"
                onClick={() => onSelectDate(data.today)}
                className="rounded-full bg-gold-soft/75 px-2.5 py-1 text-[11px] font-semibold text-wine-deep"
              >
                Hoje
              </button>
            ) : null}
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onSelectDate(shiftCalendarDate(selectedDate, -7))}
              aria-label="Semana anterior"
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-sand text-ink transition active:scale-95"
            >
              <ChevronLeft size={18} />
            </button>
            <button
              type="button"
              onClick={() => onSelectDate(shiftCalendarDate(selectedDate, 7))}
              aria-label="Próxima semana"
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-sand text-ink transition active:scale-95"
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {weekDays.map((day) => (
            <button
              key={day.dateStr}
              type="button"
              onClick={() => onSelectDate(day.dateStr)}
              className={`flex min-h-[60px] flex-col items-center justify-center rounded-2xl transition active:scale-95 ${
                day.isSelected
                  ? "bg-wine text-white shadow-sm"
                  : day.isToday
                    ? "border border-wine/40 bg-gold-soft/55 text-wine-deep"
                    : "bg-sand/65 text-ink hover:bg-sand"
              }`}
            >
              <span
                className={`text-[10px] font-semibold uppercase ${
                  day.isSelected ? "text-white/85" : "text-ink-soft"
                }`}
              >
                {day.weekdayShort}
              </span>
              <span className="mt-0.5 text-base font-bold tabular-nums">{day.dayNumber}</span>
              {day.isToday ? (
                <span
                  className={`mt-0.5 h-1.5 w-1.5 rounded-full ${
                    day.isSelected ? "bg-white" : "bg-wine"
                  }`}
                />
              ) : null}
            </button>
          ))}
        </div>
      </section>

      {/* Professional filter chips */}
      {canViewAllAgenda && data.professionals.length > 1 ? (
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-0.5 sm:mx-0 sm:px-0">
          <button
            type="button"
            onClick={() => setProfFilter("ALL")}
            className={`min-h-[42px] shrink-0 rounded-full px-4 text-xs font-semibold transition active:scale-95 ${
              profFilter === "ALL"
                ? "bg-[var(--brand-secondary,#0f172a)] text-white"
                : "border border-line bg-paper text-ink"
            }`}
          >
            Todas ({scopedAppointments.length})
          </button>
          {data.professionals.map((prof) => {
            const count = scopedAppointments.filter((a) => a.professionalId === prof.id).length;
            const active = profFilter === prof.id;
            return (
              <button
                key={prof.id}
                type="button"
                onClick={() => setProfFilter(prof.id)}
                className={`flex min-h-[42px] shrink-0 items-center gap-2 rounded-full px-3.5 text-xs font-semibold transition active:scale-95 ${
                  active
                    ? "bg-[var(--brand-secondary,#0f172a)] text-white"
                    : "border border-line bg-paper text-ink"
                }`}
              >
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: prof.color || "#b45309" }}
                />
                {prof.nickname || prof.name.split(/\s+/)[0]} ({count})
              </button>
            );
          })}
        </div>
      ) : null}

      {/* View mode switcher bar (Ocupados vs Grade completa estilo Google Calendar) */}
      <div className="flex items-center justify-between gap-2">
        <div className="text-xs font-semibold text-ink-soft">
          {filteredAppointments.length === 0
            ? "Nenhum horário ocupado"
            : filteredAppointments.length === 1
              ? "1 horário ocupado"
              : `${filteredAppointments.length} horários ocupados`}
        </div>

        <div
          role="group"
          aria-label="Modo de visualização da agenda"
          className="inline-flex rounded-2xl border border-line bg-paper p-1 shadow-xs"
        >
          <button
            type="button"
            onClick={() => changeViewMode("list")}
            aria-pressed={viewMode === "list"}
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition active:scale-95 ${
              viewMode === "list"
                ? "bg-[var(--brand-secondary,#0f172a)] text-white shadow-xs"
                : "text-ink-soft hover:text-ink"
            }`}
          >
            <List size={14} />
            Ocupados
          </button>
          <button
            type="button"
            onClick={() => changeViewMode("timeline")}
            aria-pressed={viewMode === "timeline"}
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition active:scale-95 ${
              viewMode === "timeline"
                ? "bg-wine text-white shadow-xs"
                : "text-ink-soft hover:text-ink"
            }`}
          >
            <CalendarRange size={14} />
            Horários
          </button>
        </div>
      </div>

      {!dayWorkingWindow.open && dayWorkingWindow.closedReason ? (
        <div
          role="status"
          className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-900"
        >
          <Lock size={15} className="mt-0.5 shrink-0 text-rose-600" />
          <span>
            <strong>Fora do expediente:</strong> {dayWorkingWindow.closedReason}
          </span>
        </div>
      ) : null}

      {/* Timeline list or Google Calendar day grid */}
      {loadingDate ? (
        <div className="space-y-2.5">
          {[1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="h-20 animate-pulse rounded-2xl border border-line bg-paper/70"
            />
          ))}
        </div>
      ) : !canViewAllAgenda && !data.user.professionalId ? (
        <div className="rounded-3xl border border-amber-200 bg-amber-50 p-6 text-center">
          <p className="text-sm font-bold text-amber-950">Usuário sem profissional vinculada</p>
          <p className="mt-1 text-xs text-amber-900">
            Peça ao administrador para vincular seu usuário à sua profissional em Usuários para visualizar sua agenda.
          </p>
        </div>
      ) : viewMode === "timeline" ? (
        <MobileAgendaTimeline
          appointments={filteredAppointments}
          openTime={dayWorkingWindow.open ? dayWorkingWindow.openLabel : data.tenant.openTime}
          closeTime={dayWorkingWindow.open ? dayWorkingWindow.closeLabel : data.tenant.closeTime}
          isToday={selectedDate === data.today}
          showProfessionalName={canViewAllAgenda && profFilter === "ALL"}
          canCreate={data.permissions.agendaCreate && dayWorkingWindow.open}
          closedReason={dayWorkingWindow.closedReason}
          onSelectAppointment={(appt) => onSelectAppointment(appt)}
          onSelectEmptySlot={(time) =>
            onOpenNewAppointment({
              time,
              professionalId:
                canViewAllAgenda && profFilter !== "ALL" ? profFilter : undefined,
            })
          }
        />
      ) : filteredAppointments.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-line bg-paper p-8 text-center">
          <p className="text-base font-bold text-ink">Agenda livre neste dia</p>
          <p className="mt-1 text-xs text-ink-soft">
            Nenhum horário marcado para o filtro selecionado.
          </p>
          {data.permissions.agendaCreate ? (
            <button
              type="button"
              onClick={() =>
                onOpenNewAppointment(
                  canViewAllAgenda && profFilter !== "ALL"
                    ? { professionalId: profFilter }
                    : undefined,
                )
              }
              className="mt-4 inline-flex min-h-[46px] items-center gap-2 rounded-2xl bg-wine px-5 text-sm font-semibold text-white transition hover:bg-wine-deep active:scale-95"
            >
              <CalendarPlus size={18} />
              Agendar horário
            </button>
          ) : null}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-2">
          {filteredAppointments.map((appt) => (
            <button
              key={appt.id}
              type="button"
              onClick={() => onSelectAppointment(appt)}
              className="flex min-h-[82px] w-full items-stretch gap-3 rounded-2xl border border-line bg-paper p-3.5 text-left shadow-xs transition active:scale-[0.99]"
            >
              <div
                className="w-1.5 shrink-0 rounded-full"
                style={{ backgroundColor: appt.professionalColor || "#b45309" }}
              />
              <div className="flex w-13 shrink-0 flex-col justify-center">
                <span className="text-sm font-bold tabular-nums text-ink">
                  {formatTime(new Date(appt.startAt))}
                </span>
                <span className="text-[11px] tabular-nums text-ink-soft">
                  {formatTime(new Date(appt.endAt))}
                </span>
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <span className="truncate text-sm font-bold text-ink">{appt.clientName}</span>
                  <span
                    className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${statusChipStyle(appt.status)}`}
                  >
                    {STATUS_LABEL[appt.status as AppointmentStatus] ?? appt.status}
                  </span>
                </div>
                <p className="mt-0.5 truncate text-xs text-ink-soft">
                  {appt.services.map((s) => s.name).join(" · ") || "Serviço"}
                </p>
                <div className="mt-2 flex items-center justify-between text-[11px]">
                  <span className="truncate text-ink-soft">{appt.professionalName}</span>
                  <div className="flex items-center gap-2">
                    {appt.comandaId ? (
                      <span className="rounded-md bg-gold-soft/75 px-1.5 py-0.5 text-[10px] font-semibold text-wine-deep">
                        Comanda
                      </span>
                    ) : null}
                    <span className="font-bold tabular-nums text-ink">
                      {formatBRL(appt.totalCents)}
                    </span>
                  </div>
                </div>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Appointment Detail Bottom Sheet */}
      <MobileBottomSheet
        open={Boolean(selectedAppointment)}
        onClose={() => onSelectAppointment(null)}
        title={selectedAppointment?.clientName ?? "Atendimento"}
        subtitle={
          selectedAppointment
            ? `${formatTime(new Date(selectedAppointment.startAt))} – ${formatTime(new Date(selectedAppointment.endAt))} · ${selectedAppointment.professionalName}`
            : undefined
        }
      >
        {selectedAppointment ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between rounded-2xl bg-sand/75 px-4 py-3">
              <div>
                <p className="text-[11px] font-medium text-ink-soft">Status atual</p>
                <p className="mt-0.5 text-sm font-bold text-ink">
                  {STATUS_LABEL[selectedAppointment.status as AppointmentStatus] ??
                    selectedAppointment.status}
                </p>
              </div>
              <div className="text-right">
                <p className="text-[11px] font-medium text-ink-soft">Valor estimado</p>
                <p className="mt-0.5 text-base font-bold tabular-nums text-wine-deep">
                  {formatBRL(selectedAppointment.totalCents)}
                </p>
              </div>
            </div>

            <div className="space-y-2 rounded-2xl border border-line p-3.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-ink-soft">
                <Scissors size={14} className="text-wine" />
                Serviços
              </div>
              {selectedAppointment.services.map((srv) => (
                <div key={srv.id} className="flex items-center justify-between text-sm">
                  <span className="font-medium text-ink">
                    {srv.name}{" "}
                    <span className="text-xs text-ink-soft">({srv.durationMin} min)</span>
                  </span>
                  <span className="font-semibold tabular-nums text-ink">
                    {formatBRL(srv.priceCents)}
                  </span>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-2 text-xs text-ink-soft">
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-sand px-3 py-2">
                <User size={14} className="text-wine" />
                {selectedAppointment.clientPhone}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-sand px-3 py-2">
                <Clock size={14} className="text-wine" />
                {selectedAppointment.professionalName}
              </span>
            </div>

            {selectedAppointment.notes ? (
              <div className="rounded-2xl bg-sand/60 px-4 py-3 text-xs text-ink">
                <strong className="block text-ink-soft">Observações</strong>
                <p className="mt-1">{selectedAppointment.notes}</p>
              </div>
            ) : null}

            {/* Primary thumb-zone actions */}
            <div className="space-y-2.5 pt-1">
              {(() => {
                const siblingSameDay = selectedAppointment.comandaId
                  ? []
                  : data.appointments.filter(
                      (a) =>
                        a.clientId === selectedAppointment.clientId &&
                        a.id !== selectedAppointment.id &&
                        a.status !== "CANCELLED",
                    );
                const siblingUnlinked = siblingSameDay.filter((a) => !a.comandaId);
                const siblingWithOpenComanda = siblingSameDay.some((a) => {
                  if (!a.comandaId) return false;
                  const c = data.comandas.find((row) => row.id === a.comandaId);
                  return c?.status === "OPEN";
                });
                const totalGroupedServices =
                  selectedAppointment.services.length +
                  siblingUnlinked.reduce((sum, a) => sum + Math.max(1, a.services.length), 0);
                return (
                  <>
                    {siblingWithOpenComanda || siblingUnlinked.length > 0 ? (
                      <div className="rounded-2xl border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-xs text-sky-950">
                        {siblingWithOpenComanda
                          ? "Este cliente já tem comanda aberta hoje — este serviço será agrupado na mesma comanda."
                          : `Mais ${siblingUnlinked.length} ${siblingUnlinked.length === 1 ? "agendamento" : "agendamentos"} deste cliente hoje serão agrupados na mesma comanda.`}
                      </div>
                    ) : null}
                    {data.permissions.comandas ? (
                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={() => {
                          if (selectedAppointment.comandaId) {
                            const targetId = selectedAppointment.comandaId;
                            onSelectAppointment(null);
                            onOpenComanda(targetId);
                          } else {
                            void handleOpenComanda(selectedAppointment.id);
                          }
                        }}
                        className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-wine px-4 text-sm font-bold text-white shadow-sm transition hover:bg-wine-deep active:scale-[0.98] disabled:opacity-60"
                      >
                        <Receipt size={18} />
                        {busyAction === "COMANDA"
                          ? "Abrindo comanda..."
                          : selectedAppointment.comandaId
                            ? "Abrir comanda vinculada"
                            : siblingWithOpenComanda
                              ? "Adicionar à comanda aberta"
                              : siblingUnlinked.length > 0
                                ? `Abrir comanda agrupada (${totalGroupedServices} serviços)`
                                : "Abrir comanda e cobrar"}
                      </button>
                    ) : null}
                  </>
                );
              })()}

              {data.permissions.agendaEdit ? (
                <div className="grid grid-cols-2 gap-2">
                  {selectedAppointment.status !== "CONFIRMED" &&
                  selectedAppointment.status !== "COMPLETED" ? (
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => void handleStatusChange(selectedAppointment.id, "CONFIRMED")}
                      className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-3 text-xs font-bold text-emerald-800 transition active:scale-[0.98] disabled:opacity-60"
                    >
                      <CheckCircle2 size={16} />
                      {selectedAppointment.status === "PENDING" ? "Aprovar" : "Confirmar"}
                    </button>
                  ) : null}

                  {selectedAppointment.status !== "IN_PROGRESS" &&
                  selectedAppointment.status !== "COMPLETED" ? (
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => void handleStatusChange(selectedAppointment.id, "IN_PROGRESS")}
                      className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl border border-wine/30 bg-gold-soft/75 px-3 text-xs font-bold text-wine-deep transition active:scale-[0.98] disabled:opacity-60"
                    >
                      <PlayCircle size={16} />
                      Em atendimento
                    </button>
                  ) : null}

                  {selectedAppointment.status !== "COMPLETED" ? (
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => void handleStatusChange(selectedAppointment.id, "COMPLETED")}
                      className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl bg-[var(--brand-secondary,#0f172a)] px-3 text-xs font-bold text-white transition active:scale-[0.98] disabled:opacity-60"
                    >
                      <CheckCircle2 size={16} />
                      Concluir
                    </button>
                  ) : null}

                  {selectedAppointment.status !== "CANCELLED" &&
                  selectedAppointment.status !== "COMPLETED" ? (
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => void handleStatusChange(selectedAppointment.id, "CANCELLED")}
                      className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl border border-rose-200 bg-rose-50 px-3 text-xs font-bold text-rose-700 transition active:scale-[0.98] disabled:opacity-60"
                    >
                      <XCircle size={16} />
                      Cancelar
                    </button>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>
        ) : null}
      </MobileBottomSheet>

      <MobileBottomSheet
        open={calendarSheetOpen}
        onClose={() => {
          setCalendarSheetOpen(false);
          setCalendarYearMode(false);
        }}
        title="Calendário"
        subtitle="Navegue rapidamente para qualquer dia ou mês"
      >
        <div className="space-y-4 pb-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setCalendarMonth(shiftYearMonth(calendarMonth, -12))}
                aria-label="Voltar 1 ano"
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-sand text-ink"
              >
                <ChevronsLeft size={17} />
              </button>
              <button
                type="button"
                onClick={() => setCalendarMonth(shiftYearMonth(calendarMonth, -1))}
                aria-label="Mês anterior"
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-sand text-ink"
              >
                <ChevronLeft size={17} />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setCalendarYearMode((v) => !v)}
              className="rounded-xl px-3 py-2 text-sm font-bold capitalize text-ink hover:bg-sand"
            >
              {calendarYearMode
                ? `${calendarParts.year} · Voltar`
                : formatCalendarMonthHeader(calendarMonth, calendarCurrentYM, false)}
            </button>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setCalendarMonth(shiftYearMonth(calendarMonth, 1))}
                aria-label="Próximo mês"
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-sand text-ink"
              >
                <ChevronRight size={17} />
              </button>
              <button
                type="button"
                onClick={() => setCalendarMonth(shiftYearMonth(calendarMonth, 12))}
                aria-label="Avançar 1 ano"
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-sand text-ink"
              >
                <ChevronsRight size={17} />
              </button>
            </div>
          </div>

          {calendarYearMode ? (
            <div className="grid grid-cols-3 gap-2">
              {CALENDAR_MONTHS_SHORT_PT.map((label, idx) => {
                const ym = `${calendarParts.year}-${String(idx + 1).padStart(2, "0")}`;
                const active = ym === calendarMonth;
                return (
                  <button
                    key={ym}
                    type="button"
                    onClick={() => {
                      setCalendarMonth(ym);
                      setCalendarYearMode(false);
                    }}
                    className={`h-11 rounded-xl text-xs font-semibold ${
                      active
                        ? "bg-[#1A73E8] text-white"
                        : "border border-line bg-sand/60 text-ink"
                    }`}
                  >
                    {label} {calendarParts.year}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-7 gap-y-1.5 text-center">
              {CALENDAR_WEEKDAYS_PT.map((w) => (
                <div key={w} className="pb-1 text-[10px] font-semibold text-ink-soft">
                  {w}
                </div>
              ))}
              {calendarDays.map((cell) => {
                const isSelected = cell.date === selectedDate;
                const isToday = cell.date === data.today;
                const isClosed = !isWorkingOnDate(data.tenant.workDays, cell.date);
                const isWeekend = cell.weekday === 0 || cell.weekday === 6;

                let cls = "text-ink";
                if (!cell.inMonth) cls = "text-slate-400";
                else if (isSelected) cls = "bg-[#1A73E8] font-bold text-white";
                else if (isToday) cls = "bg-[#FFF05A] font-bold text-slate-900";
                else if (isClosed || isWeekend) cls = "text-rose-500";

                return (
                  <button
                    key={cell.date}
                    type="button"
                    onClick={() => {
                      onSelectDate(cell.date);
                      setCalendarSheetOpen(false);
                    }}
                    className={`mx-auto flex h-10 w-10 items-center justify-center rounded-xl text-xs tabular-nums transition active:scale-95 ${cls}`}
                  >
                    {cell.day}
                  </button>
                );
              })}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
            {[
              { label: "Ontem", target: shiftCalendarDate(data.today, -1) },
              { label: "Hoje", target: data.today },
              { label: "Amanhã", target: shiftCalendarDate(data.today, 1) },
              { label: "+7d", target: shiftCalendarDate(data.today, 7) },
              { label: "+30d", target: shiftCalendarDate(data.today, 30) },
            ].map((shortcut) => (
              <button
                key={shortcut.label}
                type="button"
                onClick={() => {
                  onSelectDate(shortcut.target);
                  setCalendarSheetOpen(false);
                }}
                className="rounded-xl bg-sand px-3 py-2 text-xs font-semibold text-[#3B5BFF]"
              >
                {shortcut.label}
              </button>
            ))}
          </div>
        </div>
      </MobileBottomSheet>
    </div>
  );
}
