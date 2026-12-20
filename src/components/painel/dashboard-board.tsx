"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { ArrowUpRight, Filter, Info, MessageCircle, RefreshCw } from "lucide-react";
import { Button, Card, Input } from "@/components/ui";
import { formatBRL } from "@/lib/money";
import { formatMediumDate, zonedDateTime } from "@/lib/dates";
import {
  firstName,
  type DashboardMetrics,
  type Last7DaysRevenueMetrics,
  type ProfessionalOfTheDayMetrics,
  type TodayOverviewMetrics,
} from "@/lib/dashboard";
import type { DashboardWidgetVisibility } from "@/lib/permissions";
import { BarChart, CompareBars, DonutChart, Sparkline } from "@/components/painel/charts";
import { MovementHeat } from "@/components/painel/movement-heat";
import { ProfessionalOfTheDay } from "@/components/painel/professional-of-the-day";
import { RevenueBarChart } from "@/components/painel/revenue-bar-chart";
import { TodayOverview } from "@/components/painel/today-overview";
import { cn } from "@/lib/utils";

export type DashboardQuickLink = {
  href: string;
  label: string;
  description: string;
};

function dateLabel(date: string) {
  return formatMediumDate(zonedDateTime(date, "12:00"));
}

function shortLabel(date: string) {
  const [, month, day] = date.split("-");
  return `${day}/${month}`;
}

function TrendBadge({
  value,
  label,
  tone = "green",
}: {
  value: number;
  label: string;
  tone?: "green" | "purple";
}) {
  const up = value >= 0;
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold tracking-wide uppercase",
        tone === "purple" ? "bg-violet-50 text-violet-700" : up ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700",
      )}
    >
      {tone === "purple" ? null : up ? "↑ " : "↓ "}
      {Math.abs(value)}%{label ? ` ${label}` : ""}
    </span>
  );
}

const DEFAULT_WIDGETS: DashboardWidgetVisibility = {
  revenue: true,
  openComandas: true,
  attendances: true,
  unreadChats: true,
  stockAlerts: true,
};

