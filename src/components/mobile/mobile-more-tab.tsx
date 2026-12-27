"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Bot,
  Boxes,
  ChevronRight,
  ClipboardList,
  FileText,
  FolderOpen,
  Gem,
  Headphones,
  ListChecks,
  LogOut,
  Megaphone,
  Package,
  Percent,
  Scissors,
  Search,
  Settings,
  Sparkles,
  Target,
  Truck,
  UserPlus,
  Users,
  Wallet,
} from "lucide-react";
import type { MobileBootstrapPayload, MobileClientSummary } from "@/lib/mobile-api-server";
import type { MobileNativeModuleId } from "@/lib/mobile-app";
import { formatCompactBRL, type ClientChatInsights } from "@/lib/inbox-insights";
import { formatBRL } from "@/lib/money";
import { logoutAction } from "@/app/actions/auth";
import { MobileBottomSheet } from "@/components/mobile/mobile-sheet";
import { MobileModuleViewer } from "@/components/mobile/modules/mobile-module-viewer";
import { PWAInstallCard } from "@/components/mobile/pwa-install-banner";
import { PushOptInCard } from "@/components/push/push-opt-in-card";

type ClientDetailState = {
  client: {
    id: string;
    name: string;
    phone: string;
    email: string | null;
    district: string | null;
    city: string | null;
    notes: string | null;
    creditCents: number;
    cashbackCents: number;
  };
  insights: ClientChatInsights | null;
};

