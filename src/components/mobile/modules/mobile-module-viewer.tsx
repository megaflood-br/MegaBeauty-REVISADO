"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, RefreshCw } from "lucide-react";
import type { MobileBootstrapPayload } from "@/lib/mobile-api-server";
import type { MobileNativeModuleId } from "@/lib/mobile-app";
import {
  MobileFinanceModule,
  MobilePackagesModule,
  MobileServicesModule,
  MobileStockModule,
  type MobileFinancePayload,
  type MobilePackagesPayload,
  type MobileServicesPayload,
  type MobileStockPayload,
} from "@/components/mobile/modules/mobile-ops-modules";
import {
  MobileCommissionsModule,
  MobileGoalsModule,
  MobileMarketingModule,
  MobilePromotionsModule,
  MobileReceptionistModule,
  type MobileCommissionsPayload,
  type MobileGoalsPayload,
  type MobileMarketingPayload,
  type MobilePromotionsPayload,
  type MobileReceptionistPayload,
} from "@/components/mobile/modules/mobile-growth-modules";
import {
  MobileAnamnesisModule,
  MobileDocsModule,
  MobileInvoicesModule,
  MobileSettingsModule,
  MobileSuppliersModule,
  MobileSupportModule,
  MobileTeamModule,
  type MobileAnamnesisPayload,
  type MobileDocsPayload,
  type MobileInvoicesPayload,
  type MobileSettingsPayload,
  type MobileSuppliersPayload,
  type MobileSupportPayload,
  type MobileTeamPayload,
} from "@/components/mobile/modules/mobile-admin-modules";
import {
  MobileChecklistsModule,
  type MobileChecklistsPayload,
} from "@/components/mobile/modules/mobile-checklists-module";

export const MOBILE_MODULE_META: Record<
  MobileNativeModuleId,
  { title: string; subtitle: string }
> = {
  financeiro: { title: "Financeiro", subtitle: "Entradas, saídas e fluxo de caixa" },
  estoque: { title: "Estoque", subtitle: "Produtos, alertas e movimentações" },
  servicos: { title: "Serviços", subtitle: "Catálogo, duração e preços" },
  pacotes: { title: "Pacotes", subtitle: "Vendas e baixa de sessões" },
  comissoes: { title: "Comissões", subtitle: "Valores pendentes e pagamentos" },
  metas: { title: "Metas", subtitle: "Acompanhamento mensal da equipe" },
  marketing: { title: "Marketing & Planner", subtitle: "Postagens agendadas e Instagram" },
  recepcionista: { title: "Recepcionista IA", subtitle: "Atendimento automático no WhatsApp" },
  promocoes: { title: "Promoções", subtitle: "Descontos ativos e campanhas" },
  equipe: { title: "Equipe", subtitle: "Profissionais, horários e comissões" },
  anamneses: { title: "Anamneses", subtitle: "Fichas preenchidas e convites" },
  checklists: { title: "Checklists", subtitle: "Rotinas vinculadas às profissionais" },
  notas: { title: "Notas Fiscais", subtitle: "NFS-e e NFC-e emitidas" },
  fornecedores: { title: "Fornecedores", subtitle: "Pedidos e códigos de retirada" },
  documentacao: { title: "Documentação & POPs", subtitle: "Procedimentos e documentos" },
  suporte: { title: "Suporte", subtitle: "Chamados e mensagens" },
  configuracoes: { title: "Configurações", subtitle: "Dados do salão e cashback" },
};

