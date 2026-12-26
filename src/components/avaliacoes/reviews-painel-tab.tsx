"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  ExternalLink,
  Megaphone,
  Star,
  User,
  Users,
  X,
} from "lucide-react";
import { shiftCalendarDate } from "@/lib/dates";
import { buildReviewsDashboardAnalytics, type ReviewsDashboardAnalytics } from "@/lib/reviews";
import type { SerializedReviewInviteItem, SerializedReviewItem } from "./types";

type Props = {
  from: string;
  to: string;
  todayIso: string;
  analytics: ReviewsDashboardAnalytics;
  reviews: SerializedReviewItem[];
  previousReviewsCountByProf?: Record<string, { sum: number; count: number }>;
  invites: SerializedReviewInviteItem[];
  onOpenReviewsFiltered: (filter: { professionalId?: string; onlyLow?: boolean }) => void;
};

function DeltaLine({
  value,
  suffix = "%",
  label = "vs período",
}: {
  value: number | null;
  suffix?: string;
  label?: string;
}) {
  if (value === null) {
    return <p className="mt-1.5 text-xs text-slate-400">Sem base no período anterior</p>;
  }
  const positive = value >= 0;
  return (
    <p className="mt-1.5 text-xs tabular-nums">
      <span className={positive ? "font-semibold text-emerald-600" : "font-semibold text-rose-500"}>
        {positive ? `+${value}` : value}
        {suffix}
      </span>{" "}
      <span className="text-slate-500">{label}</span>
    </p>
  );
}