export function MobileMoreTab({
  data,
  activeModule,
  onSelectModule,
  onRefresh,
  onOpenNewClient,
  onToast,
}: {
  data: MobileBootstrapPayload;
  activeModule: MobileNativeModuleId | null;
  onSelectModule: (mod: MobileNativeModuleId | null) => void;
  onRefresh: () => Promise<void>;
  onOpenNewClient: () => void;
  onToast: (message: string) => void;
}) {
  const [clientsSheetOpen, setClientsSheetOpen] = useState(false);
  const [clientQuery, setClientQuery] = useState("");
  const [clientDetail, setClientDetail] = useState<ClientDetailState | null>(null);
  const [loadingClient, setLoadingClient] = useState(false);

  const filteredClients = useMemo(() => {
    const q = clientQuery.trim().toLowerCase();
    if (!q) return data.clients;
    return data.clients.filter((c) =>
      `${c.name} ${c.phone} ${c.district ?? ""} ${c.city ?? ""}`.toLowerCase().includes(q),
    );
  }, [clientQuery, data.clients]);

  async function openClientDetail(client: MobileClientSummary) {
    setLoadingClient(true);
    try {
      const res = await fetch(`/api/mobile/clients?id=${encodeURIComponent(client.id)}`, {
        cache: "no-store",
      });
      const json = (await res.json()) as {
        ok?: boolean;
        client?: ClientDetailState["client"];
        insights?: ClientChatInsights | null;
        error?: string;
      };
      if (!res.ok || !json.client) {
        onToast(json.error || "Não foi possível carregar o perfil da cliente.");
        return;
      }
      setClientDetail({ client: json.client, insights: json.insights ?? null });
    } catch {
      onToast("Falha de conexão ao abrir cliente.");
    } finally {
      setLoadingClient(false);
    }
  }

  const nativeModules = useMemo(() => {
    const list: {
      id: MobileNativeModuleId;
      label: string;
      icon: typeof Scissors;
      badge?: string;
    }[] = [];

    if (data.permissions.finance) {
      list.push({ id: "financeiro", label: "Financeiro", icon: Wallet });
    }
    if (data.permissions.inventory) {
      list.push({
        id: "estoque",
        label: "Estoque",
        icon: Boxes,
        badge: data.more.lowStockProducts.length > 0 ? String(data.more.lowStockProducts.length) : undefined,
      });
    }
    if (data.permissions.services) {
      list.push({ id: "servicos", label: "Serviços", icon: Scissors });
    }
    if (data.permissions.packages && data.modules.packages) {
      list.push({
        id: "pacotes",
        label: "Pacotes",
        icon: Package,
        badge: data.more.activePackagesCount > 0 ? String(data.more.activePackagesCount) : undefined,
      });
    }
    if (data.permissions.marketing) {
      list.push({
        id: "marketing",
        label: "Marketing",
        icon: Sparkles,
        badge: data.more.scheduledPostsCount > 0 ? String(data.more.scheduledPostsCount) : undefined,
      });
    }
    if (data.permissions.receptionist) {
      list.push({ id: "recepcionista", label: "Recepcionista", icon: Bot });
    }
    if (data.permissions.commissions) {
      list.push({ id: "comissoes", label: "Comissões", icon: Percent });
    }
    if (data.permissions.goals) {
      list.push({ id: "metas", label: "Metas", icon: Target });
    }
    if (data.permissions.promotions) {
      list.push({ id: "promocoes", label: "Promoções", icon: Megaphone });
    }
    if (data.permissions.team) {
      list.push({ id: "equipe", label: "Equipe", icon: Users });
    }
    if (data.permissions.anamnesis) {
      list.push({ id: "anamneses", label: "Anamneses", icon: ClipboardList });
    }
    if (data.permissions.checklists) {
      list.push({ id: "checklists", label: "Checklists", icon: ListChecks });
    }
    if (data.permissions.invoices) {
      list.push({ id: "notas", label: "Notas fiscais", icon: FileText });
    }
    if (data.permissions.suppliers) {
      list.push({ id: "fornecedores", label: "Fornecedores", icon: Truck });
    }
    if (data.permissions.docs) {
      list.push({ id: "documentacao", label: "Documentação", icon: FolderOpen });
    }
    if (data.permissions.support) {
      list.push({ id: "suporte", label: "Suporte", icon: Headphones });
    }
    if (data.permissions.settings) {
      list.push({ id: "configuracoes", label: "Ajustes", icon: Settings });
    }
    return list;
  }, [data]);

  if (activeModule) {
    return (
      <MobileModuleViewer
        key={activeModule}
        moduleId={activeModule}
        bootstrap={data}
        onBack={() => onSelectModule(null)}
        onRefreshBootstrap={onRefresh}
        onToast={onToast}
      />
    );
  }

  const monthBalance = data.more.financeMonthInCents - data.more.financeMonthOutCents;

  return (
    <div className="space-y-5 pb-4">
      {/* Clients directory quick launch card */}
      {data.permissions.clients ? (
        <section className="rounded-[24px] border border-line bg-paper p-4 shadow-xs">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gold-soft/80 text-wine-deep">
                <Users size={20} />
              </div>
              <div>
                <h2 className="text-sm font-bold text-ink">Clientes do salão</h2>
                <p className="text-xs text-ink-soft">
                  {data.clients.length} cadastro{data.clients.length === 1 ? "" : "s"} ativo
                  {data.clients.length === 1 ? "" : "s"}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {data.permissions.clientsCreate ? (
                <button
                  type="button"
                  onClick={onOpenNewClient}
                  aria-label="Nova cliente"
                  className="flex h-10 w-10 items-center justify-center rounded-xl bg-wine text-white transition active:scale-95"
                >
                  <UserPlus size={17} />
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => setClientsSheetOpen(true)}
                className="flex h-10 items-center gap-1 rounded-xl bg-sand px-3 text-xs font-bold text-ink transition active:scale-95"
              >
                Buscar
                <ChevronRight size={15} />
              </button>
            </div>
          </div>
        </section>
      ) : null}

      {/* Live Financial & Operational Pulse */}
      {data.permissions.finance ||
      data.permissions.commissions ||
      (data.permissions.packages && data.modules.packages) ? (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {data.permissions.finance ? (
            <section className="rounded-[24px] bg-[var(--brand-secondary,#0f172a)] p-4 text-white shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-300">Financeiro</span>
                <button
                  type="button"
                  onClick={() => onSelectModule("financeiro")}
                  className="min-h-[32px] px-1 text-xs font-semibold text-amber-200 hover:underline"
                >
                  Abrir módulo
                </button>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-3">
                <div className="rounded-2xl bg-white/10 p-3">
                  <p className="text-[11px] text-slate-300">Hoje (Entradas)</p>
                  <p className="mt-0.5 text-base font-bold tabular-nums text-emerald-300">
                    {formatBRL(data.more.financeTodayInCents)}
                  </p>
                  <p className="mt-0.5 text-[11px] tabular-nums text-slate-300">
                    Saídas: {formatBRL(data.more.financeTodayOutCents)}
                  </p>
                </div>
                <div className="rounded-2xl bg-white/10 p-3">
                  <p className="text-[11px] text-slate-300">Saldo do mês</p>
                  <p className="mt-0.5 text-base font-bold tabular-nums text-white">
                    {formatBRL(monthBalance)}
                  </p>
                  <p className="mt-0.5 text-[11px] tabular-nums text-slate-300">
                    Entradas: {formatBRL(data.more.financeMonthInCents)}
                  </p>
                </div>
              </div>
            </section>
          ) : null}

          {/* Operational counters */}
          {data.permissions.commissions || (data.permissions.packages && data.modules.packages) ? (
            <section
              className={`grid gap-3 ${
                data.permissions.commissions && data.permissions.packages && data.modules.packages
                  ? "grid-cols-2"
                  : "grid-cols-1"
              }`}
            >
              {data.permissions.commissions ? (
                <button
                  type="button"
                  onClick={() => onSelectModule("comissoes")}
                  className="rounded-2xl border border-line bg-paper p-4 text-left shadow-xs transition active:scale-[0.98]"
                >
                  <p className="text-[11px] font-semibold text-ink-soft">Comissões pendentes</p>
                  <p className="mt-1 text-lg font-bold tabular-nums text-ink">
                    {formatBRL(data.more.pendingCommissionsCents)}
                  </p>
                </button>
              ) : null}
              {data.permissions.packages && data.modules.packages ? (
                <button
                  type="button"
                  onClick={() => onSelectModule("pacotes")}
                  className="rounded-2xl border border-line bg-paper p-4 text-left shadow-xs transition active:scale-[0.98]"
                >
                  <p className="text-[11px] font-semibold text-ink-soft">Pacotes ativos</p>
                  <p className="mt-1 text-lg font-bold tabular-nums text-ink">
                    {data.more.activePackagesCount}
                  </p>
                </button>
              ) : null}
            </section>
          ) : null}
        </div>
      ) : null}

      {/* Low Stock Alert Card */}
      {data.permissions.inventory && data.more.lowStockProducts.length > 0 ? (
        <section className="rounded-[24px] border border-amber-200 bg-amber-50/80 p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-amber-900">
              <AlertTriangle size={17} />
              <h3 className="text-sm font-bold">
                Produtos com estoque baixo ({data.more.lowStockProducts.length})
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onSelectModule("estoque")}
              className="min-h-[32px] px-1 text-xs font-bold text-amber-900 underline"
            >
              Repor
            </button>
          </div>
          <div className="mt-2.5 space-y-1.5">
            {data.more.lowStockProducts.slice(0, 4).map((prod) => (
              <div
                key={prod.id}
                className="flex items-center justify-between rounded-xl bg-white/80 px-3 py-2 text-xs text-ink"
              >
                <span className="truncate font-semibold">{prod.name}</span>
                <span className="shrink-0 font-bold tabular-nums text-amber-800">
                  {prod.stock} {prod.unit} (mín. {prod.minStock})
                </span>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {/* Native Modules Grid */}
      <section>
        <div className="mb-2.5 flex items-center justify-between">
          <h2 className="text-sm font-bold text-ink">Módulos do salão</h2>
          <span className="text-[11px] font-medium text-ink-soft">Tudo nativo no app</span>
        </div>
        <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 lg:grid-cols-6">
          {nativeModules.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectModule(item.id)}
                className="relative flex min-h-[88px] flex-col items-center justify-center gap-2 rounded-2xl border border-line bg-paper p-3 text-center shadow-xs transition hover:border-wine/40 active:scale-[0.97]"
              >
                {item.badge ? (
                  <span className="absolute right-2 top-2 rounded-full bg-wine px-1.5 py-0.5 text-[10px] font-bold text-white tabular-nums">
                    {item.badge}
                  </span>
                ) : null}
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gold-soft/75 text-wine-deep">
                  <Icon size={19} />
                </div>
                <span className="text-xs font-semibold text-ink">{item.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Push Notifications, Install PWA & Account Actions */}
      <section className="space-y-2.5">
        <PushOptInCard compact onToast={onToast} />
        <PWAInstallCard compact />

        <form action={logoutAction}>
          <button
            type="submit"
            className="flex min-h-[52px] w-full items-center justify-between rounded-2xl border border-rose-200 bg-rose-50/75 px-4 text-sm font-semibold text-rose-700 transition active:scale-[0.99]"
          >
            <span className="flex items-center gap-3">
              <LogOut size={17} />
              Sair da conta ({data.user.email})
            </span>
            <ChevronRight size={16} />
          </button>
        </form>
      </section>

      {/* Searchable Clients Directory Sheet */}
      <MobileBottomSheet
        open={clientsSheetOpen}
        onClose={() => setClientsSheetOpen(false)}
        title="Clientes"
        subtitle={`${data.clients.length} cadastros`}
      >
        <div className="space-y-3">
          <div className="relative">
            <Search
              size={16}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-soft"
            />
            <input
              type="search"
              value={clientQuery}
              onChange={(e) => setClientQuery(e.target.value)}
              placeholder="Nome, telefone ou bairro..."
              className="h-12 w-full rounded-2xl border border-line bg-sand/55 pl-10 pr-4 text-sm text-ink focus:border-wine focus:bg-paper focus:outline-none"
            />
          </div>

          <div className="space-y-2">
            {filteredClients.slice(0, 40).map((client) => (
              <button
                key={client.id}
                type="button"
                disabled={loadingClient}
                onClick={() => void openClientDetail(client)}
                className="flex min-h-[64px] w-full items-center justify-between gap-3 rounded-2xl border border-line bg-paper px-3.5 py-2.5 text-left transition active:scale-[0.99]"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-sm font-bold text-ink">{client.name}</span>
                    {client.isTopClient && client.vipLabel ? (
                      <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-gold-soft/80 px-2 py-0.5 text-[10px] font-bold text-wine-deep">
                        <Gem size={10} />
                        {client.vipLabel}
                      </span>
                    ) : null}
                  </div>
                  <p className="truncate text-xs text-ink-soft">
                    {[client.phone, client.district || client.city].filter(Boolean).join(" · ")}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <div className="text-xs font-bold tabular-nums text-ink">
                    {formatCompactBRL(client.totalSpentCents)}
                  </div>
                  <div className="text-[10px] text-ink-soft">
                    {client.closedComandasCount} visita{client.closedComandasCount === 1 ? "" : "s"}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </MobileBottomSheet>

      {/* Dark Client Intelligence Sheet */}
      <MobileBottomSheet
        open={Boolean(clientDetail)}
        onClose={() => setClientDetail(null)}
        title={clientDetail?.client.name ?? "Cliente"}
        subtitle={
          clientDetail?.insights
            ? `Última visita: ${clientDetail.insights.lastVisitLabel}`
            : clientDetail?.client.phone
        }
        dark
      >
        {clientDetail ? (
          <div className="space-y-3.5">
            {clientDetail.insights?.isTopClient && clientDetail.insights.vipLabel ? (
              <div className="flex justify-center">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-gold-soft px-3.5 py-1 text-xs font-bold text-wine-deep">
                  <Gem size={13} />
                  {clientDetail.insights.vipLabel}
                </span>
              </div>
            ) : null}

            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-2xl bg-white/10 p-3">
                <p className="text-[10px] text-slate-300">Contas</p>
                <p className="mt-1 text-base font-bold tabular-nums text-white">
                  {clientDetail.insights?.closedComandasCount ?? 0}
                </p>
              </div>
              <div className="rounded-2xl bg-white/10 p-3">
                <p className="text-[10px] text-slate-300">Já gastou</p>
                <p className="mt-1 text-base font-bold tabular-nums text-white">
                  {formatCompactBRL(clientDetail.insights?.totalSpentCents ?? 0)}
                </p>
              </div>
              <div className="rounded-2xl bg-white/10 p-3">
                <p className="text-[10px] text-slate-300">Cashback</p>
                <p className="mt-1 text-base font-bold tabular-nums text-amber-200">
                  {formatBRL(clientDetail.client.cashbackCents)}
                </p>
              </div>
            </div>

            {clientDetail.insights && clientDetail.insights.topServices.length > 0 ? (
              <div>
                <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-300">
                  Serviços que mais faz
                </p>
                <div className="divide-y divide-white/10 rounded-2xl bg-white/10">
                  {clientDetail.insights.topServices.map((srv) => (
                    <div key={srv.name} className="flex items-center justify-between px-4 py-2.5 text-sm">
                      <span className="font-semibold text-white">{srv.name}</span>
                      <span className="tabular-nums text-slate-300">{srv.count}x</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            <button
              type="button"
              onClick={() => setClientDetail(null)}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-wine text-sm font-bold text-white"
            >
              Fechar ficha
            </button>
          </div>
        ) : null}
      </MobileBottomSheet>
    </div>
  );
}
