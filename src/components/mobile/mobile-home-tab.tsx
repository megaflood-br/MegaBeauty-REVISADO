"use client";

import { useMemo } from "react";
import {
  AlertTriangle,
  Bot,
  Boxes,
  CalendarDays,
  CalendarPlus,
  ChevronRight,
  ClipboardList,
  Clock,
  ListChecks,
  MessageCircle,
  Percent,
  Plus,
  Receipt,
  Scissors,
  Sparkles,
  Target,
  UserPlus,
  Users,
  Wallet,
  Wifi,
} from "lucide-react";
import type { MobileAppointmentItem, MobileBootstrapPayload } from "@/lib/mobile-api-server";
import { greetingForHour, type MobileNativeModuleId, type MobileTabId } from "@/lib/mobile-app";
import { formatTime } from "@/lib/dates";
import { formatBRL } from "@/lib/money";
import { STATUS_LABEL, type AppointmentStatus } from "@/lib/constants";
import { PWAInstallCard } from "@/components/mobile/pwa-install-banner";

function statusTone(status: string): string {
  switch (status) {
    case "CONFIRMED":
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    case "IN_PROGRESS":
      return "bg-gold-soft/75 text-wine-deep border-wine/30";
    case "COMPLETED":
      return "bg-slate-100 text-slate-600 border-slate-200";
    case "CANCELLED":
    case "NO_SHOW":
      return "bg-rose-50 text-rose-700 border-rose-200";
    default:
      return "bg-amber-50 text-amber-800 border-amber-200";
  }
}

