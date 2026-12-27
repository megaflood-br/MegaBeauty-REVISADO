"use client";

import { useCallback, useMemo, useState, useSyncExternalStore, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bot,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ExternalLink,
  Link2,
  Lock,
  MessageCircle,
  Palette,
  XCircle,
} from "lucide-react";
import { updateAppointmentStatus } from "@/app/actions/appointments";
import { AppointmentEditor } from "@/components/agenda/appointment-editor";
import { AgendaCalendarPicker } from "@/components/agenda/agenda-calendar-picker";
import { AgendaColorsModal } from "@/components/agenda/agenda-colors-manager";
import { AgendaFilterMenu } from "@/components/agenda/agenda-filter-menu";
import { ScheduleBlockEditor } from "@/components/agenda/schedule-block-editor";
import type {
  AgendaAppointment,
  AgendaClient,
  AgendaProfessional,
  AgendaScheduleBlock,
  AgendaService,
  PendingOnlineRequest,
} from "@/components/agenda/types";
import { Avatar, Button } from "@/components/ui";
import {
  SYSTEM_AGENDA_COLOR_KEYS,
  defaultAgendaColorsConfig,
  resolveAppointmentColor,
  resolveBlockColor,
  type AgendaColorsConfig,
} from "@/lib/agenda-colors";
import {
  buildAgendaFilterCategories,
  countActiveAgendaFilters,
  createDefaultAgendaFilterState,
  isAppointmentVisibleForStatuses,
  sanitizeStoredAgendaFilterState,
  type AgendaFilterState,
} from "@/lib/agenda-filters";
import {
  agendaSlotHeightPx,
  computeOverlapClusterLayout,
  normalizeSlotMinutes,
  projectAppointmentsForBoard,
  shouldShowAgendaSlotLabel,
  type ProjectedBoardEntry,
} from "@/lib/appointments";
import {
  buildSlots,
  formatDayLabel,
  formatTime,
  minutesInTz,
  parseHHmm,
  shiftCalendarDate,
} from "@/lib/dates";
import {
  effectiveWorkingWindow,
  formatWorkDaysSummary,
  isWorkingOnDate,
} from "@/lib/work-days";

const HEADER_H = 80;
const MIN_EVENT_H = 22;
const AGENDA_FILTER_CHANGE_EVENT = "agenda-filter-change";
const agendaFilterMemoryStore = new Map<string, string>();

function readStoredAgendaFilter(storageKey: string): string | null {
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (raw != null) return raw;
  } catch {
    // Ignore storage errors in private mode
  }
  return agendaFilterMemoryStore.get(storageKey) ?? null;
}

function writeStoredAgendaFilter(storageKey: string, serialized: string) {
  agendaFilterMemoryStore.set(storageKey, serialized);
  try {
    window.localStorage.setItem(storageKey, serialized);
  } catch {
    // Ignore storage errors in private mode
  }
  window.dispatchEvent(new Event(AGENDA_FILTER_CHANGE_EVENT));
}

function subscribeAgendaFilter(callback: () => void): () => void {
  const handler = () => callback();
  window.addEventListener("storage", handler);
  window.addEventListener(AGENDA_FILTER_CHANGE_EVENT, handler);
  return () => {
    window.removeEventListener("storage", handler);
    window.removeEventListener(AGENDA_FILTER_CHANGE_EVENT, handler);
  };
}

type Placed = {
  entry: ProjectedBoardEntry<AgendaAppointment>;
  appt: AgendaAppointment;
  start: Date;
  end: Date;
  top: number;
  height: number;
  lane: number;
  lanes: number;
};

function placeAppointments(
  entries: ProjectedBoardEntry<AgendaAppointment>[],
  openMin: number,
  closeMin: number,
  slotMinutes: number,
  slotHeight: number,
): Placed[] {
  const visible: Omit<Placed, "lane" | "lanes">[] = [];

  for (const entry of entries) {
    const start = new Date(entry.startAt);
    const end = new Date(entry.endAt);
    const startMin = minutesInTz(start);
    const endMin = Math.max(startMin + 5, minutesInTz(end));
    const clippedStart = Math.max(startMin, openMin);
    const clippedEnd = Math.min(endMin, closeMin);
    if (clippedEnd <= clippedStart) continue;
    visible.push({
      entry,
      appt: entry.appointment,
      start,
      end,
      top: ((clippedStart - openMin) / slotMinutes) * slotHeight,
      height: Math.max(MIN_EVENT_H, ((clippedEnd - clippedStart) / slotMinutes) * slotHeight),
    });
  }

  return computeOverlapClusterLayout(visible).map(({ item, lane, lanes }) => ({
    ...item,
    lane,
    lanes,
  }));
}

