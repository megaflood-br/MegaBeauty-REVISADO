"use client";

import { useMemo, useState } from "react";
import { HelpCircle, Plus, Search, Trash2, X } from "lucide-react";
import {
  ASSISTANT_BASIS_OPTIONS,
  ASSISTANT_DISCOUNT_FROM_OPTIONS,
  clampCommissionValueCents,
  type AssistantBasis,
  type AssistantDiscountFrom,
  type CommissionValueType,
} from "@/lib/commissions";
import { parseBRLToCents } from "@/lib/money";
import { cn } from "@/lib/utils";
import type {
  ProfessionalCommissionRuleFormValue,
  TeamCatalogProduct,
  TeamCatalogService,
} from "@/components/equipe/types";

export type EditableCommissionRule = ProfessionalCommissionRuleFormValue & {
  clientKey: string;
};

function formatDecimalBR(cents: number) {
  return (Math.max(0, cents) / 100).toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function itemOptionValue(itemType: "SERVICE" | "PRODUCT", serviceId: string | null, productId: string | null) {
  if (itemType === "PRODUCT" && productId) return `PRODUCT:${productId}`;
  if (itemType === "SERVICE" && serviceId) return `SERVICE:${serviceId}`;
  return "";
}

function parseItemOptionValue(raw: string): {
  itemType: "SERVICE" | "PRODUCT";
  serviceId: string | null;
  productId: string | null;
} | null {
  if (raw.startsWith("SERVICE:")) {
    const id = raw.slice("SERVICE:".length);
    return id ? { itemType: "SERVICE", serviceId: id, productId: null } : null;
  }
  if (raw.startsWith("PRODUCT:")) {
    const id = raw.slice("PRODUCT:".length);
    return id ? { itemType: "PRODUCT", serviceId: null, productId: id } : null;
  }
  return null;
}

function CommissionAmountInput({
  type,
  valueCents,
  onChangeCents,
  ariaLabel,
}: {
  type: CommissionValueType;
  valueCents: number;
  onChangeCents: (nextCents: number) => void;
  ariaLabel: string;
}) {
  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState("");
  const display = focused ? draft : formatDecimalBR(valueCents);

  return (
    <div className="relative flex-1 min-w-[5.25rem]">
      <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-xs font-medium text-slate-400">
        {type === "PERCENT" ? "%" : "R$"}
      </span>
      <input
        type="text"
        inputMode="decimal"
        aria-label={ariaLabel}
        value={display}
        onFocus={(e) => {
          setFocused(true);
          setDraft(formatDecimalBR(valueCents));
          e.currentTarget.select();
        }}
        onChange={(e) => {
          const next = e.target.value;
          setDraft(next);
          onChangeCents(clampCommissionValueCents(type, parseBRLToCents(next)));
        }}
        onBlur={() => {
          setFocused(false);
        }}
        className={cn(
          "h-9 w-full rounded-lg border border-slate-200 bg-white pr-2.5 text-sm text-slate-800 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15",
          type === "PERCENT" ? "pl-7" : "pl-8",
        )}
      />
    </div>
  );
}

export function ProfessionalCommissionsTab({
  rules,
  services,
  products,
  defaultCommissionPct,
  receivesCommission,
  onChange,
}: {
  rules: EditableCommissionRule[];
  services: TeamCatalogService[];
  products: TeamCatalogProduct[];
  defaultCommissionPct: number;
  receivesCommission: boolean;
  onChange: (next: EditableCommissionRule[]) => void;
}) {
  const [search, setSearch] = useState("");
  const [bulkOpen, setBulkOpen] = useState(false);
  const [showHelpTip, setShowHelpTip] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Bulk edit fields
  const [applyCommission, setApplyCommission] = useState(true);
  const [bulkCommissionType, setBulkCommissionType] = useState<CommissionValueType>("PERCENT");
  const [bulkCommissionCents, setBulkCommissionCents] = useState(
    clampCommissionValueCents("PERCENT", Math.round(defaultCommissionPct * 100)),
  );
  const [applyDiscountFrom, setApplyDiscountFrom] = useState(false);
  const [bulkDiscountFrom, setBulkDiscountFrom] = useState<AssistantDiscountFrom>("ESTABLISHMENT");
  const [applyAssistantValue, setApplyAssistantValue] = useState(false);
  const [bulkAssistantType, setBulkAssistantType] = useState<CommissionValueType>("PERCENT");
  const [bulkAssistantCents, setBulkAssistantCents] = useState(0);
  const [applyAssistantBasis, setApplyAssistantBasis] = useState(false);
  const [bulkAssistantBasis, setBulkAssistantBasis] = useState<AssistantBasis>("GROSS");

  const serviceById = useMemo(() => new Map(services.map((s) => [s.id, s])), [services]);
  const productById = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  const usedKeys = useMemo(
    () => new Set(rules.map((r) => itemOptionValue(r.itemType, r.serviceId, r.productId)).filter(Boolean)),
    [rules],
  );

  const visibleRules = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rules;
    return rules.filter((rule) => {
      const name =
        rule.itemType === "PRODUCT"
          ? productById.get(rule.productId ?? "")?.name ?? ""
          : serviceById.get(rule.serviceId ?? "")?.name ?? "";
      return name.toLowerCase().includes(q);
    });
  }, [rules, search, serviceById, productById]);

  const unimportedActiveServices = useMemo(
    () => services.filter((s) => s.active && !usedKeys.has(`SERVICE:${s.id}`)),
    [services, usedKeys],
  );

  const unimportedActiveProducts = useMemo(
    () => products.filter((p) => p.active && !usedKeys.has(`PRODUCT:${p.id}`)),
    [products, usedKeys],
  );

  function nextClientKey(prefix: string) {
    return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  }

  function handleImportServices() {
    if (!unimportedActiveServices.length) {
      setFeedback("Todos os serviços ativos já estão listados abaixo.");
      return;
    }
    const added: EditableCommissionRule[] = unimportedActiveServices.map((service) => {
      const pct = service.commissionPct ?? defaultCommissionPct;
      return {
        clientKey: nextClientKey(`svc-${service.id}`),
        itemType: "SERVICE",
        serviceId: service.id,
        productId: null,
        commissionType: "PERCENT",
        commissionValueCents: clampCommissionValueCents("PERCENT", Math.round(pct * 100)),
        assistantDiscountFrom: "ESTABLISHMENT",
        assistantValueType: "PERCENT",
        assistantValueCents: 0,
        assistantBasis: "GROSS",
      };
    });
    onChange([...rules, ...added]);
    setFeedback(`${added.length} ${added.length === 1 ? "serviço importado" : "serviços importados"}. Clique em Salvar para confirmar.`);
  }

  function handleImportProducts() {
    if (!unimportedActiveProducts.length) {
      setFeedback("Todos os produtos ativos já estão listados abaixo.");
      return;
    }
    const added: EditableCommissionRule[] = unimportedActiveProducts.map((product) => {
      const pct = product.commissionPct ?? 0;
      return {
        clientKey: nextClientKey(`prd-${product.id}`),
        itemType: "PRODUCT",
        serviceId: null,
        productId: product.id,
        commissionType: "PERCENT",
        commissionValueCents: clampCommissionValueCents("PERCENT", Math.round(pct * 100)),
        assistantDiscountFrom: "ESTABLISHMENT",
        assistantValueType: "PERCENT",
        assistantValueCents: 0,
        assistantBasis: "GROSS",
      };
    });
    onChange([...rules, ...added]);
    setFeedback(`${added.length} ${added.length === 1 ? "produto importado" : "produtos importados"}. Clique em Salvar para confirmar.`);
  }

  function handleAddSingleRow() {
    const firstService = unimportedActiveServices[0] ?? services.find((s) => !usedKeys.has(`SERVICE:${s.id}`));
    if (firstService) {
      const pct = firstService.commissionPct ?? defaultCommissionPct;
      onChange([
        ...rules,
        {
          clientKey: nextClientKey(`svc-${firstService.id}`),
          itemType: "SERVICE",
          serviceId: firstService.id,
          productId: null,
          commissionType: "PERCENT",
          commissionValueCents: clampCommissionValueCents("PERCENT", Math.round(pct * 100)),
          assistantDiscountFrom: "ESTABLISHMENT",
          assistantValueType: "PERCENT",
          assistantValueCents: 0,
          assistantBasis: "GROSS",
        },
      ]);
      setFeedback(null);
      return;
    }
    const firstProduct = unimportedActiveProducts[0] ?? products.find((p) => !usedKeys.has(`PRODUCT:${p.id}`));
    if (firstProduct) {
      const pct = firstProduct.commissionPct ?? 0;
      onChange([
        ...rules,
        {
          clientKey: nextClientKey(`prd-${firstProduct.id}`),
          itemType: "PRODUCT",
          serviceId: null,
          productId: firstProduct.id,
          commissionType: "PERCENT",
          commissionValueCents: clampCommissionValueCents("PERCENT", Math.round(pct * 100)),
          assistantDiscountFrom: "ESTABLISHMENT",
          assistantValueType: "PERCENT",
          assistantValueCents: 0,
          assistantBasis: "GROSS",
        },
      ]);
      setFeedback(null);
      return;
    }
    setFeedback("Todos os serviços e produtos cadastrados já estão na lista.");
  }

  function updateRule(clientKey: string, patch: Partial<EditableCommissionRule>) {
    onChange(rules.map((r) => (r.clientKey === clientKey ? { ...r, ...patch } : r)));
  }

  function removeRule(clientKey: string) {
    onChange(rules.filter((r) => r.clientKey !== clientKey));
  }

  function handleApplyBulk() {
    if (!applyCommission && !applyDiscountFrom && !applyAssistantValue && !applyAssistantBasis) {
      setFeedback("Marque ao menos um campo na edição em massa.");
      return;
    }
    const visibleKeys = new Set(visibleRules.map((r) => r.clientKey));
    onChange(
      rules.map((rule) => {
        if (!visibleKeys.has(rule.clientKey)) return rule;
        return {
          ...rule,
          ...(applyCommission
            ? {
                commissionType: bulkCommissionType,
                commissionValueCents: clampCommissionValueCents(bulkCommissionType, bulkCommissionCents),
              }
            : {}),
          ...(applyDiscountFrom ? { assistantDiscountFrom: bulkDiscountFrom } : {}),
          ...(applyAssistantValue
            ? {
                assistantValueType: bulkAssistantType,
                assistantValueCents: clampCommissionValueCents(bulkAssistantType, bulkAssistantCents),
              }
            : {}),
          ...(applyAssistantBasis ? { assistantBasis: bulkAssistantBasis } : {}),
        };
      }),
    );
    setBulkOpen(false);
    setFeedback(`Alteração aplicada em ${visibleKeys.size} ${visibleKeys.size === 1 ? "item" : "itens"}. Clique em Salvar para confirmar.`);
  }

  const selectClass =
    "h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-800 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15";

  return (
    <div className="space-y-4">
      {!receivesCommission ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
          A opção <strong>Recebe comissão</strong> está desativada na aba Cadastro. Ative-a para que estas regras sejam aplicadas no fechamento de comandas.
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0 flex-1">
          {rules.length > 6 ? (
            <div className="relative max-w-xs">
              <Search size={14} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filtrar serviço ou produto..."
                className="h-9 w-full rounded-lg border border-slate-200 bg-white pr-8 pl-8 text-sm outline-none focus:border-blue-500"
              />
              {search ? (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label="Limpar busca"
                  className="absolute top-1/2 right-2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X size={14} />
                </button>
              ) : null}
            </div>
          ) : (
            <p className="text-xs text-slate-500">
              Personalize a comissão por serviço ou produto. Itens sem regra usam a comissão padrão ({defaultCommissionPct}%).
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={rules.length === 0}
            onClick={() => {
              setBulkOpen((open) => !open);
              setFeedback(null);
            }}
            className={cn(
              "inline-flex h-9 items-center justify-center rounded-lg border px-4 text-sm font-medium transition",
              rules.length === 0
                ? "cursor-not-allowed border-slate-200 bg-slate-50 text-slate-400"
                : bulkOpen
                  ? "border-indigo-500 bg-indigo-50 text-indigo-700"
                  : "border-slate-200 bg-white text-slate-700 shadow-xs hover:bg-slate-50",
            )}
          >
            Editar em massa
          </button>
          <button
            type="button"
            onClick={handleImportServices}
            className="inline-flex h-9 items-center justify-center rounded-lg bg-[#4C64F6] px-4 text-sm font-medium text-white shadow-xs transition hover:bg-[#3F55E0]"
          >
            Importar serviços
          </button>
        </div>
      </div>

      {bulkOpen ? (
        <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Edição em massa</h3>
              <p className="text-xs text-slate-600">
                Selecione o que deseja atualizar nos {visibleRules.length} {visibleRules.length === 1 ? "item exibido" : "itens exibidos"}.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setBulkOpen(false)}
              className="rounded-lg p-1 text-slate-500 hover:bg-white"
              aria-label="Fechar edição em massa"
            >
              <X size={16} />
            </button>
          </div>

          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5 rounded-lg border border-slate-200 bg-white p-2.5">
              <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={applyCommission}
                  onChange={(e) => setApplyCommission(e.target.checked)}
                  className="accent-indigo-600"
                />
                Comissão
              </label>
              <div className={cn("flex gap-1.5", !applyCommission && "pointer-events-none opacity-45")}>
                <select
                  aria-label="Tipo de comissão em massa"
                  value={bulkCommissionType}
                  onChange={(e) => {
                    const nextType = e.target.value === "FIXED" ? "FIXED" : "PERCENT";
                    setBulkCommissionType(nextType);
                    setBulkCommissionCents((prev) => clampCommissionValueCents(nextType, prev));
                  }}
                  className="h-9 w-16 shrink-0 rounded-lg border border-slate-200 bg-white px-2 text-sm text-slate-800 outline-none focus:border-blue-500"
                >
                  <option value="PERCENT">%</option>
                  <option value="FIXED">R$</option>
                </select>
                <CommissionAmountInput
                  type={bulkCommissionType}
                  valueCents={bulkCommissionCents}
                  onChangeCents={setBulkCommissionCents}
                  ariaLabel="Valor de comissão em massa"
                />
              </div>
            </div>

            <div className="space-y-1.5 rounded-lg border border-slate-200 bg-white p-2.5">
              <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={applyDiscountFrom}
                  onChange={(e) => setApplyDiscountFrom(e.target.checked)}
                  className="accent-indigo-600"
                />
                Descontar do
              </label>
              <select
                aria-label="Descontar do em massa"
                disabled={!applyDiscountFrom}
                value={bulkDiscountFrom}
                onChange={(e) => setBulkDiscountFrom(e.target.value as AssistantDiscountFrom)}
                className={cn(selectClass, !applyDiscountFrom && "opacity-45")}
              >
                {ASSISTANT_DISCOUNT_FROM_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5 rounded-lg border border-slate-200 bg-white p-2.5">
              <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={applyAssistantValue}
                  onChange={(e) => setApplyAssistantValue(e.target.checked)}
                  className="accent-indigo-600"
                />
                Valor como auxiliar
              </label>
              <div className={cn("flex gap-1.5", !applyAssistantValue && "pointer-events-none opacity-45")}>
                <select
                  aria-label="Tipo do valor auxiliar em massa"
                  value={bulkAssistantType}
                  onChange={(e) => {
                    const nextType = e.target.value === "FIXED" ? "FIXED" : "PERCENT";
                    setBulkAssistantType(nextType);
                    setBulkAssistantCents((prev) => clampCommissionValueCents(nextType, prev));
                  }}
                  className="h-9 w-16 shrink-0 rounded-lg border border-slate-200 bg-white px-2 text-sm text-slate-800 outline-none focus:border-blue-500"
                >
                  <option value="PERCENT">%</option>
                  <option value="FIXED">R$</option>
                </select>
                <CommissionAmountInput
                  type={bulkAssistantType}
                  valueCents={bulkAssistantCents}
                  onChangeCents={setBulkAssistantCents}
                  ariaLabel="Valor como auxiliar em massa"
                />
              </div>
            </div>

            <div className="space-y-1.5 rounded-lg border border-slate-200 bg-white p-2.5">
              <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={applyAssistantBasis}
                  onChange={(e) => setApplyAssistantBasis(e.target.checked)}
                  className="accent-indigo-600"
                />
                Sobre
              </label>
              <select
                aria-label="Base de cálculo auxiliar em massa"
                disabled={!applyAssistantBasis}
                value={bulkAssistantBasis}
                onChange={(e) => setBulkAssistantBasis(e.target.value as AssistantBasis)}
                className={cn(selectClass, !applyAssistantBasis && "opacity-45")}
              >
                {ASSISTANT_BASIS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="mt-3 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setBulkOpen(false)}
              className="h-8 rounded-lg px-3 text-xs font-medium text-slate-600 hover:bg-white"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleApplyBulk}
              className="h-8 rounded-lg bg-[#4C64F6] px-3.5 text-xs font-semibold text-white hover:bg-[#3F55E0]"
            >
              Aplicar em {visibleRules.length} {visibleRules.length === 1 ? "item" : "itens"}
            </button>
          </div>
        </div>
      ) : null}

      {feedback ? (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-800">
          <span>{feedback}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Fechar aviso"
            className="text-blue-600 hover:text-blue-800"
          >
            <X size={14} />
          </button>
        </div>
      ) : null}

      {rules.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/60 px-6 py-10 text-center">
          <p className="text-sm font-medium text-slate-800">Nenhuma comissão personalizada por serviço ou produto.</p>
          <p className="mt-1 text-xs text-slate-500">
            Clique em <strong>Importar serviços</strong> para carregar todos os serviços ativos com a comissão padrão ou adicione itens manualmente.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={handleImportServices}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#4C64F6] px-4 text-sm font-medium text-white hover:bg-[#3F55E0]"
            >
              Importar serviços
            </button>
            <button
              type="button"
              onClick={handleAddSingleRow}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <Plus size={15} />
              Adicionar item
            </button>
          </div>
        </div>
      ) : (
        <div className="overflow-x-auto pb-1">
          <div className="min-w-[820px]">
            {/* Grouped header matching Belasis layout */}
            <div className="grid grid-cols-[minmax(190px,1.5fr)_minmax(150px,1.05fr)_minmax(145px,1fr)_minmax(150px,1.05fr)_minmax(185px,1.25fr)_36px] items-end gap-2">
              <div />
              <div />
              <div className="col-span-3 rounded-t-lg bg-[#4C64F6] px-3 py-1.5 text-center text-xs font-semibold text-white">
                Comissão como auxiliar
              </div>
              <div />
            </div>

            <div className="grid grid-cols-[minmax(190px,1.5fr)_minmax(150px,1.05fr)_minmax(145px,1fr)_minmax(150px,1.05fr)_minmax(185px,1.25fr)_36px] items-center gap-2 pt-2 pb-1.5 text-xs font-medium text-slate-600">
              <span className="pl-0.5">Produto/Serviço</span>
              <span>Comissão</span>
              <span className="relative inline-flex items-center gap-1">
                Descontar do
                <button
                  type="button"
                  onClick={() => setShowHelpTip((v) => !v)}
                  onMouseEnter={() => setShowHelpTip(true)}
                  onMouseLeave={() => setShowHelpTip(false)}
                  aria-label="Explicação sobre Descontar do"
                  className="text-slate-400 hover:text-slate-600"
                >
                  <HelpCircle size={13} />
                </button>
                {showHelpTip ? (
                  <span className="absolute top-6 left-0 z-20 w-64 rounded-lg border border-slate-200 bg-slate-900 p-2.5 text-[11px] leading-relaxed font-normal text-white shadow-lg">
                    Define quem arca com a comissão quando este profissional atuar como auxiliar no atendimento: o estabelecimento, o profissional principal ou dividido igualmente (50/50).
                  </span>
                ) : null}
              </span>
              <span>Valor</span>
              <span>Sobre</span>
              <span />
            </div>

            <div className="space-y-2">
              {visibleRules.map((rule) => {
                const currentOption = itemOptionValue(rule.itemType, rule.serviceId, rule.productId);
                return (
                  <div
                    key={rule.clientKey}
                    className="grid grid-cols-[minmax(190px,1.5fr)_minmax(150px,1.05fr)_minmax(145px,1fr)_minmax(150px,1.05fr)_minmax(185px,1.25fr)_36px] items-center gap-2"
                  >
                    {/* Produto/Serviço */}
                    <select
                      aria-label="Produto ou serviço"
                      value={currentOption}
                      onChange={(e) => {
                        const parsed = parseItemOptionValue(e.target.value);
                        if (!parsed) return;
                        updateRule(rule.clientKey, parsed);
                      }}
                      className={selectClass}
                    >
                      {services.length > 0 ? (
                        <optgroup label="Serviços">
                          {services.map((svc) => {
                            const val = `SERVICE:${svc.id}`;
                            const takenElsewhere = usedKeys.has(val) && val !== currentOption;
                            return (
                              <option key={val} value={val} disabled={takenElsewhere}>
                                {svc.active ? svc.name : `[Desativado] ${svc.name}`}
                              </option>
                            );
                          })}
                        </optgroup>
                      ) : null}
                      {products.length > 0 ? (
                        <optgroup label="Produtos">
                          {products.map((prd) => {
                            const val = `PRODUCT:${prd.id}`;
                            const takenElsewhere = usedKeys.has(val) && val !== currentOption;
                            return (
                              <option key={val} value={val} disabled={takenElsewhere}>
                                {prd.active ? prd.name : `[Desativado] ${prd.name}`}
                              </option>
                            );
                          })}
                        </optgroup>
                      ) : null}
                    </select>

                    {/* Comissão */}
                    <div className="flex items-center gap-1.5">
                      <select
                        aria-label="Tipo da comissão"
                        value={rule.commissionType}
                        onChange={(e) => {
                          const nextType = e.target.value === "FIXED" ? "FIXED" : "PERCENT";
                          updateRule(rule.clientKey, {
                            commissionType: nextType,
                            commissionValueCents: clampCommissionValueCents(nextType, rule.commissionValueCents),
                          });
                        }}
                        className="h-9 w-[3.75rem] shrink-0 rounded-lg border border-slate-200 bg-white px-2 text-sm text-slate-800 outline-none focus:border-blue-500"
                      >
                        <option value="PERCENT">%</option>
                        <option value="FIXED">R$</option>
                      </select>
                      <CommissionAmountInput
                        type={rule.commissionType}
                        valueCents={rule.commissionValueCents}
                        onChangeCents={(nextCents) =>
                          updateRule(rule.clientKey, { commissionValueCents: nextCents })
                        }
                        ariaLabel="Valor da comissão"
                      />
                    </div>

                    {/* Descontar do */}
                    <select
                      aria-label="Descontar comissão auxiliar de"
                      value={rule.assistantDiscountFrom}
                      onChange={(e) =>
                        updateRule(rule.clientKey, {
                          assistantDiscountFrom: e.target.value as AssistantDiscountFrom,
                        })
                      }
                      className={selectClass}
                    >
                      {ASSISTANT_DISCOUNT_FROM_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>

                    {/* Valor auxiliar */}
                    <div className="flex items-center gap-1.5">
                      <select
                        aria-label="Tipo da comissão como auxiliar"
                        value={rule.assistantValueType}
                        onChange={(e) => {
                          const nextType = e.target.value === "FIXED" ? "FIXED" : "PERCENT";
                          updateRule(rule.clientKey, {
                            assistantValueType: nextType,
                            assistantValueCents: clampCommissionValueCents(nextType, rule.assistantValueCents),
                          });
                        }}
                        className="h-9 w-[3.75rem] shrink-0 rounded-lg border border-slate-200 bg-white px-2 text-sm text-slate-800 outline-none focus:border-blue-500"
                      >
                        <option value="PERCENT">%</option>
                        <option value="FIXED">R$</option>
                      </select>
                      <CommissionAmountInput
                        type={rule.assistantValueType}
                        valueCents={rule.assistantValueCents}
                        onChangeCents={(nextCents) =>
                          updateRule(rule.clientKey, { assistantValueCents: nextCents })
                        }
                        ariaLabel="Valor da comissão como auxiliar"
                      />
                    </div>

                    {/* Sobre */}
                    <select
                      aria-label="Base de cálculo da comissão auxiliar"
                      value={rule.assistantBasis}
                      onChange={(e) =>
                        updateRule(rule.clientKey, {
                          assistantBasis: e.target.value as AssistantBasis,
                        })
                      }
                      className={selectClass}
                    >
                      {ASSISTANT_BASIS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>

                    {/* Remover */}
                    <button
                      type="button"
                      onClick={() => removeRule(rule.clientKey)}
                      aria-label="Remover comissão deste item"
                      title="Remover linha"
                      className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#FF4D5E] text-white transition hover:bg-rose-600"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                );
              })}

              {visibleRules.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-500">
                  Nenhum item encontrado para &ldquo;{search}&rdquo;.
                </p>
              ) : null}
            </div>
          </div>
        </div>
      )}

      {rules.length > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleAddSingleRow}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Plus size={14} />
              Adicionar serviço/produto
            </button>
            {unimportedActiveProducts.length > 0 ? (
              <button
                type="button"
                onClick={handleImportProducts}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-600 hover:bg-slate-50"
              >
                Importar produtos ({unimportedActiveProducts.length})
              </button>
            ) : null}
          </div>
          <span className="text-xs text-slate-400">
            {rules.length} {rules.length === 1 ? "item configurado" : "itens configurados"}
          </span>
        </div>
      ) : null}
    </div>
  );
}