export function MobileHomeTab({
  data,
  onNavigateTab,
  onOpenModule,
  onOpenNewAppointment,
  onOpenNewComanda,
  onOpenNewClient,
  onSelectAppointment,
  onSelectComanda,
}: {
  data: MobileBootstrapPayload;
  onNavigateTab: (tab: MobileTabId) => void;
  onOpenModule: (mod: MobileNativeModuleId) => void;
  onOpenNewAppointment: () => void;
  onOpenNewComanda: () => void;
  onOpenNewClient: () => void;
  onSelectAppointment: (appt: MobileAppointmentItem) => void;
  onSelectComanda: (comandaId: string) => void;
}) {
  const firstName = data.user.name.trim().split(/\s+/)[0] || "Olá";
  const greeting = useMemo(() => greetingForHour(new Date().getHours()), []);

  const dw = data.dashboardWidgets ?? {
    revenue: false,
    openComandas: false,
    attendances: false,
    unreadChats: false,
    stockAlerts: false,
  };

  const upcomingToday = useMemo(() => {
    if (!dw.attendances) return [];
    const active = data.appointments.filter(
      (item) => item.status !== "CANCELLED" && item.status !== "NO_SHOW",
    );
    const pendingOrLive = active.filter((item) => item.status !== "COMPLETED");
    return (pendingOrLive.length > 0 ? pendingOrLive : active).slice(0, 5);
  }, [data.appointments, dw.attendances]);

  const openComandas = useMemo(
    () => (dw.openComandas ? data.comandas.filter((c) => c.status === "OPEN").slice(0, 4) : []),
    [data.comandas, dw.openComandas],
  );

  const showWhatsAppPill = dw.unreadChats || data.permissions.whatsapp;
  const showReceptionistPill = data.receptionist.enabled && data.permissions.receptionist;
  const showHeroStats = dw.revenue || dw.attendances;

  const showFourthCardAsStock =
    dw.stockAlerts && (data.stats.lowStockCount > 0 || !dw.revenue);
  const showFourthCardAsIncome = !showFourthCardAsStock && dw.revenue && data.permissions.finance;
  const showFourthCard = showFourthCardAsStock || showFourthCardAsIncome;

  const visibleKpiCount =
    (dw.attendances ? 1 : 0) +
    (dw.openComandas ? 1 : 0) +
    (dw.unreadChats ? 1 : 0) +
    (showFourthCard ? 1 : 0);

  const hasQuickActions =
    data.permissions.agendaCreate ||
    data.permissions.comandasCreate ||
    data.permissions.clientsCreate ||
    data.permissions.whatsapp ||
    data.permissions.marketing;

  const anyWidgetVisible =
    dw.revenue || dw.openComandas || dw.attendances || dw.unreadChats || dw.stockAlerts;

  const showAppointmentValues =
    dw.revenue || data.permissions.comandas || data.permissions.finance;

  const allowedShortcuts = useMemo(() => {
    const items: {
      key: string;
      label: string;
      description: string;
      icon: typeof CalendarDays;
      onClick: () => void;
    }[] = [];

    if (data.permissions.agenda) {
      items.push({
        key: "agenda",
        label: "Agenda",
        description: "Ver seus horários",
        icon: CalendarDays,
        onClick: () => onNavigateTab("agenda"),
      });
    }
    if (data.permissions.comandas) {
      items.push({
        key: "comandas",
        label: "Comandas",
        description: "Abrir e acompanhar",
        icon: Receipt,
        onClick: () => onNavigateTab("comandas"),
      });
    }
    if (data.permissions.whatsapp) {
      items.push({
        key: "chat",
        label: "Atendimento",
        description: "Conversas no WhatsApp",
        icon: MessageCircle,
        onClick: () => onNavigateTab("chat"),
      });
    }
    if (data.permissions.commissions) {
      items.push({
        key: "comissoes",
        label: "Comissões",
        description: "Consultar valores",
        icon: Percent,
        onClick: () => onOpenModule("comissoes"),
      });
    }
    if (data.permissions.goals) {
      items.push({
        key: "metas",
        label: "Metas",
        description: "Acompanhar progresso",
        icon: Target,
        onClick: () => onOpenModule("metas"),
      });
    }
    if (data.permissions.anamnesis) {
      items.push({
        key: "anamneses",
        label: "Anamneses",
        description: "Fichas de clientes",
        icon: ClipboardList,
        onClick: () => onOpenModule("anamneses"),
      });
    }
    if (data.permissions.checklists) {
      items.push({
        key: "checklists",
        label: "Checklists",
        description: "Rotinas e tarefas",
        icon: ListChecks,
        onClick: () => onOpenModule("checklists"),
      });
    }
    if (data.permissions.clients) {
      items.push({
        key: "clientes",
        label: "Clientes",
        description: "Consultar cadastros",
        icon: Users,
        onClick: () => onNavigateTab("mais"),
      });
    }
    if (data.permissions.services) {
      items.push({
        key: "servicos",
        label: "Serviços",
        description: "Tabela de procedimentos",
        icon: Scissors,
        onClick: () => onOpenModule("servicos"),
      });
    }
    if (data.permissions.inventory) {
      items.push({
        key: "estoque",
        label: "Estoque",
        description: "Produtos e insumos",
        icon: Boxes,
        onClick: () => onOpenModule("estoque"),
      });
    }
    if (data.permissions.finance) {
      items.push({
        key: "financeiro",
        label: "Financeiro",
        description: "Lançamentos e caixa",
        icon: Wallet,
        onClick: () => onOpenModule("financeiro"),
      });
    }

    return items.slice(0, 6);
  }, [data.permissions, onNavigateTab, onOpenModule]);

  return (
    <div className="space-y-5 pb-4">
      {/* Greeting & live status strip */}
      <section className="rounded-[24px] bg-[var(--brand-secondary,#0f172a)] p-5 text-white shadow-sm">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-300">{data.tenant.name}</p>
            <h1 className="mt-1 truncate text-xl font-bold tracking-tight">
              {greeting}, {firstName}
            </h1>
          </div>
          {showWhatsAppPill || showReceptionistPill ? (
            <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
              {showWhatsAppPill ? (
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                    data.whatsappConnected
                      ? "bg-emerald-500/20 text-emerald-200"
                      : "bg-white/10 text-slate-300"
                  }`}
                >
                  <Wifi size={12} />
                  {data.whatsappConnected ? "WhatsApp" : "Offline"}
                </span>
              ) : null}
              {showReceptionistPill ? (
                <button
                  type="button"
                  onClick={() => onOpenModule("recepcionista")}
                  className="inline-flex items-center gap-1 rounded-full bg-wine/85 px-2.5 py-1 text-[11px] font-semibold text-white transition active:scale-95"
                >
                  <Bot size={12} />
                  {data.receptionist.name}
                </button>
              ) : null}
            </div>
          ) : null}
        </div>

        {/* Hero revenue + remaining appointments */}
        {showHeroStats ? (
          <div
            className={`mt-4 grid gap-3 rounded-2xl bg-white/10 p-3.5 ${
              dw.revenue && dw.attendances ? "grid-cols-2" : "grid-cols-1"
            }`}
          >
            {dw.revenue ? (
              <div>
                <p className="text-[11px] font-medium text-slate-300">Faturamento hoje</p>
                <p className="mt-0.5 text-xl font-bold tabular-nums text-white">
                  {formatBRL(data.stats.revenueTodayCents)}
                </p>
              </div>
            ) : null}
            {dw.attendances ? (
              <div className={dw.revenue ? "border-l border-white/15 pl-3" : ""}>
                <p className="text-[11px] font-medium text-slate-300">Atendimentos hoje</p>
                <p className="mt-0.5 text-xl font-bold tabular-nums text-white">
                  {data.stats.appointmentsCompleted}
                  <span className="text-sm font-normal text-slate-300">
                    /{data.stats.appointmentsToday}
                  </span>
                </p>
              </div>
            ) : null}
          </div>
        ) : null}
      </section>

      {/* Installable PWA prompt */}
      <PWAInstallCard />

      {/* Tactile KPI Cards */}
      {visibleKpiCount > 0 ? (
        <section
          className={`grid gap-3 ${
            visibleKpiCount === 1
              ? "grid-cols-1"
              : visibleKpiCount === 2
                ? "grid-cols-2"
                : visibleKpiCount === 3
                  ? "grid-cols-2 lg:grid-cols-3"
                  : "grid-cols-2 lg:grid-cols-4"
          }`}
        >
          {dw.attendances ? (
            <button
              type="button"
              disabled={!data.permissions.agenda}
              onClick={() => data.permissions.agenda && onNavigateTab("agenda")}
              className="flex min-h-[104px] flex-col justify-between rounded-2xl border border-line bg-paper p-4 text-left shadow-xs transition active:scale-[0.98] disabled:cursor-default"
            >
              <div className="flex items-center justify-between">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gold-soft/75 text-wine-deep">
                  <CalendarDays size={18} />
                </span>
                {data.permissions.agenda ? <ChevronRight size={16} className="text-ink-soft" /> : null}
              </div>
              <div className="mt-2">
                <div className="text-xl font-bold tabular-nums text-ink">
                  {data.stats.appointmentsRemaining}
                </div>
                <div className="text-xs font-medium text-ink-soft">Restantes hoje</div>
              </div>
            </button>
          ) : null}

          {dw.openComandas ? (
            <button
              type="button"
              disabled={!data.permissions.comandas}
              onClick={() => data.permissions.comandas && onNavigateTab("comandas")}
              className="flex min-h-[104px] flex-col justify-between rounded-2xl border border-line bg-paper p-4 text-left shadow-xs transition active:scale-[0.98] disabled:cursor-default"
            >
              <div className="flex items-center justify-between">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                  <Receipt size={18} />
                </span>
                <span className="text-xs font-bold tabular-nums text-emerald-700">
                  {data.stats.openComandasCount}
                </span>
              </div>
              <div className="mt-2">
                <div className="truncate text-lg font-bold tabular-nums text-ink">
                  {formatBRL(data.stats.openComandasTotalCents)}
                </div>
                <div className="text-xs font-medium text-ink-soft">Em comandas abertas</div>
              </div>
            </button>
          ) : null}

          {dw.unreadChats ? (
            <button
              type="button"
              disabled={!data.permissions.whatsapp}
              onClick={() => data.permissions.whatsapp && onNavigateTab("chat")}
              className="flex min-h-[104px] flex-col justify-between rounded-2xl border border-line bg-paper p-4 text-left shadow-xs transition active:scale-[0.98] disabled:cursor-default"
            >
              <div className="flex items-center justify-between">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gold-soft/75 text-wine-deep">
                  <MessageCircle size={18} />
                </span>
                {data.stats.unreadChatsCount > 0 ? (
                  <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-wine px-1.5 text-[11px] font-bold text-white tabular-nums">
                    {data.stats.unreadChatsCount}
                  </span>
                ) : data.permissions.whatsapp ? (
                  <ChevronRight size={16} className="text-ink-soft" />
                ) : null}
              </div>
              <div className="mt-2">
                <div className="text-xl font-bold tabular-nums text-ink">
                  {data.stats.unreadChatsCount}
                </div>
                <div className="text-xs font-medium text-ink-soft">Chats não lidos</div>
              </div>
            </button>
          ) : null}

          {showFourthCard ? (
            <button
              type="button"
              disabled={
                showFourthCardAsStock ? !data.permissions.inventory : !data.permissions.finance
              }
              onClick={() => {
                if (showFourthCardAsStock && data.permissions.inventory) {
                  onOpenModule("estoque");
                } else if (showFourthCardAsIncome && data.permissions.finance) {
                  onOpenModule("financeiro");
                }
              }}
              className="flex min-h-[104px] flex-col justify-between rounded-2xl border border-line bg-paper p-4 text-left shadow-xs transition active:scale-[0.98] disabled:cursor-default"
            >
              <div className="flex items-center justify-between">
                <span
                  className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                    showFourthCardAsStock && data.stats.lowStockCount > 0
                      ? "bg-amber-50 text-amber-700"
                      : "bg-sand text-ink-soft"
                  }`}
                >
                  {showFourthCardAsStock ? <AlertTriangle size={18} /> : <Wallet size={18} />}
                </span>
                {(showFourthCardAsStock && data.permissions.inventory) ||
                (showFourthCardAsIncome && data.permissions.finance) ? (
                  <ChevronRight size={16} className="text-ink-soft" />
                ) : null}
              </div>
              <div className="mt-2">
                <div className="truncate text-lg font-bold tabular-nums text-ink">
                  {showFourthCardAsStock
                    ? data.stats.lowStockCount > 0
                      ? `${data.stats.lowStockCount} alerta${data.stats.lowStockCount > 1 ? "s" : ""}`
                      : "Em dia"
                    : formatBRL(data.more.financeTodayInCents)}
                </div>
                <div className="text-xs font-medium text-ink-soft">
                  {showFourthCardAsStock
                    ? data.stats.lowStockCount > 0
                      ? "Estoque baixo"
                      : "Alertas de estoque"
                    : "Entradas hoje"}
                </div>
              </div>
            </button>
          ) : null}
        </section>
      ) : null}

      {/* Horizontal Quick Actions Carousel */}
      {hasQuickActions ? (
        <section>
          <div className="mb-2.5 flex items-center justify-between">
            <h2 className="text-sm font-bold text-ink">Ações rápidas</h2>
          </div>
          <div className="-mx-4 flex gap-2.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
            {data.permissions.agendaCreate ? (
              <button
                type="button"
                onClick={onOpenNewAppointment}
                className="flex min-h-[52px] shrink-0 items-center gap-2.5 rounded-2xl bg-wine px-4 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-wine-deep active:scale-[0.97]"
              >
                <CalendarPlus size={18} />
                Novo horário
              </button>
            ) : null}

            {data.permissions.comandasCreate ? (
              <button
                type="button"
                onClick={onOpenNewComanda}
                className="flex min-h-[52px] shrink-0 items-center gap-2.5 rounded-2xl border border-line bg-paper px-4 py-3 text-sm font-semibold text-ink shadow-xs transition active:scale-[0.97]"
              >
                <Plus size={18} className="text-wine" />
                Abrir comanda
              </button>
            ) : null}

            {data.permissions.clientsCreate ? (
              <button
                type="button"
                onClick={onOpenNewClient}
                className="flex min-h-[52px] shrink-0 items-center gap-2.5 rounded-2xl border border-line bg-paper px-4 py-3 text-sm font-semibold text-ink shadow-xs transition active:scale-[0.97]"
              >
                <UserPlus size={18} className="text-wine" />
                Nova cliente
              </button>
            ) : null}

            {data.permissions.whatsapp ? (
              <button
                type="button"
                onClick={() => onNavigateTab("chat")}
                className="flex min-h-[52px] shrink-0 items-center gap-2.5 rounded-2xl border border-line bg-paper px-4 py-3 text-sm font-semibold text-ink shadow-xs transition active:scale-[0.97]"
              >
                <MessageCircle size={18} className="text-wine" />
                Responder WhatsApp
              </button>
            ) : null}

            {data.permissions.marketing ? (
              <button
                type="button"
                onClick={() => onOpenModule("marketing")}
                className="flex min-h-[52px] shrink-0 items-center gap-2.5 rounded-2xl border border-line bg-paper px-4 py-3 text-sm font-semibold text-ink shadow-xs transition active:scale-[0.97]"
              >
                <Sparkles size={18} className="text-wine" />
                Marketing ({data.more.scheduledPostsCount})
              </button>
            ) : null}
          </div>
        </section>
      ) : null}

      {/* Main 2-column content on desktop, stacked touch feed on mobile */}
      {dw.attendances || dw.openComandas ? (
        <div
          className={`grid grid-cols-1 gap-5 ${
            dw.attendances && dw.openComandas ? "lg:grid-cols-2" : ""
          }`}
        >
          {/* Upcoming Today */}
          {dw.attendances ? (
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-ink">Próximos atendimentos</h2>
                {data.permissions.agenda ? (
                  <button
                    type="button"
                    onClick={() => onNavigateTab("agenda")}
                    className="min-h-[36px] px-2 text-xs font-semibold text-wine hover:text-wine-deep"
                  >
                    Ver agenda
                  </button>
                ) : null}
              </div>

              {upcomingToday.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-line bg-paper p-6 text-center">
                  <p className="text-sm font-semibold text-ink">Nenhum atendimento para este dia</p>
                  {data.permissions.agendaCreate ? (
                    <p className="mt-1 text-xs text-ink-soft">
                      Toque em &ldquo;Novo horário&rdquo; para encaixar uma cliente agora.
                    </p>
                  ) : null}
                </div>
              ) : (
                <div className="space-y-2.5">
                  {upcomingToday.map((appt) => (
                    <button
                      key={appt.id}
                      type="button"
                      disabled={!data.permissions.agenda}
                      onClick={() => data.permissions.agenda && onSelectAppointment(appt)}
                      className="flex min-h-[76px] w-full items-center gap-3.5 rounded-2xl border border-line bg-paper p-3.5 text-left shadow-xs transition active:scale-[0.99] disabled:cursor-default"
                    >
                      <div
                        className="flex w-14 shrink-0 flex-col items-center justify-center rounded-xl py-2 text-center"
                        style={{ backgroundColor: `${appt.professionalColor || "#b45309"}18` }}
                      >
                        <span className="text-sm font-bold tabular-nums text-ink">
                          {formatTime(new Date(appt.startAt))}
                        </span>
                        <span className="text-[10px] font-medium tabular-nums text-ink-soft">
                          {formatTime(new Date(appt.endAt))}
                        </span>
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm font-bold text-ink">
                            {appt.clientName}
                          </span>
                          <span
                            className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${statusTone(appt.status)}`}
                          >
                            {STATUS_LABEL[appt.status as AppointmentStatus] ?? appt.status}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-xs text-ink-soft">
                          {appt.services.map((s) => s.name).join(" · ") || "Atendimento"}
                        </p>
                        <div className="mt-1.5 flex items-center justify-between text-[11px] text-ink-soft">
                          <span className="inline-flex items-center gap-1.5 truncate">
                            <span
                              className="h-2 w-2 shrink-0 rounded-full"
                              style={{ backgroundColor: appt.professionalColor || "#b45309" }}
                            />
                            {appt.professionalName}
                          </span>
                          {showAppointmentValues ? (
                            <span className="font-semibold tabular-nums text-ink">
                              {formatBRL(appt.totalCents)}
                            </span>
                          ) : null}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </section>
          ) : null}

          {/* Open Comandas Queue */}
          {dw.openComandas ? (
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-ink">Comandas em aberto</h2>
                {data.permissions.comandas ? (
                  <button
                    type="button"
                    onClick={() => onNavigateTab("comandas")}
                    className="min-h-[36px] px-2 text-xs font-semibold text-wine hover:text-wine-deep"
                  >
                    Ver todas
                  </button>
                ) : null}
              </div>

              {openComandas.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-line bg-paper p-6 text-center">
                  <p className="text-sm font-semibold text-ink">Caixa em dia</p>
                  <p className="mt-1 text-xs text-ink-soft">
                    Nenhuma comanda aguardando fechamento no momento.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {openComandas.map((comanda) => (
                    <button
                      key={comanda.id}
                      type="button"
                      disabled={!data.permissions.comandas}
                      onClick={() => data.permissions.comandas && onSelectComanda(comanda.id)}
                      className="flex min-h-[72px] w-full items-center justify-between gap-3 rounded-2xl border border-line bg-paper p-4 text-left shadow-xs transition active:scale-[0.99] disabled:cursor-default"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="rounded-lg bg-gold-soft/75 px-2 py-0.5 text-[11px] font-bold tabular-nums text-wine-deep">
                            #{comanda.number}
                          </span>
                          <span className="truncate text-sm font-bold text-ink">
                            {comanda.clientName}
                          </span>
                        </div>
                        <p className="mt-1 truncate text-xs text-ink-soft">
                          {comanda.items.length > 0
                            ? comanda.items.map((i) => i.description).join(" · ")
                            : "Sem itens lançados ainda"}
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-col items-end">
                        <span className="text-base font-bold tabular-nums text-ink">
                          {formatBRL(comanda.totalCents)}
                        </span>
                        <span className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-semibold text-wine">
                          <Clock size={11} />
                          Receber
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </section>
          ) : null}
        </div>
      ) : null}

      {/* Clean shortcuts when all dashboard widgets are disabled */}
      {!anyWidgetVisible ? (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-ink">Seus acessos</h2>
          </div>
          {allowedShortcuts.length > 0 ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {allowedShortcuts.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={item.onClick}
                    className="flex min-h-[96px] flex-col justify-between rounded-2xl border border-line bg-paper p-4 text-left shadow-xs transition active:scale-[0.98]"
                  >
                    <div className="flex items-center justify-between">
                      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gold-soft/75 text-wine-deep">
                        <Icon size={18} />
                      </span>
                      <ChevronRight size={16} className="text-ink-soft" />
                    </div>
                    <div className="mt-2">
                      <div className="text-sm font-bold text-ink">{item.label}</div>
                      <div className="text-[11px] text-ink-soft">{item.description}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-line bg-paper p-6 text-center">
              <p className="text-sm font-semibold text-ink">Painel inicial simplificado</p>
              <p className="mt-1 text-xs text-ink-soft">
                Os indicadores desta tela foram ocultados conforme o seu perfil de acesso.
              </p>
            </div>
          )}
        </section>
      ) : null}
    </div>
  );
}