type PlacedBlock = {
  block: AgendaScheduleBlock;
  start: Date;
  end: Date;
  top: number;
  height: number;
};

function placeBlocks(
  items: AgendaScheduleBlock[],
  openMin: number,
  closeMin: number,
  slotMinutes: number,
  slotHeight: number,
): PlacedBlock[] {
  const placed: PlacedBlock[] = [];
  for (const block of items) {
    const start = new Date(block.startAt);
    const end = new Date(block.endAt);
    const startMin = minutesInTz(start);
    const endMin = Math.max(startMin + 5, minutesInTz(end));
    const clippedStart = Math.max(startMin, openMin);
    const clippedEnd = Math.min(endMin, closeMin);
    if (clippedEnd <= clippedStart) continue;
    placed.push({
      block,
      start,
      end,
      top: ((clippedStart - openMin) / slotMinutes) * slotHeight,
      height: Math.max(MIN_EVENT_H, ((clippedEnd - clippedStart) / slotMinutes) * slotHeight),
    });
  }
  return placed;
}

export function AgendaBoard({
  date,
  bookingSlug,
  openTime,
  closeTime,
  salonWorkDays,
  slotMinutes,
  professionals,
  appointments,
  pendingOnlineRequests = [],
  blocks = [],
  clients,
  services,
  canCreate = true,
  canEdit = true,
  canRemove = true,
  canBlockSlots = false,
  canManageColors = true,
  canManageTeam = false,
  canManageServices = false,
  canViewAll = true,
  canCreateComanda = true,
  canViewComanda = true,
  hidePhones = false,
  agendaColors,
}: {
  date: string;
  bookingSlug?: string;
  openTime: string;
  closeTime: string;
  salonWorkDays?: string | null;
  slotMinutes: number;
  professionals: AgendaProfessional[];
  appointments: AgendaAppointment[];
  pendingOnlineRequests?: PendingOnlineRequest[];
  blocks?: AgendaScheduleBlock[];
  clients: AgendaClient[];
  services: AgendaService[];
  canCreate?: boolean;
  canEdit?: boolean;
  canRemove?: boolean;
  canBlockSlots?: boolean;
  canManageColors?: boolean;
  canManageTeam?: boolean;
  canManageServices?: boolean;
  canViewAll?: boolean;
  canCreateComanda?: boolean;
  canViewComanda?: boolean;
  hidePhones?: boolean;
  agendaColors?: AgendaColorsConfig;
}) {
  const router = useRouter();
  const effectiveSlotMinutes = normalizeSlotMinutes(slotMinutes, 15);
  const slotHeight = agendaSlotHeightPx(effectiveSlotMinutes);
  const slots = useMemo(
    () => buildSlots(openTime, closeTime, normalizeSlotMinutes(slotMinutes, 15)),
    [openTime, closeTime, slotMinutes],
  );
  const [colorsConfig, setColorsConfig] = useState<AgendaColorsConfig>(() => agendaColors ?? defaultAgendaColorsConfig());
  const [colorsModalOpen, setColorsModalOpen] = useState(false);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [draft, setDraft] = useState<{ professionalId: string; time: string } | null>(null);
  const [selected, setSelected] = useState<AgendaAppointment | null>(null);
  const [blockDraft, setBlockDraft] = useState<{ professionalId: string; time: string } | null>(null);
  const [selectedBlock, setSelectedBlock] = useState<AgendaScheduleBlock | null>(null);
  const [copiedBookingLink, setCopiedBookingLink] = useState(false);
  const [showPendingQueue, setShowPendingQueue] = useState(true);
  const [queueBusyId, setQueueBusyId] = useState<string | null>(null);
  const [queueNotice, setQueueNotice] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const blockTheme = resolveBlockColor(colorsConfig);

  const filterStorageKey = `agenda_filter_v1:${bookingSlug || "default"}`;
  const readFilterSnapshot = useCallback(
    () => readStoredAgendaFilter(filterStorageKey),
    [filterStorageKey],
  );
  const rawStoredFilter = useSyncExternalStore<string | null>(
    subscribeAgendaFilter,
    readFilterSnapshot,
    () => null,
  );

  const filterCategories = useMemo(
    () => buildAgendaFilterCategories(professionals, services),
    [professionals, services],
  );

  const filterState = useMemo<AgendaFilterState>(() => {
    const proIds = professionals.map((p) => p.id);
    const catIds = filterCategories.map((c) => c.id);
    if (!rawStoredFilter) {
      return createDefaultAgendaFilterState(professionals);
    }
    try {
      return sanitizeStoredAgendaFilterState(JSON.parse(rawStoredFilter), proIds, catIds);
    } catch {
      return createDefaultAgendaFilterState(professionals);
    }
  }, [filterCategories, professionals, rawStoredFilter]);

  function handleFilterChange(next: AgendaFilterState) {
    writeStoredAgendaFilter(filterStorageKey, JSON.stringify(next));
  }

  function handleResetAllFilters() {
    handleFilterChange(createDefaultAgendaFilterState(professionals));
  }

  const activeFilterCount = countActiveAgendaFilters(
    filterState,
    professionals.map((p) => p.id),
  );

  const visibleProfessionals = useMemo(() => {
    if (!canViewAll) return professionals;
    const allowed = new Set(filterState.selectedProfessionalIds);
    return professionals.filter((p) => allowed.has(p.id));
  }, [canViewAll, filterState.selectedProfessionalIds, professionals]);

  const visibleAppointments = useMemo(
    () =>
      appointments.filter((appt) =>
        isAppointmentVisibleForStatuses(appt.status, filterState.selectedStatuses),
      ),
    [appointments, filterState.selectedStatuses],
  );

  const projectedVisibleAppointments = useMemo(
    () => projectAppointmentsForBoard(visibleAppointments),
    [visibleAppointments],
  );

  const visibleBlocks = useMemo(
    () => (filterState.selectedStatuses.includes("BLOCKED") ? blocks : []),
    [blocks, filterState.selectedStatuses],
  );

  const openMin = parseHHmm(openTime);
  const closeMin = parseHHmm(closeTime);
  const gridHeight = slots.length * slotHeight;
  const defaultBlockStart = slots.includes("12:00") ? "12:00" : slots[0] ?? openTime;
  const salonOpenToday = isWorkingOnDate(salonWorkDays, date);
  const salonSchedule = { openTime, closeTime, workDays: salonWorkDays };

  function copyPublicBookingLink() {
    if (!bookingSlug) return;
    const url = `${window.location.origin}/agendar/${bookingSlug}`;
    void navigator.clipboard.writeText(url).then(() => {
      setCopiedBookingLink(true);
      window.setTimeout(() => setCopiedBookingLink(false), 2400);
    });
  }

  function handleReviewOnlineRequest(req: PendingOnlineRequest, nextStatus: "CONFIRMED" | "CANCELLED") {
    setQueueBusyId(req.id);
    setQueueNotice(null);
    startTransition(async () => {
      const res = await updateAppointmentStatus(req.id, nextStatus);
      setQueueBusyId(null);
      if (res && "error" in res && res.error) {
        setQueueNotice(res.error);
        return;
      }
      setQueueNotice(
        nextStatus === "CONFIRMED"
          ? `Agendamento de ${req.clientName} aprovado e confirmação enviada no WhatsApp.`
          : `Solicitação de ${req.clientName} cancelada.`,
      );
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl">Agenda</h1>
          <button
            type="button"
            onClick={() => setCalendarOpen((open) => !open)}
            className="inline-flex items-center gap-1 capitalize text-ink-soft transition hover:text-ink"
            title="Abrir calendário para navegar para outra data"
          >
            <span>{formatDayLabel(date)}</span>
            <ChevronDown size={14} className="opacity-70" />
          </button>
          {!canCreate && !canEdit ? (
            <p className="mt-1 text-sm text-ink-soft">
              {canBlockSlots
                ? "Você pode bloquear e desbloquear horários clicando em um espaço livre ou no botão Bloquear horário."
                : "Consulta apenas. Marcar horário e abrir comanda ficam com quem tem permissão."}
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {bookingSlug ? (
            <div className="inline-flex items-center overflow-hidden rounded-xl border border-line bg-paper">
              <button
                type="button"
                onClick={copyPublicBookingLink}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-ink transition hover:bg-sand whitespace-nowrap"
                title="Copiar link da página de agendamento online para enviar às clientes"
              >
                {copiedBookingLink ? <Check size={14} className="text-emerald-600" /> : <Link2 size={14} />}
                {copiedBookingLink ? "Link copiado!" : "Link de agendamento"}
              </button>
              <a
                href={`/agendar/${bookingSlug}`}
                target="_blank"
                rel="noopener noreferrer"
                className="border-l border-line px-2.5 py-2 text-ink-soft transition hover:bg-sand hover:text-ink"
                title="Abrir página de agendamento online"
                aria-label="Abrir página de agendamento online"
              >
                <ExternalLink size={14} />
              </a>
            </div>
          ) : null}
          {canBlockSlots && professionals.length > 0 ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => setBlockDraft({ professionalId: professionals[0].id, time: defaultBlockStart })}
            >
              <Lock size={15} />
              Bloquear horário
            </Button>
          ) : null}
          {canManageColors ? (
            <Button type="button" variant="outline" onClick={() => setColorsModalOpen(true)}>
              <Palette size={15} />
              Cores
            </Button>
          ) : null}
          <AgendaFilterMenu
            professionals={professionals}
            categories={filterCategories}
            value={filterState}
            onChange={handleFilterChange}
            colorsConfig={colorsConfig}
            canViewAll={canViewAll}
            canManageTeam={canManageTeam}
            canManageServices={canManageServices}
          />
          <Link href={`/agenda?date=${shiftCalendarDate(date, -1)}`} className="rounded-full border border-line p-2">
            <ChevronLeft size={18} />
          </Link>
          <Link href="/agenda" className="rounded-full border border-line px-4 py-2 text-sm">
            Hoje
          </Link>
          <Link href={`/agenda?date=${shiftCalendarDate(date, 1)}`} className="rounded-full border border-line p-2">
            <ChevronRight size={18} />
          </Link>
        </div>
      </div>

      {queueNotice ? (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-900"
        >
          {queueNotice}
        </div>
      ) : null}

      {pendingOnlineRequests.length > 0 ? (
        <section className="rounded-2xl border border-line bg-paper">
          <button
            type="button"
            onClick={() => setShowPendingQueue((open) => !open)}
            className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
          >
            <div className="min-w-0">
              <p className="text-sm font-semibold text-ink">
                Solicitações online aguardando análise ({pendingOnlineRequests.length})
              </p>
              <p className="text-xs text-ink-soft">
                Aprove para confirmar o horário e disparar automaticamente a mensagem de confirmação no WhatsApp.
              </p>
            </div>
            <span className="shrink-0 text-ink-soft">
              {showPendingQueue ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
            </span>
          </button>

          {showPendingQueue ? (
            <div className="divide-y divide-line border-t border-line">
              {pendingOnlineRequests.map((req) => {
                const isBusy = queueBusyId === req.id;
                return (
                  <div
                    key={req.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm"
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="font-semibold text-ink">{req.clientName}</span>
                        <span className="text-xs text-ink-soft tabular-nums">#{req.protocolCode}</span>
                        <span aria-hidden="true" className="text-ink-soft">·</span>
                        <span
                          className={
                            req.whatsappInitiated
                              ? "inline-flex items-center gap-1 text-xs font-medium text-emerald-700"
                              : "text-xs text-amber-700"
                          }
                        >
                          {req.whatsappInitiated ? <MessageCircle size={12} /> : null}
                          {req.whatsappInitiated
                            ? "WhatsApp iniciado pela cliente"
                            : "Aguardando 1ª msg da cliente"}
                        </span>
                      </div>
                      <p className="text-xs text-ink-soft tabular-nums">
                        <span className="capitalize font-medium text-ink">{formatDayLabel(req.date)}</span> ·{" "}
                        {formatTime(new Date(req.startAt))}–{formatTime(new Date(req.endAt))} ·{" "}
                        {req.serviceNames.join(" + ") || "Serviço"} · {req.professionalName}
                      </p>
                      {req.notes ? (
                        <p className="truncate text-xs text-ink-soft">Obs.: {req.notes}</p>
                      ) : null}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {req.date !== date ? (
                        <Link
                          href={`/agenda?date=${req.date}`}
                          className="rounded-xl border border-line bg-white px-3 py-1.5 text-xs font-medium text-ink transition hover:bg-sand whitespace-nowrap"
                        >
                          Ver dia
                        </Link>
                      ) : null}
                      {canEdit ? (
                        <>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleReviewOnlineRequest(req, "CONFIRMED")}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60 whitespace-nowrap"
                          >
                            <CheckCircle2 size={14} />
                            {isBusy ? "Salvando..." : "Aprovar"}
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleReviewOnlineRequest(req, "CANCELLED")}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-3 py-1.5 text-xs font-medium text-rose-700 transition hover:bg-rose-50 disabled:opacity-60 whitespace-nowrap"
                          >
                            <XCircle size={14} />
                            Recusar
                          </button>
                        </>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : null}
        </section>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        {SYSTEM_AGENDA_COLOR_KEYS.map((key) => {
          const item = colorsConfig.system[key];
          return (
            <span
              key={key}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-xs font-medium text-slate-700"
              title={`${item.name} — ${item.label}`}
            >
              <span
                className="inline-block h-2.5 w-2.5 shrink-0 rounded-xs border border-black/10"
                style={{ backgroundColor: item.color }}
              />
              {item.label}
              {key === "OCCUPATION" && blocks.length > 0 ? ` (${blocks.length})` : ""}
            </span>
          );
        })}
        {colorsConfig.custom.map((item) => (
          <span
            key={item.id}
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-xs font-medium text-slate-700"
            title={`${item.name} — ${item.label}`}
          >
            <span
              className="inline-block h-2.5 w-2.5 shrink-0 rounded-xs border border-black/10"
              style={{ backgroundColor: item.color }}
            />
            {item.label}
          </span>
        ))}
        {appointments.some((a) => a.status === "AI_BOOKED") ? (
          canEdit ? (
            <button
              type="button"
              onClick={() => {
                const firstAi = appointments.find((a) => a.status === "AI_BOOKED");
                if (firstAi) setSelected(firstAi);
              }}
              className="inline-flex items-center gap-1 rounded-full bg-violet-100 px-2.5 py-0.5 text-xs font-medium text-violet-800 transition hover:bg-violet-200"
              title="Abrir próximo agendamento da IA para conferência"
            >
              <Bot size={12} />
              {appointments.filter((a) => a.status === "AI_BOOKED").length} para conferência
            </button>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-violet-100 px-2.5 py-0.5 text-xs font-medium text-violet-800">
              <Bot size={12} />
              {appointments.filter((a) => a.status === "AI_BOOKED").length} para conferência
            </span>
          )
        ) : null}
        {activeFilterCount > 0 ? (
          <button
            type="button"
            onClick={handleResetAllFilters}
            className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700 transition hover:bg-indigo-100"
          >
            {canViewAll && visibleProfessionals.length < professionals.length
              ? `${visibleProfessionals.length}/${professionals.length} profissionais`
              : "Filtros ativos"}
            <span aria-hidden="true">·</span>
            <span className="underline underline-offset-2">Limpar</span>
          </button>
        ) : null}
      </div>

      {!salonOpenToday ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900"
        >
          <div className="flex items-center gap-2">
            <Lock size={16} className="shrink-0 text-rose-600" />
            <span>
              <strong>Salão fechado neste dia</strong> (expediente: {formatWorkDaysSummary(salonWorkDays)} · {openTime} às{" "}
              {closeTime}). Novos agendamentos estão bloqueados fora do expediente.
            </span>
          </div>
          <Link
            href="/configuracoes"
            className="text-xs font-semibold text-rose-800 underline underline-offset-2 hover:text-rose-950"
          >
            Ajustar expediente
          </Link>
        </div>
      ) : null}

      {!canViewAll && professionals.length === 0 ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-center">
          <p className="text-sm font-semibold text-amber-950">Seu usuário ainda não está vinculado a uma profissional</p>
          <p className="mt-1 text-xs text-amber-900">
            Peça ao administrador para vincular seu usuário à sua profissional em <strong>Usuários</strong> para visualizar apenas a sua agenda aqui.
          </p>
        </div>
      ) : null}

      {canViewAll && professionals.length > 0 && visibleProfessionals.length === 0 ? (
        <div className="rounded-2xl border border-line bg-paper p-8 text-center">
          <p className="text-sm font-semibold text-ink">Nenhum profissional selecionado no filtro</p>
          <p className="mt-1 text-xs text-ink-soft">
            Marque um ou mais profissionais em <strong>Filtrar</strong> ou restaure a visualização completa.
          </p>
          <div className="mt-4">
            <Button type="button" variant="outline" onClick={handleResetAllFilters}>
              Mostrar todos os profissionais
            </Button>
          </div>
        </div>
      ) : (
      <div className="relative">
      <div className="agenda-scroll max-h-[calc(100vh-13rem)] overflow-auto rounded-2xl border border-line bg-paper">
        <div aria-hidden className="w-full" style={{ height: HEADER_H + gridHeight }} />
        <div
          className="agenda-day-row"
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: HEADER_H + gridHeight,
            minWidth: `calc(4rem + ${Math.max(visibleProfessionals.length, 1)} * 14rem)`,
          }}
        >
          <div className="agenda-day-gutter sticky left-0 z-30 bg-sand">
            <div className="sticky top-0 z-30 border-b border-line bg-sand" style={{ height: HEADER_H }} />
            {slots.map((slot) => {
              const labelKind = shouldShowAgendaSlotLabel(slot, effectiveSlotMinutes);
              return (
                <div
                  key={slot}
                  className={`flex items-start px-1.5 pt-0.5 text-[10px] tabular-nums leading-none ${
                    labelKind === "major"
                      ? "border-b border-line font-semibold text-ink/80"
                      : "border-b border-line/60 text-ink-soft/75"
                  }`}
                  style={{ height: slotHeight }}
                >
                  {labelKind !== "none" ? slot : ""}
                </div>
              );
            })}
          </div>
          {visibleProfessionals.map((pro) => {
            const placed = placeAppointments(
              projectedVisibleAppointments.filter((entry) => entry.professionalId === pro.id),
              openMin,
              closeMin,
              effectiveSlotMinutes,
              slotHeight,
            );
            const placedBlocks = placeBlocks(
              visibleBlocks.filter((b) => b.professionalId === pro.id),
              openMin,
              closeMin,
              effectiveSlotMinutes,
              slotHeight,
            );
            const slotInteractive = canCreate || canBlockSlots;
            const horizontalInsetPx = canCreate ? 18 : 8;
            const workWindow = effectiveWorkingWindow({
              date,
              salon: salonSchedule,
              professional: {
                name: pro.name,
                workStart: pro.workStart,
                workEnd: pro.workEnd,
                workDays: pro.workDays,
              },
            });
            const proOffDay = !workWindow.open;
            return (
              <div key={pro.id} className="agenda-day-col border-l border-line">
                <div
                  className={`sticky top-0 z-20 flex items-center justify-between gap-2 border-b border-line px-3 ${
                    proOffDay ? "bg-slate-100/95" : "bg-paper"
                  }`}
                  style={{ height: HEADER_H }}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar name={pro.name} color={pro.color} />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold">{pro.name.split(" ")[0]}</div>
                      {proOffDay ? (
                        <div
                          className="inline-flex items-center gap-1 truncate text-[11px] font-medium text-rose-700"
                          title={workWindow.closedReason ?? undefined}
                        >
                          <Lock size={10} className="shrink-0" />
                          {!salonOpenToday ? "Salão fechado" : `Folga · ${formatWorkDaysSummary(pro.workDays)}`}
                        </div>
                      ) : (
                        <div className="truncate text-xs text-ink-soft">
                          {pro.specialty || `${workWindow.openLabel}–${workWindow.closeLabel}`}
                        </div>
                      )}
                    </div>
                  </div>
                  {canBlockSlots && !proOffDay ? (
                    <button
                      type="button"
                      onClick={() => setBlockDraft({ professionalId: pro.id, time: defaultBlockStart })}
                      className="shrink-0 rounded-lg p-1.5 text-ink-soft transition hover:bg-sand hover:text-ink"
                      title={`Bloquear horário de ${pro.name}`}
                      aria-label={`Bloquear horário de ${pro.name}`}
                    >
                      <Lock size={14} />
                    </button>
                  ) : null}
                </div>
                <div className="relative overflow-hidden" style={{ height: gridHeight }}>
                  {slots.map((slot) => {
                    const isHourMark = slot.endsWith(":00");
                    const borderClass = isHourMark
                      ? "border-b border-line/90"
                      : "border-b border-dashed border-line/65";
                    const slotMin = parseHHmm(slot);
                    const isOutsideSchedule =
                      proOffDay || slotMin < workWindow.startMin || slotMin >= workWindow.endMin;

                    if (isOutsideSchedule) {
                      const lockTip =
                        workWindow.closedReason ||
                        `Fora do expediente de ${pro.name} (${workWindow.openLabel} às ${workWindow.closeLabel})`;
                      return (
                        <div
                          key={slot}
                          className={`block w-full cursor-not-allowed bg-slate-100/85 ${borderClass}`}
                          style={{ height: slotHeight }}
                          title={lockTip}
                          aria-label={lockTip}
                        />
                      );
                    }

                    return slotInteractive ? (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => {
                          if (canCreate) setDraft({ professionalId: pro.id, time: slot });
                          else if (canBlockSlots) setBlockDraft({ professionalId: pro.id, time: slot });
                        }}
                        className={`block w-full ${borderClass} hover:bg-gold-soft/40`}
                        style={{ height: slotHeight }}
                        title={
                          canCreate
                            ? `Agendar às ${slot} com ${pro.name} (também permite encaixe)`
                            : `Bloquear horário ${slot} de ${pro.name}`
                        }
                        aria-label={
                          canCreate ? `Novo horário ${slot} com ${pro.name}` : `Bloquear horário ${slot} de ${pro.name}`
                        }
                      />
                    ) : (
                      <div
                        key={slot}
                        className={`block w-full cursor-default ${borderClass}`}
                        style={{ height: slotHeight }}
                        aria-hidden
                      />
                    );
                  })}
                  {placedBlocks.map((item) => (
                    <button
                      key={item.block.id}
                      type="button"
                      disabled={!canBlockSlots}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (!canBlockSlots) return;
                        setSelectedBlock(item.block);
                      }}
                      className={`absolute left-1 right-1 z-5 overflow-hidden rounded-lg border border-black/10 px-2 py-1 text-left shadow-xs transition ${
                        blockTheme.textDark ? "text-slate-800" : "text-white"
                      } ${canBlockSlots ? "hover:brightness-95" : "cursor-default"}`}
                      style={{
                        top: item.top,
                        height: item.height,
                        backgroundColor: blockTheme.color,
                      }}
                    >
                      <div className="flex items-center gap-1">
                        <Lock size={11} className="shrink-0 opacity-75" />
                        <span className="truncate text-xs font-semibold leading-tight">
                          {item.block.reason || blockTheme.label}
                        </span>
                      </div>
                      <div className="text-[10px] opacity-80 tabular-nums">
                        {formatTime(item.start)}–{formatTime(item.end)}
                      </div>
                    </button>
                  ))}
                  {placed.map((item) => {
                    const displayItems = item.entry.items.length > 0 ? item.entry.items : item.appt.items;
                    const service = displayItems[0]?.service;
                    const serviceText =
                      displayItems.length > 1
                        ? displayItems.map((i) => i.service.name).join(" + ")
                        : service?.name;
                    const width = `calc((100% - ${horizontalInsetPx}px) / ${item.lanes})`;
                    const left = `calc(4px + ${item.lane} * (100% - ${horizontalInsetPx}px) / ${item.lanes})`;
                    const theme = resolveAppointmentColor(colorsConfig, item.appt.status, item.appt.colorId);
                    const isOverlapping = item.lanes > 1;
                    const isCompact = item.height < 42;
                    return (
                      <button
                        key={item.entry.key}
                        type="button"
                        disabled={!canEdit}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!canEdit) return;
                          setSelected(item.appt);
                        }}
                        title={`${formatTime(item.start)} - ${formatTime(item.end)} · ${item.appt.client.name}${serviceText ? ` · ${serviceText}` : ""}`}
                        className={`absolute flex flex-col justify-start overflow-hidden rounded-lg px-2 py-1 text-left shadow-sm transition-shadow hover:z-30 hover:shadow-md ${
                          theme.textDark ? "text-slate-900" : "text-white"
                        } ${isOverlapping ? "ring-[1.5px] ring-white/95" : "ring-1 ring-black/5"} ${
                          canEdit ? "" : "cursor-default"
                        }`}
                        style={{
                          top: item.top,
                          height: item.height,
                          left,
                          width,
                          zIndex: 10 + item.lane,
                          background: theme.color,
                        }}
                      >
                        {isCompact ? (
                          <div className="flex items-center justify-between gap-1 leading-tight">
                            <span className="truncate text-[11px] font-semibold">
                              {item.appt.client.name}
                            </span>
                            <span className="shrink-0 text-[10px] tabular-nums opacity-90">
                              {formatTime(item.start)}
                            </span>
                          </div>
                        ) : (
                          <>
                            <div className="flex items-center justify-between gap-1 leading-tight">
                              <span className="truncate text-[10px] font-medium tabular-nums opacity-95">
                                {formatTime(item.start)} - {formatTime(item.end)}
                              </span>
                              {item.appt.status === "AI_BOOKED" ? (
                                <span
                                  className={`inline-flex shrink-0 items-center gap-0.5 rounded px-1 py-0.5 text-[9px] font-semibold uppercase tracking-wide ${
                                    theme.textDark ? "bg-black/10" : "bg-white/20"
                                  }`}
                                  title="Agendado pela IA — aguardando conferência"
                                >
                                  <Bot size={10} /> IA
                                </span>
                              ) : theme.isCustom ? (
                                <span
                                  className={`inline-flex max-w-[76px] shrink-0 truncate rounded px-1 py-0.5 text-[9px] font-semibold ${
                                    theme.textDark ? "bg-black/10" : "bg-white/20"
                                  }`}
                                  title={theme.label}
                                >
                                  {theme.label}
                                </span>
                              ) : null}
                            </div>
                            <div className="truncate text-xs font-semibold leading-tight">
                              {item.appt.client.name}
                            </div>
                            {serviceText && item.height >= 52 ? (
                              <div className="truncate text-[11px] leading-tight opacity-90">
                                {serviceText}
                              </div>
                            ) : null}
                          </>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <AgendaCalendarPicker
        selectedDate={date}
        salonWorkDays={salonWorkDays}
        open={calendarOpen}
        onOpenChange={setCalendarOpen}
        onSelectDate={(nextDate) => router.push(`/agenda?date=${nextDate}`)}
      />
      </div>
      )}

      {draft && canCreate ? (
        <AppointmentEditor
          mode="create"
          date={date}
          openTime={openTime}
          closeTime={closeTime}
          salonWorkDays={salonWorkDays}
          defaultProfessionalId={draft.professionalId}
          defaultTime={draft.time}
          appointment={null}
          dayAppointments={appointments}
          clients={clients}
          professionals={professionals}
          services={services}
          slots={slots}
          agendaColors={colorsConfig}
          onOpenColorsManager={canManageColors ? () => setColorsModalOpen(true) : undefined}
          canRemove={canRemove}
          canCreateComanda={canCreateComanda}
          canViewComanda={canViewComanda}
          hidePhones={hidePhones}
          onClose={() => setDraft(null)}
        />
      ) : null}

      {selected && canEdit ? (
        <AppointmentEditor
          mode="edit"
          date={date}
          openTime={openTime}
          closeTime={closeTime}
          salonWorkDays={salonWorkDays}
          defaultProfessionalId={selected.professionalId}
          defaultTime={formatTime(new Date(selected.startAt))}
          appointment={selected}
          dayAppointments={appointments}
          clients={clients}
          professionals={professionals}
          services={services}
          slots={slots}
          agendaColors={colorsConfig}
          onOpenColorsManager={canManageColors ? () => setColorsModalOpen(true) : undefined}
          canRemove={canRemove}
          canCreateComanda={canCreateComanda}
          canViewComanda={canViewComanda}
          hidePhones={hidePhones}
          onClose={() => setSelected(null)}
        />
      ) : null}

      {blockDraft && canBlockSlots ? (
        <ScheduleBlockEditor
          mode="create"
          date={date}
          openTime={openTime}
          closeTime={closeTime}
          defaultProfessionalId={blockDraft.professionalId}
          defaultStartTime={blockDraft.time}
          block={null}
          professionals={professionals}
          lockProfessional={!canViewAll}
          onClose={() => setBlockDraft(null)}
        />
      ) : null}

      {selectedBlock && canBlockSlots ? (
        <ScheduleBlockEditor
          mode="edit"
          date={date}
          openTime={openTime}
          closeTime={closeTime}
          defaultProfessionalId={selectedBlock.professionalId}
          defaultStartTime={formatTime(new Date(selectedBlock.startAt))}
          block={selectedBlock}
          professionals={professionals}
          lockProfessional={!canViewAll}
          onClose={() => setSelectedBlock(null)}
        />
      ) : null}

      <AgendaColorsModal
        open={colorsModalOpen}
        config={colorsConfig}
        canEdit={canManageColors}
        onSaved={setColorsConfig}
        onClose={() => setColorsModalOpen(false)}
      />
    </div>
  );
}
