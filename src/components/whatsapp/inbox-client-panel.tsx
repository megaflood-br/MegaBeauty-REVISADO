import Link from "next/link";
import { ArrowUpRight, Gem, UserPlus, UserRound } from "lucide-react";
import { saveInboxClient } from "@/app/actions/clients";
import { formatCompactBRL, type ClientChatInsights } from "@/lib/inbox-insights";
import { formatBRL } from "@/lib/money";
import { displayPhoneBR, formAction, HIDDEN_PHONE_LABEL } from "@/lib/utils";

export type InboxClientProfile = {
  conversationId: string;
  phone: string;
  client: {
    id: string;
    name: string;
    phone: string;
    email: string | null;
    instagram: string | null;
    district: string | null;
    city: string | null;
    tags: string;
    notes: string | null;
    imageUrl: string | null;
    creditCents: number;
    cashbackCents: number;
  } | null;
  insights: ClientChatInsights | null;
};

export function InboxClientPanel({
  profile,
  hidePhones = false,
}: {
  profile: InboxClientProfile | null;
  hidePhones?: boolean;
}) {
  if (!profile) {
    return (
      <div className="flex h-full min-h-64 flex-col items-center justify-center px-6 py-10 text-center text-white/75">
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-white/10 text-white/80">
          <UserRound size={22} />
        </div>
        <p className="text-sm font-medium text-white">Perfil da cliente</p>
        <p className="mt-1 text-xs leading-relaxed text-slate-300/80">
          Selecione uma conversa para visualizar histórico, pacotes e preferências.
        </p>
      </div>
    );
  }

  const client = profile.client;
  const insights = profile.insights;

  if (!client || !insights) {
    return (
      <div className="flex h-full flex-col justify-between p-5 text-white">
        <form action={formAction(saveInboxClient)} className="flex flex-col gap-3.5">
          <div className="text-center">
            <div className="mx-auto mb-2.5 flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-gold-soft">
              <UserPlus size={20} />
            </div>
            <h2 className="text-lg font-semibold text-white">Cliente não cadastrada</h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-300/80">
              Salve o contato para acompanhar histórico de visitas, pacotes e preferências.
            </p>
            <p className="mt-2 inline-flex rounded-full bg-white/10 px-3 py-1 text-xs font-medium tabular-nums text-white/90">
              {hidePhones ? HIDDEN_PHONE_LABEL : displayPhoneBR(profile.phone)}
            </p>
          </div>

          <input type="hidden" name="conversationId" value={profile.conversationId} />

          <label className="grid gap-1 text-left text-xs text-slate-300">
            <span>Nome</span>
            <input
              name="name"
              required
              placeholder="Nome da cliente"
              className="w-full rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-sm text-white placeholder:text-white/40 focus:border-wine focus:outline-none"
            />
          </label>

          <label className="grid gap-1 text-left text-xs text-slate-300">
            <span>E-mail (opcional)</span>
            <input
              name="email"
              type="email"
              placeholder="cliente@email.com"
              className="w-full rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-sm text-white placeholder:text-white/40 focus:border-wine focus:outline-none"
            />
          </label>

          <label className="grid gap-1 text-left text-xs text-slate-300">
            <span>Anotações</span>
            <textarea
              name="notes"
              rows={3}
              placeholder="Preferências, alergias ou observações..."
              className="w-full rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-sm text-white placeholder:text-white/40 focus:border-wine focus:outline-none"
            />
          </label>

          <button
            type="submit"
            className="mt-1 inline-flex w-full items-center justify-center rounded-xl bg-wine px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-wine-deep"
          >
            Salvar cliente
          </button>
        </form>
      </div>
    );
  }

  const packagesSubtitle =
    insights.packagesRemaining > 0
      ? `restam ${insights.packagesRemaining} ${insights.packagesRemaining === 1 ? "atendimento" : "atendimentos"}`
      : insights.packagesBought > 0
        ? "nenhum atendimento restante"
        : "sem pacotes ativos";

  return (
    <div className="flex h-full flex-col gap-5 p-5 text-white">
      {/* Identity Header */}
      <div className="flex flex-col items-center pt-1 text-center">
        {insights.isTopClient && insights.vipLabel ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-gold-soft px-3.5 py-1 text-xs font-semibold text-wine-deep">
            <Gem size={12} className="shrink-0" />
            <span>{insights.vipLabel}</span>
          </span>
        ) : null}

        <h2 className="mt-2.5 max-w-full truncate text-[21px] font-semibold tracking-tight text-white">
          {client.name}
        </h2>

        <span className="mt-2 inline-flex items-center rounded-full bg-white/[0.11] px-3.5 py-1 text-xs font-medium text-white/90">
          Última visita: {insights.lastVisitLabel}
        </span>
      </div>

      {/* Key Metrics */}
      <div className="space-y-2.5">
        <div className="rounded-2xl border border-white/[0.06] bg-white/[0.07] px-4 py-3.5">
          <div className="text-xs font-medium text-slate-300/80">Pacotes</div>
          <div className="mt-0.5 text-[18px] font-bold leading-snug tabular-nums text-white">
            {insights.packagesBought} {insights.packagesBought === 1 ? "comprado" : "comprados"}
          </div>
          <div className="mt-0.5 text-xs font-medium tabular-nums text-gold-soft">{packagesSubtitle}</div>
        </div>

        <div className="rounded-2xl border border-white/[0.06] bg-white/[0.07] px-4 py-3.5">
          <div className="text-xs font-medium text-slate-300/80">Contas fechadas</div>
          <div className="mt-0.5 text-[19px] font-bold leading-snug tabular-nums text-white">
            {insights.closedComandasCount}
          </div>
        </div>

        <div className="rounded-2xl border border-white/[0.06] bg-white/[0.07] px-4 py-3.5">
          <div className="text-xs font-medium text-slate-300/80">Já gastou</div>
          <div className="mt-0.5 text-[19px] font-bold leading-snug tabular-nums text-white">
            {formatCompactBRL(insights.totalSpentCents)}
          </div>
        </div>
      </div>

      {/* Top Services */}
      <div>
        <h3 className="mb-2 px-1 text-[11px] font-semibold uppercase tracking-[0.09em] text-slate-400">
          Serviços que mais faz
        </h3>
        <div className="divide-y divide-white/[0.08] overflow-hidden rounded-2xl border border-white/[0.06] bg-white/[0.07]">
          {insights.topServices.length ? (
            insights.topServices.map((service) => (
              <div key={service.name} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                <span className="min-w-0 truncate font-semibold text-white">{service.name}</span>
                <span className="shrink-0 text-xs font-medium tabular-nums text-slate-300">{service.count}x</span>
              </div>
            ))
          ) : (
            <div className="px-4 py-3.5 text-xs text-slate-400">Nenhum serviço registrado ainda.</div>
          )}
        </div>
      </div>

      {/* Top Professionals */}
      <div>
        <h3 className="mb-2 px-1 text-[11px] font-semibold uppercase tracking-[0.09em] text-slate-400">
          Quem mais atende
        </h3>
        <div className="divide-y divide-white/[0.08] overflow-hidden rounded-2xl border border-white/[0.06] bg-white/[0.07]">
          {insights.topProfessionals.length ? (
            insights.topProfessionals.map((prof) => (
              <div key={prof.name} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                <span className="min-w-0 truncate font-semibold text-white">{prof.name}</span>
                <span className="shrink-0 text-xs font-medium tabular-nums text-slate-300">
                  {prof.visits} {prof.visits === 1 ? "visita" : "visitas"}
                </span>
              </div>
            ))
          ) : (
            <div className="px-4 py-3.5 text-xs text-slate-400">Nenhum atendimento registrado ainda.</div>
          )}
        </div>
      </div>

      {/* Optional Balances / Notes */}
      {client.creditCents > 0 || client.cashbackCents > 0 ? (
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-xl border border-white/[0.06] bg-white/[0.06] px-3 py-2">
            <div className="text-[11px] text-slate-300/80">Crédito</div>
            <div className="text-xs font-semibold tabular-nums text-white">{formatBRL(client.creditCents)}</div>
          </div>
          <div className="rounded-xl border border-white/[0.06] bg-white/[0.06] px-3 py-2">
            <div className="text-[11px] text-slate-300/80">Cashback</div>
            <div className="text-xs font-semibold tabular-nums text-white">{formatBRL(client.cashbackCents)}</div>
          </div>
        </div>
      ) : null}

      {client.notes ? (
        <div className="rounded-2xl border border-white/[0.06] bg-white/[0.06] px-4 py-3 text-xs leading-relaxed text-slate-200">
          <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">Observações</div>
          <p className="line-clamp-3">{client.notes}</p>
        </div>
      ) : null}

      {/* Full Profile Link */}
      <div className="mt-auto pt-1">
        <Link
          href={`/clientes/${client.id}`}
          className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-white/[0.11] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-white/[0.18]"
        >
          <span>Abrir ficha completa</span>
          <ArrowUpRight size={14} />
        </Link>
      </div>
    </div>
  );
}