export function MobileModuleViewer({
  moduleId,
  bootstrap,
  onBack,
  onRefreshBootstrap,
  onToast,
}: {
  moduleId: MobileNativeModuleId;
  bootstrap: MobileBootstrapPayload;
  onBack: () => void;
  onRefreshBootstrap: () => Promise<void>;
  onToast: (msg: string) => void;
}) {
  const [payload, setPayload] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);
  const [reloading, setReloading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const meta = MOBILE_MODULE_META[moduleId];

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/mobile/module?name=${encodeURIComponent(moduleId)}`, { cache: "no-store" })
      .then(async (res) => {
        const json = (await res.json()) as Record<string, unknown> & { error?: string };
        if (cancelled) return;
        if (!res.ok) {
          setError(json.error || "Não foi possível carregar este módulo.");
          setPayload(null);
        } else {
          setError(null);
          setPayload(json);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError("Sem conexão para abrir este módulo agora.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [moduleId]);

  const reload = useCallback(async () => {
    setReloading(true);
    try {
      const res = await fetch(`/api/mobile/module?name=${encodeURIComponent(moduleId)}`, {
        cache: "no-store",
      });
      const json = (await res.json()) as Record<string, unknown> & { error?: string };
      if (!res.ok) {
        setError(json.error || "Não foi possível atualizar este módulo.");
      } else {
        setError(null);
        setPayload(json);
      }
      await onRefreshBootstrap();
    } catch {
      onToast("Falha de conexão ao atualizar.");
    } finally {
      setReloading(false);
    }
  }, [moduleId, onRefreshBootstrap, onToast]);

  return (
    <div className="space-y-4">
      {/* Native Sub-Screen Navigation Header */}
      <div className="flex items-center justify-between gap-2 rounded-2xl border border-line bg-paper px-2.5 py-2 shadow-xs">
        <button
          type="button"
          onClick={onBack}
          className="flex min-h-[42px] items-center gap-1.5 rounded-xl px-2.5 text-xs font-bold text-wine transition hover:bg-sand active:scale-95"
        >
          <ArrowLeft size={17} />
          Voltar
        </button>

        <div className="min-w-0 flex-1 text-center">
          <h2 className="truncate text-sm font-bold text-ink">{meta.title}</h2>
          <p className="truncate text-[11px] text-ink-soft">{meta.subtitle}</p>
        </div>

        <button
          type="button"
          onClick={() => void reload()}
          disabled={reloading || loading}
          aria-label="Atualizar módulo"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-ink-soft transition hover:bg-sand hover:text-ink active:scale-95"
        >
          <RefreshCw size={16} className={reloading ? "animate-spin text-wine" : ""} />
        </button>
      </div>

      {/* Loading Skeleton */}
      {loading ? (
        <div className="space-y-3">
          <div className="h-28 animate-pulse rounded-[24px] bg-sand/85" />
          <div className="h-20 animate-pulse rounded-2xl bg-sand/70" />
          <div className="h-20 animate-pulse rounded-2xl bg-sand/70" />
        </div>
      ) : error || !payload ? (
        <div className="rounded-[24px] border border-line bg-paper p-6 text-center shadow-xs">
          <p className="text-sm font-bold text-ink">{error || "Módulo indisponível."}</p>
          <button
            type="button"
            onClick={() => void reload()}
            className="mt-4 inline-flex min-h-[44px] items-center justify-center rounded-2xl bg-wine px-5 text-xs font-bold text-white"
          >
            Tentar novamente
          </button>
        </div>
      ) : (
        <>
          {moduleId === "financeiro" ? (
            <MobileFinanceModule
              payload={payload as unknown as MobileFinancePayload}
              bootstrap={bootstrap}
              onReload={reload}
              onToast={onToast}
            />
          ) : null}

          {moduleId === "estoque" ? (
            <MobileStockModule
              payload={payload as unknown as MobileStockPayload}
              onReload={reload}
              onToast={onToast}
            />
          ) : null}

          {moduleId === "servicos" ? (
            <MobileServicesModule
              payload={payload as unknown as MobileServicesPayload}
              onReload={reload}
              onToast={onToast}
            />
          ) : null}

          {moduleId === "pacotes" ? (
            <MobilePackagesModule
              payload={payload as unknown as MobilePackagesPayload}
              bootstrap={bootstrap}
              onReload={reload}
              onToast={onToast}
            />
          ) : null}

          {moduleId === "comissoes" ? (
            <MobileCommissionsModule
              payload={payload as unknown as MobileCommissionsPayload}
              onReload={reload}
              onToast={onToast}
            />
          ) : null}

          {moduleId === "metas" ? (
            <MobileGoalsModule
              payload={payload as unknown as MobileGoalsPayload}
              bootstrap={bootstrap}
              onReload={reload}
              onToast={onToast}
            />
          ) : null}

          {moduleId === "marketing" ? (
            <MobileMarketingModule
              payload={payload as unknown as MobileMarketingPayload}
              onReload={reload}
              onToast={onToast}
            />
          ) : null}

          {moduleId === "recepcionista" ? (
            <MobileReceptionistModule
              payload={payload as unknown as MobileReceptionistPayload}
              onReload={reload}
              onToast={onToast}
            />
          ) : null}

          {moduleId === "promocoes" ? (
            <MobilePromotionsModule
              payload={payload as unknown as MobilePromotionsPayload}
              bootstrap={bootstrap}
              onReload={reload}
              onToast={onToast}
            />
          ) : null}

          {moduleId === "equipe" ? (
            <MobileTeamModule
              payload={payload as unknown as MobileTeamPayload}
              onReload={reload}
              onToast={onToast}
            />
          ) : null}

          {moduleId === "anamneses" ? (
            <MobileAnamnesisModule
              payload={payload as unknown as MobileAnamnesisPayload}
              bootstrap={bootstrap}
              onReload={reload}
              onToast={onToast}
            />
          ) : null}

          {moduleId === "checklists" ? (
            <MobileChecklistsModule
              payload={payload as unknown as MobileChecklistsPayload}
              onReload={reload}
              onToast={onToast}
            />
          ) : null}

          {moduleId === "notas" ? (
            <MobileInvoicesModule payload={payload as unknown as MobileInvoicesPayload} />
          ) : null}

          {moduleId === "fornecedores" ? (
            <MobileSuppliersModule payload={payload as unknown as MobileSuppliersPayload} />
          ) : null}

          {moduleId === "documentacao" ? (
            <MobileDocsModule payload={payload as unknown as MobileDocsPayload} />
          ) : null}

          {moduleId === "suporte" ? (
            <MobileSupportModule
              payload={payload as unknown as MobileSupportPayload}
              onReload={reload}
              onToast={onToast}
            />
          ) : null}

          {moduleId === "configuracoes" ? (
            <MobileSettingsModule
              payload={payload as unknown as MobileSettingsPayload}
              onReload={reload}
              onToast={onToast}
            />
          ) : null}
        </>
      )}
    </div>
  );
}
