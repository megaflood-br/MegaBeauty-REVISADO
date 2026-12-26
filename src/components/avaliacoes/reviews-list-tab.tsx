"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  MessageCircle,
  Search,
  Send,
  Star,
  User,
} from "lucide-react";
import { resendComandaReviewInvite, updateReviewFollowUp } from "@/app/actions/reviews";
import type {
  SerializedReviewInviteItem,
  SerializedReviewItem,
  UninvitedClosedComandaItem,
} from "./types";

type Props = {
  reviews: SerializedReviewItem[];
  invites: SerializedReviewInviteItem[];
  recentUninvitedComandas: UninvitedClosedComandaItem[];
  professionals: { id: string; name: string; shortName: string }[];
  canEdit: boolean;
  canCreate: boolean;
  initialProfessionalId?: string;
  initialOnlyLow?: boolean;
};

function StarsRow({ rating }: { rating: number }) {
  return (
    <div className="inline-flex items-center gap-0.5" aria-label={`${rating} de 5 estrelas`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          size={15}
          strokeWidth={1.6}
          className={
            n <= rating ? "fill-amber-400 text-amber-400" : "fill-slate-200 text-slate-200"
          }
        />
      ))}
    </div>
  );
}

export function ReviewsListTab({
  reviews,
  invites,
  recentUninvitedComandas,
  professionals,
  canEdit,
  canCreate,
  initialProfessionalId = "",
  initialOnlyLow = false,
}: Props) {
  const [subView, setSubView] = useState<"reviews" | "invites">("reviews");
  const [query, setQuery] = useState("");
  const [profFilter, setProfFilter] = useState(initialProfessionalId);
  const [ratingFilter, setRatingFilter] = useState<string>(initialOnlyLow ? "low" : "all");
  const [googleFilter, setGoogleFilter] = useState<"all" | "clicked">("all");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [followUpOverrides, setFollowUpOverrides] = useState<Record<string, "PENDING" | "RESOLVED">>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const filteredReviews = useMemo(() => {
    const q = query.trim().toLowerCase();
    return reviews.filter((r) => {
      if (profFilter && r.professionalId !== profFilter) return false;
      if (ratingFilter === "positive" && r.rating < 4) return false;
      if (ratingFilter === "low" && r.rating > 3) return false;
      if (/^[1-5]$/.test(ratingFilter) && r.rating !== Number(ratingFilter)) return false;
      if (googleFilter === "clicked" && !r.googleClickedAt) return false;
      if (q) {
        const hay = `${r.clientName} ${r.professionalName} #${r.comandaNumber} ${r.comment} ${r.serviceSummary}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [googleFilter, profFilter, query, ratingFilter, reviews]);

  const filteredInvites = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return invites;
    return invites.filter((inv) => {
      const hay = `${inv.clientName} #${inv.comandaNumber} ${inv.professionalNames.join(" ")}`.toLowerCase();
      return hay.includes(q);
    });
  }, [invites, query]);

  function copyLink(id: string, link: string) {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard.writeText(link).then(() => {
        setCopiedId(id);
        window.setTimeout(() => setCopiedId(null), 2200);
      });
    }
  }

  function handleResend(comandaId: string) {
    setBusyId(comandaId);
    setActionMsg(null);
    startTransition(async () => {
      const res = await resendComandaReviewInvite(comandaId);
      setBusyId(null);
      if ("error" in res && res.error) {
        setActionMsg({ type: "err", text: res.error });
        return;
      }
      if ("warning" in res && res.warning) {
        setActionMsg({
          type: "ok",
          text: `Link gerado e registrado no atendimento. (${res.warning})`,
        });
        return;
      }
      setActionMsg({ type: "ok", text: "Convite de avaliação enviado via WhatsApp!" });
    });
  }

  function handleToggleFollowUp(review: SerializedReviewItem) {
    const current = followUpOverrides[review.id] ?? review.followUpStatus;
    const nextStatus = current === "RESOLVED" ? "PENDING" : "RESOLVED";
    setBusyId(review.id);
    setFollowUpOverrides((prev) => ({ ...prev, [review.id]: nextStatus }));
    startTransition(async () => {
      const res = await updateReviewFollowUp({
        reviewId: review.id,
        followUpStatus: nextStatus,
      });
      setBusyId(null);
      if ("error" in res && res.error) {
        setActionMsg({ type: "err", text: res.error });
      }
    });
  }

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-white px-4 py-3">
        <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setSubView("reviews")}
            className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
              subView === "reviews"
                ? "bg-white text-slate-900 shadow-2xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Avaliações recebidas ({reviews.length})
          </button>
          <button
            type="button"
            onClick={() => setSubView("invites")}
            className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
              subView === "invites"
                ? "bg-white text-slate-900 shadow-2xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Convites enviados ({invites.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search size={14} className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar cliente, comanda ou comentário..."
              className="h-9 w-64 rounded-lg border border-slate-200 bg-slate-50/70 pr-3 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#3B5BFF] focus:bg-white focus:outline-none"
            />
          </div>

          {subView === "reviews" ? (
            <>
              <select
                value={profFilter}
                onChange={(e) => setProfFilter(e.target.value)}
                aria-label="Filtrar profissional"
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 focus:border-[#3B5BFF] focus:outline-none"
              >
                <option value="">Todos profissionais</option>
                {professionals.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>

              <select
                value={ratingFilter}
                onChange={(e) => setRatingFilter(e.target.value)}
                aria-label="Filtrar nota"
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 focus:border-[#3B5BFF] focus:outline-none"
              >
                <option value="all">Todas as notas</option>
                <option value="positive">Positivas (4–5★)</option>
                <option value="low">Atenção (1–3★)</option>
                <option value="5">5 estrelas</option>
                <option value="4">4 estrelas</option>
                <option value="3">3 estrelas</option>
                <option value="2">2 estrelas</option>
                <option value="1">1 estrela</option>
              </select>

              <select
                value={googleFilter}
                onChange={(e) => setGoogleFilter(e.target.value as "all" | "clicked")}
                aria-label="Filtrar Google"
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 focus:border-[#3B5BFF] focus:outline-none"
              >
                <option value="all">Google: todos</option>
                <option value="clicked">Clicou no Google</option>
              </select>
            </>
          ) : null}
        </div>
      </div>

      {actionMsg ? (
        <div
          className={`rounded-xl border px-4 py-2.5 text-xs font-medium ${
            actionMsg.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-700"
          }`}
        >
          {actionMsg.text}
        </div>
      ) : null}

      {subView === "reviews" ? (
        <div className="overflow-x-auto rounded-xl border border-slate-200/80 bg-white">
          <table className="w-full min-w-[820px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                <th className="px-4 py-3">Data</th>
                <th className="px-4 py-3">Comanda</th>
                <th className="px-4 py-3">Cliente</th>
                <th className="px-4 py-3">Profissional</th>
                <th className="px-4 py-3">Avaliação</th>
                <th className="px-4 py-3">Comentário</th>
                <th className="px-4 py-3 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredReviews.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-sm text-slate-500">
                    Nenhuma avaliação encontrada para os filtros selecionados.
                  </td>
                </tr>
              ) : (
                filteredReviews.map((review) => {
                  const effectiveFollowUp = followUpOverrides[review.id] ?? review.followUpStatus;
                  return (
                    <tr key={review.id} className="align-top transition-colors hover:bg-slate-50/60">
                      <td className="px-4 py-3.5 text-xs whitespace-nowrap tabular-nums text-slate-600">
                        {review.dateLabel}
                      </td>
                      <td className="px-4 py-3.5 text-xs whitespace-nowrap tabular-nums">
                        <Link
                          href={`/comandas/${review.comandaId}`}
                          className="font-medium text-[#3B5BFF] hover:underline"
                        >
                          #{review.comandaNumber}
                        </Link>
                      </td>
                      <td className="px-4 py-3.5">
                        <Link
                          href={`/clientes/${review.clientId}`}
                          className="inline-flex items-center gap-2.5 text-xs font-medium text-[#3B5BFF] hover:underline"
                        >
                          {review.clientImageUrl ? (
                            <img
                              src={review.clientImageUrl}
                              alt={review.clientName}
                              referrerPolicy="no-referrer"
                              className="h-7 w-7 shrink-0 rounded-full border border-slate-200 object-cover"
                            />
                          ) : (
                            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-indigo-200/70 bg-slate-50 text-indigo-400">
                              <User size={14} />
                            </span>
                          )}
                          <span className="max-w-[180px] truncate">{review.clientName}</span>
                        </Link>
                      </td>
                      <td className="px-4 py-3.5 text-xs whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() =>
                            setProfFilter(profFilter === review.professionalId ? "" : review.professionalId)
                          }
                          className="font-medium text-[#3B5BFF] hover:underline"
                        >
                          {review.professionalShortName}
                        </button>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <StarsRow rating={review.rating} />
                        {review.googleClickedAt ? (
                          <div className="mt-1 flex items-center gap-1 text-[11px] font-medium text-emerald-600">
                            <ExternalLink size={11} />
                            <span>Avaliou no Google</span>
                          </div>
                        ) : review.googleOffered ? (
                          <p className="mt-1 text-[11px] text-slate-400">Google oferecido</p>
                        ) : null}
                      </td>
                      <td className="max-w-md px-4 py-3.5 text-xs leading-relaxed text-slate-700">
                        {review.comment ? (
                          <p>{review.comment}</p>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                        {review.serviceSummary ? (
                          <p className="mt-1 text-[11px] text-slate-400">{review.serviceSummary}</p>
                        ) : null}
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {review.rating <= 3 && canEdit ? (
                            <button
                              type="button"
                              disabled={busyId === review.id}
                              onClick={() => handleToggleFollowUp(review)}
                              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                                effectiveFollowUp === "RESOLVED"
                                  ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                                  : "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
                              }`}
                            >
                              <CheckCircle2 size={12} />
                              {effectiveFollowUp === "RESOLVED" ? "Resolvido" : "Resolver"}
                            </button>
                          ) : null}
                          <Link
                            href="/atendimento"
                            title="Abrir atendimento no WhatsApp"
                            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
                          >
                            <MessageCircle size={13} />
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="overflow-x-auto rounded-xl border border-slate-200/80 bg-white">
            <table className="w-full min-w-[780px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="px-4 py-3">Enviado em</th>
                  <th className="px-4 py-3">Comanda</th>
                  <th className="px-4 py-3">Cliente</th>
                  <th className="px-4 py-3">Profissionais</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredInvites.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-sm text-slate-500">
                      Nenhum convite de avaliação gerado ainda neste período.
                    </td>
                  </tr>
                ) : (
                  filteredInvites.map((inv) => (
                    <tr key={inv.id} className="hover:bg-slate-50/60">
                      <td className="px-4 py-3 text-xs whitespace-nowrap tabular-nums text-slate-600">
                        {inv.sentLabel}
                      </td>
                      <td className="px-4 py-3 text-xs whitespace-nowrap tabular-nums">
                        <Link
                          href={`/comandas/${inv.comandaId}`}
                          className="font-medium text-[#3B5BFF] hover:underline"
                        >
                          #{inv.comandaNumber}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-xs font-medium text-slate-800">
                        {inv.clientName}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {inv.professionalNames.join(", ") || "—"}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <span
                          className={
                            inv.status === "SUBMITTED"
                              ? "font-medium text-emerald-600"
                              : inv.status === "SENT"
                                ? "font-medium text-blue-600"
                                : "font-medium text-slate-500"
                          }
                        >
                          {inv.status === "SUBMITTED"
                            ? "Respondido"
                            : inv.status === "SENT"
                              ? "Enviado"
                              : "Pendente"}
                        </span>
                        {inv.googleClickedAt ? (
                          <span className="ml-2 text-[11px] text-emerald-600">· Google</span>
                        ) : null}
                        {inv.lastError && inv.status !== "SUBMITTED" ? (
                          <p className="mt-0.5 text-[11px] text-amber-600">{inv.lastError}</p>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => copyLink(inv.id, inv.publicLink)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                          >
                            {copiedId === inv.id ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                            {copiedId === inv.id ? "Copiado" : "Copiar link"}
                          </button>
                          <a
                            href={inv.publicLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                          >
                            <ExternalLink size={12} />
                            Abrir
                          </a>
                          {canCreate && inv.status !== "SUBMITTED" ? (
                            <button
                              type="button"
                              disabled={busyId === inv.comandaId}
                              onClick={() => handleResend(inv.comandaId)}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#3B5BFF] px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[#2F4CE6] disabled:opacity-50"
                            >
                              <Send size={11} />
                              {busyId === inv.comandaId ? "Enviando..." : "Reenviar"}
                            </button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Quick send for recent closed comandas that don't have a review invite yet */}
          {canCreate && recentUninvitedComandas.length > 0 ? (
            <section className="rounded-xl border border-slate-200/80 bg-white p-4">
              <h3 className="text-xs font-semibold text-slate-900">
                Comandas fechadas recentes sem convite enviado
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Envie manualmente ou gere o link para testar o fluxo completo de avaliação
              </p>
              <div className="mt-3 divide-y divide-slate-100">
                {recentUninvitedComandas.map((comanda) => (
                  <div
                    key={comanda.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs first:pt-0 last:pb-0"
                  >
                    <div className="flex flex-wrap items-center gap-2 text-slate-700">
                      <Link
                        href={`/comandas/${comanda.id}`}
                        className="font-semibold tabular-nums text-[#3B5BFF] hover:underline"
                      >
                        #{comanda.number}
                      </Link>
                      <span className="font-medium text-slate-900">{comanda.clientName}</span>
                      <span className="text-slate-400">·</span>
                      <span className="text-slate-500">
                        {comanda.professionalNames.join(", ")}
                      </span>
                      <span className="text-slate-400">·</span>
                      <span className="tabular-nums text-slate-400">{comanda.closedLabel}</span>
                    </div>
                    <button
                      type="button"
                      disabled={busyId === comanda.id}
                      onClick={() => handleResend(comanda.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:border-[#3B5BFF] hover:text-[#3B5BFF] disabled:opacity-50"
                    >
                      <Send size={12} />
                      {busyId === comanda.id ? "Enviando..." : "Enviar convite"}
                    </button>
                  </div>
                ))}
              </div>
            </section>
          ) : null}
        </div>
      )}
    </div>
  );
}
