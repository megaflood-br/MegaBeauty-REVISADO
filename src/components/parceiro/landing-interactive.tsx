"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bell,
  Boxes,
  CalendarDays,
  Check,
  ClipboardList,
  Coins,
  FileText,
  FolderOpen,
  Headphones,
  Landmark,
  LayoutDashboard,
  Megaphone,
  MessageCircle,
  Percent,
  Receipt,
  Scissors,
  Settings,
  Sparkles,
  Tag,
  Target,
  Truck,
  UserCog,
  Users,
  UsersRound,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { LANDING_CATALOG, type LandingCatalogIcon } from "@/lib/landing-catalog";

const ICONS: Record<LandingCatalogIcon, LucideIcon> = {
  agenda: CalendarDays,
  atendimento: MessageCircle,
  comandas: Receipt,
  clientes: Users,
  anamnese: ClipboardList,
  equipe: UsersRound,
  usuarios: UserCog,
  servicos: Scissors,
  estoque: Boxes,
  fornecedores: Truck,
  promocoes: Tag,
  cadastros: Landmark,
  painel: LayoutDashboard,
  financeiro: Wallet,
  comissoes: Percent,
  metas: Target,
  notas: FileText,
  cashback: Coins,
  marketing: Megaphone,
  documentacao: FolderOpen,
  ia: Sparkles,
  avisos: Bell,
  suporte: Headphones,
  config: Settings,
};

type GroupId = "atendimento" | "operacao" | "gestao" | "crescimento";

const PREVIEW_DAYS = {
  hoje: {
    label: "Hoje",
    occupancy: "88%",
    rows: [
      { time: "09:00", pro: "Camila", service: "Coloração + Escova", client: "Juliana M.", status: "Confirmado" },
      { time: "10:30", pro: "Rafaela", service: "Limpeza de Pele", client: "Fernanda S.", status: "Lembrete enviado" },
      { time: "11:15", pro: "Bruno", service: "Corte + Barba", client: "Lucas P.", status: "Agendado online" },
      { time: "14:00", pro: "Camila", service: "Hidratação Profunda", client: "Patrícia R.", status: "Confirmado" },
    ],
  },
  amanha: {
    label: "Amanhã",
    occupancy: "76%",
    rows: [
      { time: "09:30", pro: "Rafaela", service: "Design de Sobrancelha", client: "Amanda L.", status: "Agendado online" },
      { time: "10:00", pro: "Camila", service: "Mechas + Tratamento", client: "Beatriz C.", status: "Confirmado" },
      { time: "13:30", pro: "Bruno", service: "Corte Social", client: "Thiago V.", status: "Lembrete 24h" },
      { time: "15:00", pro: "Camila", service: "Escova Modelada", client: "Mariana G.", status: "Encaixe livre" },
    ],
  },
} as const;