export function DashboardBoard({
  userName,
  metrics,
  todayOverview,
  last7DaysRevenue,
  professionalOfTheDay,
  widgets = DEFAULT_WIDGETS,
  unreadChatsCount = 0,
  canViewAgenda = true,
  canViewComandas = true,
  canViewFinance = true,
  canViewChat = true,
  canViewAllProfessionals = true,
  canViewAllCommissions = true,
  quickLinks = [],
  alerts,
}: {
  userName: string;
  metrics: DashboardMetrics;
  todayOverview: TodayOverviewMetrics;
  last7DaysRevenue: Last7DaysRevenueMetrics;
  professionalOfTheDay: ProfessionalOfTheDayMetrics;
  widgets?: DashboardWidgetVisibility;
  unreadChatsCount?: number;
  canViewAgenda?: boolean;
  canViewComandas?: boolean;
  canViewFinance?: boolean;
  canViewChat?: boolean;
  canViewAllProfessionals?: boolean;
  canViewAllCommissions?: boolean;
  quickLinks?: DashboardQuickLink[];
  alerts?: ReactNode;
}) {
  const [filterOpen, setFilterOpen] = useState(false);
  const [tab, setTab] = useState<"appointments" | "comandas">(
    widgets.attendances ? "appointments" : "comandas",
  );
  const effectiveTab: "appointments" | "comandas" =
    tab === "appointments" && !widgets.attendances && widgets.openComandas
      ? "comandas"
      : tab === "comandas" && !widgets.openComandas && widgets.attendances
        ? "appointments"
        : tab;

  const series = effectiveTab === "appointments" ? metrics.appointmentSeries : metrics.comandaSeries;
  const slices = effectiveTab === "appointments" ? metrics.appointmentStatus : metrics.comandaStatus;
  const top = metrics.ranking.slice(0, 3);
  const first = top.find((row) => row.place === 1);
  const second = top.find((row) => row.place === 2);
  const third = top.find((row) => row.place === 3);

  const hasTodayOverview = widgets.attendances || widgets.openComandas || widgets.revenue;
  const showProfessionalOfDay = widgets.attendances && canViewAllProfessionals;
  const hasPeriodAnalytics = widgets.revenue || widgets.attendances || widgets.openComandas;
  const kpiCount = Number(widgets.revenue) + Number(widgets.attendances) + Number(widgets.openComandas);
  const hasAnyDashboardSection = hasPeriodAnalytics || widgets.unreadChats || widgets.stockAlerts;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h1 className="font-display text-3xl">Olá, {firstName(userName)}</h1>
        {hasPeriodAnalytics ? (
          <form action="/dashboard" className="flex flex-wrap items-center gap-2">
            {filterOpen ? (
              <>
                <Input type="date" name="from" defaultValue={metrics.from} className="h-10 w-40" />
                <Input type="date" name="to" defaultValue={metrics.to} className="h-10 w-40" />
              </>
            ) : (
              <>
                <input type="hidden" name="from" value={metrics.from} />
                <input type="hidden" name="to" value={metrics.to} />
              </>
            )}
            <Button type="button" variant="outline" className="h-10" onClick={() => setFilterOpen((open) => !open)}>
              <Filter size={16} />
              Filtrar
            </Button>
            <Button type="submit" className="h-10 bg-violet-600 hover:bg-violet-700">
              <RefreshCw size={16} />
              Atualizar
            </Button>
          </form>
        ) : null}
      </div>

      {alerts}

      {widgets.unreadChats && unreadChatsCount > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-paper px-5 py-3.5">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gold-soft/75 text-wine-deep">
              <MessageCircle size={18} />
            </span>
            <div>
              <p className="text-sm font-semibold text-ink">
                {unreadChatsCount} {unreadChatsCount === 1 ? "conversa não lida" : "conversas não lidas"}
              </p>
              <p className="text-xs text-ink-soft">Mensagens aguardando resposta no atendimento WhatsApp.</p>
            </div>
          </div>
          {canViewChat ? (
            <Link
              href="/atendimento"
              className="inline-flex items-center gap-1 text-xs font-semibold text-wine hover:underline"
            >
              Abrir atendimento
              <ArrowUpRight size={14} />
            </Link>
          ) : null}
        </div>
      ) : null}

      {hasTodayOverview || showProfessionalOfDay ? (
        <div className="grid items-stretch gap-5 xl:grid-cols-12">
          {hasTodayOverview ? (
            <div className={showProfessionalOfDay ? "xl:col-span-8" : "xl:col-span-12"}>
              <TodayOverview
                overview={todayOverview}
                showAttendances={widgets.attendances}
                showOpenComandas={widgets.openComandas}
                showRevenue={widgets.revenue}
                canViewAgenda={canViewAgenda}
                canViewComandas={canViewComandas}
                canViewFinance={canViewFinance}
              />
            </div>
          ) : null}
          {showProfessionalOfDay ? (
            <div className={hasTodayOverview ? "xl:col-span-4" : "xl:col-span-12"}>
              <ProfessionalOfTheDay
                data={professionalOfTheDay}
                showCommissions={widgets.revenue || canViewAllCommissions}
              />
            </div>
          ) : null}
        </div>
      ) : null}

      {widgets.revenue ? <RevenueBarChart data={last7DaysRevenue} /> : null}

      {hasPeriodAnalytics ? (
        <p className="flex items-center justify-center gap-1.5 text-sm text-ink-soft">
          {dateLabel(metrics.from)} → {dateLabel(metrics.to)}
          <Info size={14} />
        </p>
      ) : null}

      {kpiCount > 0 ? (
        <div
          className={cn(
            "grid gap-4",
            kpiCount === 1 ? "lg:grid-cols-1" : kpiCount === 2 ? "lg:grid-cols-2" : "lg:grid-cols-3",
          )}
        >
          {widgets.revenue ? (
            <Card className="flex flex-col gap-3">
              <div className="text-sm text-ink-soft">Vendas totais</div>
              <div className="font-display text-3xl">{formatBRL(metrics.salesCents)}</div>
              <div className="text-sm text-ink-soft">Vendas do dia {formatBRL(metrics.salesTodayCents)}</div>
              <TrendBadge value={metrics.salesDelta} label="versus período anterior" />
            </Card>
          ) : null}
          {widgets.attendances ? (
            <Card className="flex flex-col gap-3">
              <div className="text-sm text-ink-soft">Agendamentos</div>
              <div className="font-display text-3xl">{metrics.appointments}</div>
              <Sparkline values={metrics.appointmentSeries} color="#3B82F6" />
              <TrendBadge value={metrics.appointmentsDelta} label="taxa de crescimento" />
            </Card>
          ) : null}
          {widgets.openComandas ? (
            <Card className="flex flex-col gap-3">
              <div className="text-sm text-ink-soft">Comandas</div>
              <div className="font-display text-3xl">{metrics.comandas}</div>
              <Sparkline values={metrics.comandaSeries} color="#8B5CF6" />
              <TrendBadge value={metrics.conversionPct} label="taxa de conversão" tone="purple" />
            </Card>
          ) : null}
        </div>
      ) : null}

      {widgets.attendances ? (
        <Card>
          <MovementHeat movement={metrics.movement} />
        </Card>
      ) : null}

      {widgets.attendances || widgets.openComandas ? (
        <Card className="p-0">
          <div className="flex gap-6 border-b border-line px-5">
            {widgets.attendances ? (
              <TabButton active={effectiveTab === "appointments"} onClick={() => setTab("appointments")}>
                Agendamentos
              </TabButton>
            ) : null}
            {widgets.openComandas ? (
              <TabButton active={effectiveTab === "comandas"} onClick={() => setTab("comandas")}>
                Comandas
              </TabButton>
            ) : null}
          </div>
          <div className="grid gap-8 p-5 xl:grid-cols-2">
            <div>
              <h2 className="mb-3 text-sm font-semibold">
                {effectiveTab === "appointments" ? "Tendência de visitas" : "Tendência de comandas"}
              </h2>
              <BarChart
                labels={metrics.dates.map(shortLabel)}
                values={series}
                color={effectiveTab === "appointments" ? "#3B82F6" : "#8B5CF6"}
              />
            </div>
            <div>
              <h2 className="mb-3 text-sm font-semibold">
                {effectiveTab === "appointments" ? "Agendamentos por status" : "Comandas por status"}
              </h2>
              <DonutChart
                slices={slices}
                totalLabel={String(effectiveTab === "appointments" ? metrics.appointments : metrics.comandas)}
              />
            </div>
          </div>
        </Card>
      ) : null}

      {widgets.revenue || widgets.attendances ? (
        <div className={cn("grid gap-4", widgets.revenue && widgets.attendances ? "xl:grid-cols-2" : "xl:grid-cols-1")}>
          {widgets.revenue ? (
            <Card>
              <div className="text-sm text-ink-soft">Ticket médio — período atual</div>
              <div className="mt-1 flex flex-wrap items-center gap-3">
                <div className="font-display text-3xl">{formatBRL(metrics.ticketCurrent)}</div>
                <TrendBadge value={metrics.ticketDelta} label="" />
              </div>
              <h3 className="mt-6 text-sm font-semibold">Comparação entre períodos</h3>
              <CompareBars previous={metrics.ticketPrevious} current={metrics.ticketCurrent} />
            </Card>
          ) : null}

          {widgets.attendances ? (
            <Card>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-sm text-ink-soft">
                    {canViewAllProfessionals ? "Atendimentos por profissional" : "Meus atendimentos"}
                  </div>
                  <div className="mt-1 font-display text-3xl">{metrics.attendances}</div>
                </div>
                <TrendBadge value={metrics.attendancesDelta} label="" />
              </div>
              <Sparkline values={metrics.attendanceSeries} color="#8B5CF6" className="mt-3 h-16" />
              {canViewAllProfessionals ? (
                <>
                  {top.length ? (
                    <div className="mt-6 flex items-end justify-center gap-4">
                      <PodiumPlace row={second} height="h-24" tone="silver" showMoney={widgets.revenue} />
                      <PodiumPlace row={first} height="h-32" tone="gold" showMoney={widgets.revenue} />
                      <PodiumPlace row={third} height="h-20" tone="bronze" showMoney={widgets.revenue} />
                    </div>
                  ) : (
                    <p className="mt-6 text-sm text-ink-soft">Nenhum atendimento neste período.</p>
                  )}
                  {metrics.ranking.length ? (
                    <table className="mt-6 w-full text-sm">
                      <thead className="text-left text-ink-soft">
                        <tr>
                          <th className="pb-2 font-medium">Profissional</th>
                          <th className="pb-2 font-medium">Serviços</th>
                          {widgets.revenue ? <th className="pb-2 text-right font-medium">Valor médio</th> : null}
                        </tr>
                      </thead>
                      <tbody>
                        {metrics.ranking.slice(0, 6).map((row) => (
                          <tr key={row.professionalId} className="border-t border-line">
                            <td className="py-2">{row.name}</td>
                            <td>{row.services}</td>
                            {widgets.revenue ? <td className="text-right">{formatBRL(row.avgCents)}</td> : null}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : null}
                </>
              ) : null}
            </Card>
          ) : null}
        </div>
      ) : null}

      {!hasAnyDashboardSection ? (
        <Card className="space-y-4">
          <div>
            <h2 className="text-base font-semibold text-ink">Seus acessos rápidos</h2>
            <p className="mt-0.5 text-sm text-ink-soft">
              Escolha um dos módulos liberados para o seu perfil abaixo.
            </p>
          </div>
          {quickLinks.length > 0 ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {quickLinks.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="group flex flex-col justify-between gap-2 rounded-xl border border-line bg-paper p-4 transition-colors hover:border-wine/40 hover:bg-sand/40"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-ink">{item.label}</span>
                    <ArrowUpRight size={15} className="text-ink-soft transition-colors group-hover:text-wine" />
                  </div>
                  <p className="text-xs text-ink-soft">{item.description}</p>
                </Link>
              ))}
            </div>
          ) : (
            <p className="text-sm text-ink-soft">
              Use o menu lateral para acessar os recursos liberados para a sua conta.
            </p>
          )}
        </Card>
      ) : null}
    </div>
  );
}

function TabButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "-mb-px border-b-2 py-3 text-sm font-medium",
        active ? "border-violet-600 text-violet-700" : "border-transparent text-ink-soft hover:text-ink",
      )}
    >
      {children}
    </button>
  );
}

function PodiumPlace({
  row,
  height,
  tone,
  showMoney = true,
}: {
  row?: { name: string; services: number; avgCents: number; place: number };
  height: string;
  tone: "gold" | "silver" | "bronze";
  showMoney?: boolean;
}) {
  if (!row) return <div className="w-24" />;
  const colors = {
    gold: "bg-amber-400",
    silver: "bg-slate-300",
    bronze: "bg-orange-400",
  };
  return (
    <div className="flex w-24 flex-col items-center text-center">
      <div className="text-xs font-medium">{row.name.split(" ")[0]}</div>
      <div className="text-[11px] text-ink-soft">
        {showMoney ? `${row.services} · ${formatBRL(row.avgCents)}` : `${row.services} serv.`}
      </div>
      <div className={cn("mt-2 flex w-full items-start justify-center rounded-t-lg pt-2 text-sm font-semibold text-white", height, colors[tone])}>
        {row.place}º
      </div>
    </div>
  );
}