export function ReviewsPainelTab({
  from,
  to,
  todayIso,
  analytics,
  reviews,
  invites,
  onOpenReviewsFiltered,
}: Props) {
  const router = useRouter();
  const [rangeFrom, setRangeFrom] = useState(from);
  const [rangeTo, setRangeTo] = useState(to);
  const [selectedProfId, setSelectedProfId] = useState<string | null>(null);
  const [hoveredProfId, setHoveredProfId] = useState<string | null>(null);

  const activeAnalytics = useMemo(() => {
    if (!selectedProfId) return analytics;
    return buildReviewsDashboardAnalytics({
      professionals: analytics.professionals.map((p) => ({
        id: p.id,
        name: p.name,
        nickname: p.shortName,
        specialty: p.specialty,
        imageUrl: p.imageUrl,
        active: true,
      })),
      currentReviews: reviews.map((r) => ({
        id: r.id,
        professionalId: r.professionalId,
        rating: r.rating,
        googleOffered: r.googleOffered,
        googleClickedAt: r.googleClickedAt,
        followUpStatus: r.followUpStatus,
      })),
      previousReviews: [],
      currentInvites: invites.map((i) => ({
        id: i.id,
        status: i.status,
        googleOffered: i.googleOffered,
        googleClickedAt: i.googleClickedAt,
      })),
      previousInvites: [],
      selectedProfessionalId: selectedProfId,
    });
  }, [analytics, invites, reviews, selectedProfId]);

  const selectedProf = useMemo(
    () => analytics.professionals.find((p) => p.id === selectedProfId) ?? null,
    [analytics.professionals, selectedProfId],
  );

  const lowReviews = useMemo(
    () =>
      reviews
        .filter((r) => r.rating <= 3 && (!selectedProfId || r.professionalId === selectedProfId))
        .slice(0, 4),
    [reviews, selectedProfId],
  );

  function applyDates(nextFrom: string, nextTo: string) {
    setRangeFrom(nextFrom);
    setRangeTo(nextTo);
    router.push(`/avaliacoes?from=${encodeURIComponent(nextFrom)}&to=${encodeURIComponent(nextTo)}`);
  }

  function applyPreset(days: number) {
    const start = shiftCalendarDate(todayIso, -(days - 1));
    applyDates(start, todayIso);
  }

  const chartProfessionals = analytics.professionals;

  return (
    <div className="space-y-5">
      {/* Period Selector Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-white px-4 py-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { label: "7 dias", days: 7 },
            { label: "30 dias", days: 30 },
            { label: "90 dias", days: 90 },
          ].map((preset) => {
            const expectedFrom = shiftCalendarDate(todayIso, -(preset.days - 1));
            const active = from === expectedFrom && to === todayIso;
            return (
              <button
                key={preset.days}
                type="button"
                onClick={() => applyPreset(preset.days)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                  active
                    ? "bg-[#3B5BFF] text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200/70 hover:text-slate-900"
                }`}
              >
                {preset.label}
              </button>
            );
          })}

          {selectedProf ? (
            <button
              type="button"
              onClick={() => setSelectedProfId(null)}
              className="ml-2 inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-100"
            >
              <span>Filtrando: {selectedProf.shortName}</span>
              <X size={13} />
            </button>
          ) : null}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (rangeFrom && rangeTo) applyDates(rangeFrom, rangeTo);
          }}
          className="flex flex-wrap items-center gap-2 text-xs text-slate-600"
        >
          <Calendar size={14} className="text-slate-400" />
          <input
            type="date"
            value={rangeFrom}
            onChange={(e) => {
              const val = e.target.value;
              setRangeFrom(val);
              if (val && rangeTo && val <= rangeTo) applyDates(val, rangeTo);
            }}
            aria-label="Data inicial"
            className="h-8 rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 text-xs font-medium tabular-nums text-slate-800 focus:border-[#3B5BFF] focus:bg-white focus:outline-none"
          />
          <ArrowRight size={13} className="text-slate-400" />
          <input
            type="date"
            value={rangeTo}
            onChange={(e) => {
              const val = e.target.value;
              setRangeTo(val);
              if (rangeFrom && val && rangeFrom <= val) applyDates(rangeFrom, val);
            }}
            aria-label="Data final"
            className="h-8 rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 text-xs font-medium tabular-nums text-slate-800 focus:border-[#3B5BFF] focus:bg-white focus:outline-none"
          />
        </form>
      </div>

      {/* Horizontal Professional Avatar Strip (matching screenshot 3) */}
      <section className="rounded-xl border border-slate-200/80 bg-white px-4 py-4">
        {analytics.professionals.length === 0 ? (
          <p className="py-4 text-center text-sm text-slate-500">
            Nenhum profissional ativo encontrado para exibir médias.
          </p>
        ) : (
          <div className="flex gap-5 overflow-x-auto pb-1">
            {analytics.professionals.map((prof) => {
              const isSelected = selectedProfId === prof.id;
              return (
                <button
                  key={prof.id}
                  type="button"
                  onClick={() => setSelectedProfId(isSelected ? null : prof.id)}
                  title={`${prof.name} · ${prof.currentCount} avaliação(ões) no período`}
                  className={`group flex w-[84px] shrink-0 flex-col items-center rounded-xl p-1.5 text-center transition-colors ${
                    isSelected ? "bg-blue-50/80 ring-1 ring-[#3B5BFF]" : "hover:bg-slate-50"
                  }`}
                >
                  {prof.imageUrl ? (
                    <img
                      src={prof.imageUrl}
                      alt={prof.name}
                      referrerPolicy="no-referrer"
                      className="h-16 w-16 rounded-full border border-slate-200 object-cover transition-transform duration-150 group-hover:scale-[1.03]"
                    />
                  ) : (
                    <div className="flex h-16 w-16 items-center justify-center rounded-full border border-indigo-200/80 bg-slate-50 text-indigo-400">
                      <User size={28} strokeWidth={1.5} />
                    </div>
                  )}
                  <span className="mt-2 w-full truncate text-xs font-medium text-slate-800">
                    {prof.shortName}
                  </span>
                  <span className="mt-0.5 inline-flex items-center gap-1 text-xs font-semibold tabular-nums text-slate-700">
                    <Star size={12} className="fill-amber-400 text-amber-400" />
                    {prof.currentAvg.toFixed(1)}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* KPI Strip (4 clean single-elevation cards) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200/80 bg-white px-5 py-4">
          <p className="text-xs font-medium text-slate-500">Avaliação média</p>
          <div className="mt-1.5 flex items-center gap-1.5">
            <span className="text-2xl font-semibold tracking-tight tabular-nums text-slate-900">
              {activeAnalytics.currentAvg > 0 ? activeAnalytics.currentAvg.toFixed(2) : "0.00"}
            </span>
            <Star size={18} className="text-slate-600" strokeWidth={1.7} />
          </div>
          {selectedProfId ? (
            <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
              {activeAnalytics.totalReviews} avaliações de {selectedProf?.shortName}
            </p>
          ) : (
            <DeltaLine value={analytics.avgDeltaPct} />
          )}
        </div>

        <div className="rounded-xl border border-slate-200/80 bg-white px-5 py-4">
          <p className="text-xs font-medium text-slate-500">Total de avaliações</p>
          <div className="mt-1.5 flex items-center gap-2">
            <span className="text-2xl font-semibold tracking-tight tabular-nums text-slate-900">
              {activeAnalytics.totalReviews}
            </span>
            <Users size={17} className="text-slate-500" strokeWidth={1.7} />
          </div>
          {selectedProfId ? (
            <p className="mt-1.5 text-xs text-slate-500">
              <button
                type="button"
                onClick={() => onOpenReviewsFiltered({ professionalId: selectedProfId })}
                className="font-medium text-[#3B5BFF] hover:underline"
              >
                Ver comentários →
              </button>
            </p>
          ) : (
            <DeltaLine value={analytics.totalDeltaPct} />
          )}
        </div>

        <div className="rounded-xl border border-slate-200/80 bg-white px-5 py-4">
          <p className="text-xs font-medium text-slate-500">Taxa de resposta</p>
          <div className="mt-1.5 flex items-center gap-2">
            <span className="text-2xl font-semibold tracking-tight tabular-nums text-slate-900">
              {analytics.responseRatePct.toFixed(1)}%
            </span>
            <Megaphone size={17} className="text-slate-500" strokeWidth={1.7} />
          </div>
          <p className="mt-1.5 text-xs tabular-nums text-slate-500">
            {analytics.responseRateDeltaPct !== null ? (
              <>
                <span
                  className={
                    analytics.responseRateDeltaPct >= 0
                      ? "font-semibold text-emerald-600"
                      : "font-semibold text-rose-500"
                  }
                >
                  {analytics.responseRateDeltaPct >= 0
                    ? `+${analytics.responseRateDeltaPct}`
                    : analytics.responseRateDeltaPct}
                  %
                </span>{" "}
                vs período · {analytics.invitesSubmittedCount}/{analytics.invitesSentCount} convites
              </>
            ) : (
              `${analytics.invitesSubmittedCount} de ${analytics.invitesSentCount} convites`
            )}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200/80 bg-white px-5 py-4">
          <p className="text-xs font-medium text-slate-500">Cliques no Google</p>
          <div className="mt-1.5 flex items-center gap-2">
            <span className="text-2xl font-semibold tracking-tight tabular-nums text-slate-900">
              {activeAnalytics.googleClickedCount}
            </span>
            <ExternalLink size={16} className="text-slate-500" strokeWidth={1.7} />
          </div>
          <p className="mt-1.5 text-xs tabular-nums text-slate-500">
            {activeAnalytics.googleOfferedCount > 0 ? (
              <>
                <span className="font-semibold text-emerald-600">
                  {activeAnalytics.googleConversionPct.toFixed(1)}%
                </span>{" "}
                dos {activeAnalytics.googleOfferedCount} elegíveis
              </>
            ) : (
              "Configure o link do Google em Personalização"
            )}
          </p>
        </div>
      </div>

      {/* Comparative Bar Chart: Avaliação atual vs Avaliação passada (matching screenshot 3, improved 0..5 scale) */}
      <section className="rounded-xl border border-slate-200/80 bg-white p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Comparativo por profissional (0 a 5 estrelas)
            </h2>
            <p className="text-xs text-slate-500">
              Média no período atual comparada ao período imediatamente anterior
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs font-medium text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-[3px] bg-[#6CC593]" />
              Avaliação atual
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-[3px] bg-[#4B58F5]" />
              Avaliação passada
            </span>
          </div>
        </div>

        {chartProfessionals.length === 0 ? (
          <div className="flex h-64 items-center justify-center text-sm text-slate-400">
            Sem profissionais para exibir no gráfico.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <div
              className="relative min-w-[640px] pt-4 pb-2"
              style={{
                width: `${Math.max(640, chartProfessionals.length * 116)}px`,
              }}
            >
              {/* Y-axis ticks & dashed horizontal gridlines (0..5) */}
              <div className="relative ml-9 h-[280px] border-b border-l border-slate-300">
                {[5, 4, 3, 2, 1, 0].map((tick) => {
                  const bottomPct = (tick / 5) * 100;
                  return (
                    <div
                      key={tick}
                      className="pointer-events-none absolute inset-x-0"
                      style={{ bottom: `${bottomPct}%` }}
                    >
                      <span className="absolute -left-7 -translate-y-1/2 text-[11px] tabular-nums text-slate-500">
                        {tick}
                      </span>
                      {tick > 0 ? (
                        <div className="w-full border-t border-dashed border-slate-200" />
                      ) : null}
                    </div>
                  );
                })}

                {/* Grouped Bars */}
                <div className="relative z-10 flex h-full items-end justify-around px-3">
                  {chartProfessionals.map((prof) => {
                    const curHeight = Math.min(100, Math.max(0, (prof.currentAvg / 5) * 100));
                    const prevHeight = Math.min(100, Math.max(0, (prof.previousAvg / 5) * 100));
                    const isHovered = hoveredProfId === prof.id;
                    const isDimmed = selectedProfId !== null && selectedProfId !== prof.id;

                    return (
                      <div
                        key={prof.id}
                        onMouseEnter={() => setHoveredProfId(prof.id)}
                        onMouseLeave={() => setHoveredProfId(null)}
                        onClick={() =>
                          setSelectedProfId(selectedProfId === prof.id ? null : prof.id)
                        }
                        className={`relative flex h-full w-[96px] cursor-pointer flex-col items-center justify-end transition-opacity ${
                          isDimmed ? "opacity-35" : "opacity-100"
                        }`}
                      >
                        {isHovered ? (
                          <div className="pointer-events-none absolute -top-2 z-20 w-44 -translate-y-full rounded-lg border border-slate-200 bg-slate-900 px-3 py-2 text-[11px] text-white shadow-lg">
                            <p className="truncate font-semibold">{prof.name}</p>
                            <p className="mt-1 flex justify-between tabular-nums text-emerald-300">
                              <span>Atual:</span>
                              <span>
                                {prof.currentAvg > 0
                                  ? `${prof.currentAvg.toFixed(1)}★ (${prof.currentCount})`
                                  : "Sem nota"}
                              </span>
                            </p>
                            <p className="flex justify-between tabular-nums text-indigo-300">
                              <span>Passada:</span>
                              <span>
                                {prof.previousAvg > 0
                                  ? `${prof.previousAvg.toFixed(1)}★ (${prof.previousCount})`
                                  : "Sem nota"}
                              </span>
                            </p>
                          </div>
                        ) : null}

                        <div className="flex h-full w-full items-end justify-center gap-1.5">
                          <div
                            className="w-7 rounded-t-md bg-[#6CC593] transition-all duration-200"
                            style={{ height: `${curHeight}%` }}
                          />
                          <div
                            className="w-7 rounded-t-md bg-[#4B58F5] transition-all duration-200"
                            style={{ height: `${prevHeight}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* X-axis Labels */}
              <div className="ml-9 mt-2.5 flex justify-around px-3">
                {chartProfessionals.map((prof) => (
                  <button
                    key={prof.id}
                    type="button"
                    onClick={() => setSelectedProfId(selectedProfId === prof.id ? null : prof.id)}
                    className={`w-[96px] truncate text-center text-[11px] transition-colors ${
                      selectedProfId === prof.id
                        ? "font-semibold text-[#3B5BFF]"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                    title={prof.name}
                  >
                    {prof.name}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Bottom Insights Grid: Rating Distribution + Low-Rating Alerts */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200/80 bg-white p-5">
          <h3 className="text-sm font-semibold text-slate-900">Distribuição de notas</h3>
          <p className="text-xs text-slate-500">
            Proporção de avaliações de 5 a 1 estrela no período selecionado
          </p>
          <div className="mt-4 space-y-2.5">
            {activeAnalytics.distribution.map((row) => (
              <div key={row.stars} className="flex items-center gap-3 text-xs">
                <span className="inline-flex w-10 items-center justify-end gap-1 font-medium tabular-nums text-slate-700">
                  {row.stars}
                  <Star size={12} className="fill-amber-400 text-amber-400" />
                </span>
                <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full ${
                      row.stars >= 4
                        ? "bg-emerald-500"
                        : row.stars === 3
                          ? "bg-amber-400"
                          : "bg-rose-500"
                    }`}
                    style={{ width: `${row.pct}%` }}
                  />
                </div>
                <span className="w-20 text-right tabular-nums text-slate-500">
                  {row.count} ({row.pct.toFixed(0)}%)
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-slate-200/80 bg-white p-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Atenção da gestão (notas ≤ 3★)
              </h3>
              <p className="text-xs text-slate-500">
                Avaliações retidas internamente (não direcionadas ao Google)
              </p>
            </div>
            {activeAnalytics.pendingFollowUpCount > 0 ? (
              <button
                type="button"
                onClick={() =>
                  onOpenReviewsFiltered({
                    professionalId: selectedProfId ?? undefined,
                    onlyLow: true,
                  })
                }
                className="text-xs font-medium text-[#3B5BFF] hover:underline whitespace-nowrap"
              >
                Ver todas ({activeAnalytics.pendingFollowUpCount})
              </button>
            ) : null}
          </div>

          {lowReviews.length === 0 ? (
            <div className="mt-6 rounded-lg border border-dashed border-slate-200 px-4 py-6 text-center text-xs text-slate-500">
              Nenhuma avaliação baixa (≤ 3★) neste período. Ótimo trabalho da equipe!
            </div>
          ) : (
            <div className="mt-4 divide-y divide-slate-100">
              {lowReviews.map((review) => (
                <div key={review.id} className="flex items-start justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs">
                      <AlertCircle size={13} className="shrink-0 text-amber-500" />
                      <span className="font-medium text-slate-900">{review.clientName}</span>
                      <span className="text-slate-400">·</span>
                      <span className="text-slate-600">{review.professionalShortName}</span>
                      <span className="text-slate-400">·</span>
                      <span className="font-semibold tabular-nums text-amber-600">
                        {review.rating}★
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs text-slate-600">
                      {review.comment || "Cliente não deixou comentário."}
                    </p>
                  </div>
                  <span className="shrink-0 text-[11px] text-slate-400">
                    {review.followUpStatus === "RESOLVED" ? "Resolvido" : "Pendente"}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