function TabPreviewPanel({ activeId }: { activeId: GroupId }) {
  const [day, setDay] = useState<"hoje" | "amanha">("hoje");

  if (activeId === "atendimento") {
    const current = PREVIEW_DAYS[day];
    return (
      <div className="rounded-2xl border border-line bg-paper p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3 border-b border-line pb-4">
          <div>
            <p className="text-xs font-medium text-ink-soft">Agenda e WhatsApp integrados</p>
            <p className="mt-0.5 font-display text-lg text-ink">Ocupação do dia: <span className="tabular-nums text-wine">{current.occupancy}</span></p>
          </div>
          <div className="flex items-center gap-1 rounded-lg bg-cream p-1">
            {(["hoje", "amanha"] as const).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setDay(key)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                  day === key ? "bg-paper text-ink shadow-xs" : "text-ink-soft hover:text-ink"
                }`}
              >
                {PREVIEW_DAYS[key].label}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-4 divide-y divide-line">
          {current.rows.map((row) => (
            <div key={`${row.time}-${row.pro}`} className="flex items-center justify-between gap-3 py-3 text-sm">
              <div className="flex min-w-0 items-baseline gap-3">
                <span className="w-12 shrink-0 font-mono text-xs font-semibold tabular-nums text-ink">{row.time}</span>
                <div className="min-w-0">
                  <p className="truncate font-medium text-ink">{row.service}</p>
                  <p className="truncate text-xs text-ink-soft">
                    {row.client} · {row.pro}
                  </p>
                </div>
              </div>
              <span className="shrink-0 text-xs font-medium text-success">{row.status}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (activeId === "operacao") {
    return (
      <div className="rounded-2xl border border-line bg-paper p-5 sm:p-6">
        <div className="border-b border-line pb-4">
          <p className="text-xs font-medium text-ink-soft">Baixa automática no fechamento da comanda</p>
          <p className="mt-0.5 font-display text-lg text-ink">Estoque e comissões sem planilha</p>
        </div>
        <div className="mt-4 divide-y divide-line text-sm">
          {[
            { item: "Máscara Reconstrução 1kg", detail: "Baixa automática · Restam 2 un", note: "Repor", tone: "text-warn" },
            { item: "Oxidante 20vol 900ml", detail: "Consumo vinculado à coloração", note: "8 un ok", tone: "text-success" },
            { item: "Comissão Camila (40%)", detail: "Calculada ao fechar comanda #418", note: "R$ 112,00", tone: "text-ink tabular-nums" },
            { item: "Promoção Terça da Beleza", detail: "15% OFF aplicado na agenda online", note: "Ativa", tone: "text-wine" },
          ].map((row) => (
            <div key={row.item} className="flex items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="truncate font-medium text-ink">{row.item}</p>
                <p className="truncate text-xs text-ink-soft">{row.detail}</p>
              </div>
              <span className={`shrink-0 text-xs font-semibold ${row.tone}`}>{row.note}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (activeId === "gestao") {
    return (
      <div className="rounded-2xl border border-line bg-paper p-5 sm:p-6">
        <div className="border-b border-line pb-4">
          <p className="text-xs font-medium text-ink-soft">Visão do dono em tempo real</p>
          <p className="mt-0.5 font-display text-lg text-ink">Resumo financeiro do dia</p>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-4">
          <div className="border-b border-line pb-4">
            <p className="text-xs text-ink-soft">Faturamento hoje</p>
            <p className="mt-1 font-display text-2xl tabular-nums text-ink">R$ 4.860</p>
          </div>
          <div className="border-b border-line pb-4">
            <p className="text-xs text-ink-soft">Ticket médio</p>
            <p className="mt-1 font-display text-2xl tabular-nums text-ink">R$ 168</p>
          </div>
          <div>
            <p className="text-xs text-ink-soft">Meta mensal</p>
            <p className="mt-1 font-display text-xl tabular-nums text-success">84% atingida</p>
          </div>
          <div>
            <p className="text-xs text-ink-soft">Notas emitidas</p>
            <p className="mt-1 font-display text-xl tabular-nums text-ink">29 NFS-e</p>
          </div>
        </div>
        <p className="mt-5 border-t border-line pt-4 text-xs text-ink-soft">
          Comandas fechadas alimentam caixa, comissões, contas a receber e notas fiscais automaticamente.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-line bg-paper p-5 sm:p-6">
      <div className="border-b border-line pb-4">
        <p className="text-xs font-medium text-ink-soft">Motor de recorrência no WhatsApp</p>
        <p className="mt-0.5 font-display text-lg text-ink">Clientes que voltam sem esforço manual</p>
      </div>
      <div className="mt-4 divide-y divide-line text-sm">
        {[
          { campaign: "Retorno 30 dias · Coloração", metric: "18 agendamentos", note: "Automática" },
          { campaign: "Aniversariantes da semana", metric: "12 cupons usados", note: "WhatsApp" },
          { campaign: "Horário ocioso · Terça manhã", metric: "9 encaixes preenchidos", note: "Cashback 2x" },
          { campaign: "Assistente IA operacional", metric: "Resposta em segundos", note: "No painel" },
        ].map((row) => (
          <div key={row.campaign} className="flex items-center justify-between gap-3 py-3">
            <div className="min-w-0">
              <p className="truncate font-medium text-ink">{row.campaign}</p>
              <p className="truncate text-xs text-ink-soft">{row.note}</p>
            </div>
            <span className="shrink-0 text-xs font-semibold tabular-nums text-wine">{row.metric}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function LandingModuleExplorer({
  brand,
  signupHref,
  cta,
}: {
  brand: string;
  signupHref: string;
  cta: string;
}) {
  const [activeId, setActiveId] = useState<GroupId>("atendimento");
  const activeGroup = LANDING_CATALOG.find((g) => g.id === activeId) ?? LANDING_CATALOG[0];

  return (
    <section id="funcionalidades" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-16 sm:px-6 sm:py-24">
      <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-wine">Plataforma completa</p>
          <h2 className="mt-3 font-display text-3xl leading-[1.08] text-balance text-ink sm:text-4xl">
            Tudo que o salão precisa, conectado do agendamento ao caixa.
          </h2>
          <p className="mt-3 text-base leading-relaxed text-ink-soft">
            Escolha uma área abaixo para explorar como o {brand} organiza cada parte da rotina sem depender de planilhas ou celular pessoal.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Áreas do sistema"
          className="inline-flex flex-wrap gap-1 self-start rounded-xl border border-line bg-paper p-1"
        >
          {LANDING_CATALOG.map((group) => {
            const selected = group.id === activeGroup.id;
            return (
              <button
                key={group.id}
                role="tab"
                type="button"
                aria-selected={selected}
                onClick={() => setActiveId(group.id as GroupId)}
                className={`rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition-colors sm:text-sm ${
                  selected
                    ? "bg-ink text-white"
                    : "text-ink-soft hover:bg-cream hover:text-ink"
                }`}
              >
                {group.title}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-10 grid items-start gap-8 lg:grid-cols-[0.95fr_1.05fr]">
        <div className="space-y-6">
          <div>
            <h3 className="font-display text-2xl text-ink">{activeGroup.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-soft">{activeGroup.text}</p>
          </div>

          <TabPreviewPanel activeId={activeGroup.id as GroupId} />

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line pt-5">
            <p className="text-sm text-ink-soft">
              {activeGroup.items.length} módulos integrados em {activeGroup.title.toLowerCase()}.
            </p>
            <Link
              href={signupHref}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-wine transition-opacity hover:opacity-80"
            >
              {cta}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {activeGroup.items.map((item, idx) => {
            const Icon = ICONS[item.icon];
            const spanFull = idx === 0 && activeGroup.items.length % 2 === 1;
            return (
              <article
                key={item.title}
                className={`rounded-2xl border border-line bg-paper p-5 transition-colors hover:border-ink/25 ${
                  spanFull ? "sm:col-span-2" : ""
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-xs font-semibold tabular-nums text-ink-soft">
                    {String(idx + 1).padStart(2, "0")}
                  </span>
                  <Icon className="h-4 w-4 text-wine" aria-hidden="true" />
                </div>
                <h4 className="mt-3 font-display text-lg text-ink">{item.title}</h4>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">{item.text}</p>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function formatBRLWhole(value: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    maximumFractionDigits: 0,
  }).format(Math.round(value));
}

export function LandingRoiSimulator({
  brand,
  signupHref,
  cta,
}: {
  brand: string;
  signupHref: string;
  cta: string;
}) {
  const [pros, setPros] = useState(5);
  const [ticket, setTicket] = useState(150);
  const [missedPerWeek, setMissedPerWeek] = useState(7);

  // Conservative salon benchmark: ~55% of missed/idle weekly slots recovered via automated WhatsApp reminders + 24h link,
  // plus ~2 extra returning visits per professional/month from retention campaigns.
  const recoveredMonthly = missedPerWeek * 0.55 * ticket * 4.3 + pros * 2 * ticket;
  const yearlyImpact = recoveredMonthly * 12;
  const savedHoursPerMonth = Math.round(pros * 5.5 + missedPerWeek * 0.6);

  return (
    <section id="simulador" className="border-y border-line bg-paper py-16 sm:py-24 scroll-mt-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid items-stretch gap-8 lg:grid-cols-[1.05fr_0.95fr]">
          <div className="flex flex-col justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-wine">Simulador de impacto</p>
              <h2 className="mt-3 font-display text-3xl leading-[1.08] text-balance text-ink sm:text-4xl">
                Quanto faturamento seu salão perde hoje em faltas e horários vazios?
              </h2>
              <p className="mt-3 max-w-xl text-base leading-relaxed text-ink-soft">
                Ajuste os números da sua casa para estimar o ganho mensal ao ativar lembretes automáticos no WhatsApp, agendamento 24h e retorno recorrente no {brand}.
              </p>
            </div>

            <div className="mt-8 space-y-6">
              <div>
                <div className="flex items-center justify-between text-sm">
                  <label htmlFor="sim-pros" className="font-medium text-ink">
                    Profissionais na equipe
                  </label>
                  <span className="font-mono text-sm font-semibold tabular-nums text-ink">{pros} profissionais</span>
                </div>
                <input
                  id="sim-pros"
                  type="range"
                  min={1}
                  max={20}
                  value={pros}
                  onChange={(e) => setPros(Number(e.target.value))}
                  className="mt-2.5 h-2 w-full cursor-pointer accent-wine"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-sm">
                  <label htmlFor="sim-ticket" className="font-medium text-ink">
                    Ticket médio por atendimento
                  </label>
                  <span className="font-mono text-sm font-semibold tabular-nums text-ink">{formatBRLWhole(ticket)}</span>
                </div>
                <input
                  id="sim-ticket"
                  type="range"
                  min={60}
                  max={450}
                  step={10}
                  value={ticket}
                  onChange={(e) => setTicket(Number(e.target.value))}
                  className="mt-2.5 h-2 w-full cursor-pointer accent-wine"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-sm">
                  <label htmlFor="sim-missed" className="font-medium text-ink">
                    Faltas e encaixes perdidos por semana
                  </label>
                  <span className="font-mono text-sm font-semibold tabular-nums text-ink">
                    {missedPerWeek} horários/sem
                  </span>
                </div>
                <input
                  id="sim-missed"
                  type="range"
                  min={2}
                  max={25}
                  value={missedPerWeek}
                  onChange={(e) => setMissedPerWeek(Number(e.target.value))}
                  className="mt-2.5 h-2 w-full cursor-pointer accent-wine"
                />
              </div>
            </div>
          </div>

          <div className="relative flex flex-col justify-between overflow-hidden rounded-2xl bg-[#060913] p-7 text-white sm:p-9">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_85%_15%,color-mix(in_srgb,var(--wine)_28%,transparent),transparent_58%)]"
            />
            <div className="relative z-10">
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-white/60">
                Estimativa mensal de recuperação
              </p>
              <p className="mt-3 font-display text-4xl font-bold tracking-[-0.03em] tabular-nums text-white sm:text-5xl">
                +{formatBRLWhole(recoveredMonthly)}
                <span className="text-lg font-medium text-white/60">/mês</span>
              </p>
              <p className="mt-2 text-sm text-slate-300">
                Potencial anual de{" "}
                <strong className="font-semibold tabular-nums text-white">{formatBRLWhole(yearlyImpact)}</strong>{" "}
                preenchendo cadeiras ociosas e reduzindo no-shows.
              </p>

              <dl className="mt-7 grid grid-cols-2 gap-4 border-t border-white/12 pt-6">
                <div>
                  <dt className="text-xs text-slate-400">Tempo salvo na recepção</dt>
                  <dd className="mt-1 font-display text-2xl tabular-nums text-white">{savedHoursPerMonth}h/mês</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-400">Implantação</dt>
                  <dd className="mt-1 font-display text-2xl text-white">No mesmo dia</dd>
                </div>
              </dl>

              <ul className="mt-6 space-y-2.5 border-t border-white/12 pt-6 text-sm text-slate-300">
                {[
                  "Lembrete automático 24h antes no WhatsApp do salão",
                  "Link de agendamento online aberto fora do horário comercial",
                  "Campanhas de retorno para clientes que passaram do prazo",
                ].map((line) => (
                  <li key={line} className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-wine" aria-hidden="true" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="relative z-10 mt-8">
              <Link
                href={signupHref}
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-wine px-6 text-sm font-semibold text-white transition-colors hover:bg-wine-deep"
              >
                {cta}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <p className="mt-3 text-center text-xs text-slate-400">
                Estimativa ilustrativa com base em redução de faltas e recorrência ativa.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
