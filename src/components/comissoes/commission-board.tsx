"use client";

import { useMemo, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ChevronDown, CirclePlay, FileText, Filter, RefreshCw, Zap } from "lucide-react";
import { Button, Input, Select } from "@/components/ui";
import { SearchSelect } from "@/components/search-select";
import { payCommissions } from "@/app/actions/finance";
import { updateCommissionRule } from "@/app/actions/team";
import { formatBRL } from "@/lib/money";
import { formatShortDate } from "@/lib/dates";
import { formatStockQty } from "@/lib/stock";
import {
  COMMISSION_DEDUCTION_MODE_OPTIONS,
  formatAdminFeePct,
} from "@/lib/commissions";
import { cn } from "@/lib/utils";
import { CommissionReceiptModal } from "@/components/comissoes/commission-receipt-modal";
import type { CommissionRow, CommissionRule } from "@/components/comissoes/types";
import type { CatalogAccount, CatalogMethod } from "@/lib/finance-catalog-shared";

type Tab = "detalhadas" | "resumidas" | "pagas" | "config";

function moneyClass(cents: number) {
  if (cents < 0) return "font-medium text-red-600";
  if (cents > 0) return "font-medium text-emerald-600";
  return "text-ink-soft";
}

export function CommissionBoard({
  salonName = "",
  rows,
  professionals,
  accounts = [],
  methods = [],
  defaultFrom,
  defaultTo,
  canManage = true,
  ownOnly = false,
}: {
  salonName?: string;
  rows: CommissionRow[];
  professionals: CommissionRule[];
  accounts?: CatalogAccount[];
  methods?: CatalogMethod[];
  defaultFrom: string;
  defaultTo: string;
  canManage?: boolean;
  ownOnly?: boolean;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("detalhadas");
  const currentTab = canManage || tab === "pagas" ? tab : "detalhadas";
  const [from, setFrom] = useState(defaultFrom);
  const [to, setTo] = useState(defaultTo);
  const [professionalId, setProfessionalId] = useState("");
  const [showPrevious, setShowPrevious] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [actionsOpen, setActionsOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [receiptState, setReceiptState] = useState<{
    open: boolean;
    rows: CommissionRow[];
    initialProfessionalId?: string;
  }>({ open: false, rows: [] });
  const defaultAccount = accounts.find((a) => a.isDefault && a.active) ?? accounts.find((a) => a.active);
  const defaultMethod = methods.find((m) => m.active && m.code === "PIX") ?? methods.find((m) => m.active);
  const [accountId, setAccountId] = useState(defaultAccount?.id ?? "");
  const [methodId, setMethodId] = useState(defaultMethod?.id ?? "");

  const filtered = useMemo(
    () =>
      rows.filter((row) => {
        if (from && row.date < from) return false;
        if (to && row.date > to) return false;
        if (professionalId && row.professionalId !== professionalId) return false;
        return true;
      }),
    [rows, from, to, professionalId],
  );

  const detailed = filtered.filter((row) => (showPrevious ? true : row.status === "PENDING"));
  const paid = filtered.filter((row) => row.status === "PAID");
  const tableRows = currentTab === "pagas" ? paid : detailed;
  const pendingVisible = detailed.filter((row) => row.status === "PENDING");
  const selectedSet = new Set(selected);
  const selectedRows = pendingVisible.filter((row) => selectedSet.has(row.id));
  const payRows = selectedRows.length ? selectedRows : pendingVisible;
  const receiptDefaultRows =
    currentTab === "resumidas"
      ? filtered
      : currentTab === "pagas"
        ? paid
        : selectedRows.length
          ? selectedRows
          : detailed;
  const commissionsTotal = payRows.reduce((sum, row) => sum + row.availableCents, 0);
  const net = commissionsTotal;

  const summary = useMemo(() => {
    const map = new Map<
      string,
      { id: string; name: string; count: number; pending: number; paid: number }
    >();
    for (const row of filtered) {
      const current = map.get(row.professionalId) ?? {
        id: row.professionalId,
        name: row.professionalName,
        count: 0,
        pending: 0,
        paid: 0,
      };
      current.count += 1;
      if (row.status === "PAID") current.paid += row.availableCents;
      else current.pending += row.availableCents;
      map.set(row.professionalId, current);
    }
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [filtered]);

  function openReceipt(targetRows: CommissionRow[], initialProfId?: string) {
    if (!targetRows.length) {
      setError("Nenhuma comissão disponível neste filtro para emitir o recibo.");
      return;
    }
    setError(null);
    setReceiptState({
      open: true,
      rows: targetRows,
      initialProfessionalId: initialProfId || professionalId || undefined,
    });
  }

  function toggleAll(on: boolean) {
    setSelected(on ? pendingVisible.map((row) => row.id) : []);
  }

  function pay(ids: string[]) {
    if (!ids.length) {
      setError("Selecione as comissões para pagar.");
      return;
    }
    const fd = new FormData();
    for (const id of ids) fd.append("commissionId", id);
    if (accountId) fd.set("accountId", accountId);
    if (methodId) fd.set("methodId", methodId);
    setError(null);
    startTransition(async () => {
      const result = await payCommissions(fd);
      if (result && "error" in result && result.error) {
        setError(result.error);
        return;
      }
      setSelected([]);
      router.refresh();
    });
  }

  return (
    <div className="space-y-4 pb-24">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-display text-3xl">Comissões</h1>
            <CirclePlay size={16} className="text-ink-soft" />
          </div>
          <div className="mt-3 flex flex-wrap gap-1 border-b border-line">
            <TabButton active={currentTab === "detalhadas"} onClick={() => setTab("detalhadas")}>
              {canManage ? "Detalhadas" : "Disponíveis"}
            </TabButton>
            {canManage ? (
              <TabButton active={currentTab === "resumidas"} onClick={() => setTab("resumidas")}>
                Resumidas
              </TabButton>
            ) : null}
            <TabButton active={currentTab === "pagas"} onClick={() => setTab("pagas")}>
              {canManage ? "Pagas" : "Recebidas"}
            </TabButton>
            {canManage ? (
              <TabButton active={currentTab === "config"} onClick={() => setTab("config")}>
                Configurações
                <span className="ml-1.5 rounded-full bg-violet-100 px-1.5 py-0.5 text-[10px] font-semibold text-violet-700">
                  novo
                </span>
              </TabButton>
            ) : null}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={!receiptDefaultRows.length}
            onClick={() => openReceipt(receiptDefaultRows)}
          >
            <FileText size={16} />
            Emitir recibo
          </Button>
          <Button type="button" variant="outline" className="border-orange-200 text-orange-700 hover:bg-orange-50" onClick={() => document.getElementById("comissao-filtros")?.scrollIntoView({ behavior: "smooth" })}>
            <Filter size={16} />
            Filtrar
          </Button>
          {canManage ? (
            <div className="relative">
              <Button type="button" variant="outline" onClick={() => setActionsOpen((open) => !open)}>
                <Zap size={16} />
                Ações
                <ChevronDown size={14} />
              </Button>
              {actionsOpen ? (
                <div className="absolute right-0 z-20 mt-1 min-w-56 rounded-lg border border-line bg-white py-1 shadow-lg">
                  <button type="button" className="block w-full px-3 py-2 text-left text-sm hover:bg-sand" onClick={() => { setActionsOpen(false); pay(selectedRows.map((r) => r.id)); }}>
                    Pagar selecionadas
                  </button>
                  <button type="button" className="block w-full px-3 py-2 text-left text-sm hover:bg-sand" onClick={() => { setActionsOpen(false); pay(pendingVisible.map((r) => r.id)); }}>
                    Pagar todas visíveis
                  </button>
                  <div className="my-1 border-t border-line" />
                  <button type="button" className="block w-full px-3 py-2 text-left text-sm hover:bg-sand" onClick={() => { setActionsOpen(false); openReceipt(selectedRows.length ? selectedRows : tableRows); }}>
                    Emitir recibo das selecionadas
                  </button>
                  <button type="button" className="block w-full px-3 py-2 text-left text-sm hover:bg-sand" onClick={() => { setActionsOpen(false); openReceipt(currentTab === "resumidas" ? filtered : tableRows); }}>
                    Emitir recibo das visíveis
                  </button>
                </div>
              ) : null}
            </div>
          ) : null}
          <Button type="button" variant="outline" onClick={() => router.refresh()}>
            <RefreshCw size={16} />
            Atualizar
          </Button>
        </div>
      </div>

      {error ? <p className="text-sm text-red-600">{error}</p> : null}

      <div className="grid gap-4 lg:grid-cols-[240px_1fr]">
        <aside id="comissao-filtros" className="h-fit rounded-2xl border border-line bg-white p-4">
          <div className="mb-4">
            <div className="mb-2 text-xs font-semibold tracking-wide text-ink-soft uppercase">Período</div>
            <label className="grid gap-1 text-sm">
              <span className="text-ink-soft">De</span>
              <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="h-10" />
            </label>
            <label className="mt-2 grid gap-1 text-sm">
              <span className="text-ink-soft">Até</span>
              <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="h-10" />
            </label>
          </div>
          {ownOnly ? null : (
            <div className="mb-4">
              <div className="mb-2 text-xs font-semibold tracking-wide text-ink-soft uppercase">Profissional</div>
              <SearchSelect
                placeholder="Todos"
                value={professionalId}
                onChange={setProfessionalId}
                emptyOption={{ value: "", label: "Todos" }}
                options={professionals.map((p) => ({ value: p.id, label: p.name }))}
              />
            </div>
          )}
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input type="checkbox" checked={showPrevious} onChange={(e) => setShowPrevious(e.target.checked)} className="accent-blue-600" />
            Mostrar comissões anteriores
          </label>
        </aside>

        <div className="overflow-hidden rounded-2xl border border-line bg-white">
          {canManage && currentTab === "config" ? (
            <SettingsTable professionals={professionals} />
          ) : canManage && currentTab === "resumidas" ? (
            <SummaryTable
              rows={summary}
              onEmitReceipt={(profId) =>
                openReceipt(
                  filtered.filter((row) => row.professionalId === profId),
                  profId,
                )
              }
            />
          ) : tableRows.length === 0 ? (
            <p className="px-4 py-12 text-center text-sm text-ink-soft">Nenhuma comissão neste filtro.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] text-sm">
                <thead className="bg-slate-50 text-left text-ink-soft">
                  <tr>
                    {canManage ? (
                      <th className="w-10 px-3 py-2.5">
                        <input
                          type="checkbox"
                          checked={pendingVisible.length > 0 && pendingVisible.every((row) => selectedSet.has(row.id))}
                          onChange={(e) => toggleAll(e.target.checked)}
                          className="accent-blue-600"
                        />
                      </th>
                    ) : null}
                    <th className="py-2.5 font-medium">Data</th>
                    <th className="font-medium">Item</th>
                    <th className="font-medium">Custo adicional</th>
                    <th className="font-medium">Taxa acumulada</th>
                    <th className="font-medium">Comissão</th>
                    <th className="font-medium">Desconto de auxiliares</th>
                    <th className="font-medium">Produtos consumidos</th>
                    <th className="px-3 text-right font-medium">Disponível</th>
                  </tr>
                </thead>
                <tbody>
                  {tableRows.map((row) => {
                    const deductedProducts = (row.consumedItems ?? []).filter(
                      (item) => item.deductedCents > 0,
                    );
                    return (
                      <tr key={row.id} className="border-t border-line align-top">
                        {canManage ? (
                          <td className="px-3 py-2.5">
                            {row.status === "PENDING" ? (
                              <input
                                type="checkbox"
                                checked={selectedSet.has(row.id)}
                                onChange={(e) =>
                                  setSelected((list) =>
                                    e.target.checked
                                      ? [...list, row.id]
                                      : list.filter((id) => id !== row.id),
                                  )
                                }
                                className="accent-blue-600"
                              />
                            ) : null}
                          </td>
                        ) : null}
                        <td className="whitespace-nowrap py-2.5">
                          {formatShortDate(new Date(`${row.date}T12:00:00`))}
                        </td>
                        <td className="py-2.5 pr-3">
                          <div>
                            {row.clientId ? (
                              <Link href={`/clientes/${row.clientId}`} className="font-medium text-blue-700">
                                {row.clientName}
                              </Link>
                            ) : (
                              <span className="font-medium">{row.clientName}</span>
                            )}
                            {row.refHref && row.refLabel ? (
                              <Link href={row.refHref} className="ml-1 text-blue-700">
                                {row.refLabel}
                              </Link>
                            ) : null}
                          </div>
                          <div className="text-xs text-ink-soft">
                            {row.serviceName} ({row.quantity}x)
                          </div>
                        </td>
                        <td className="py-2.5 pr-3">
                          {row.extraCostCents ? formatBRL(row.extraCostCents) : "—"}
                        </td>
                        <td className="py-2.5 pr-3">
                          {row.feeCents ? (
                            <div>
                              <div className="whitespace-nowrap">
                                {formatBRL(row.feeCents)}
                                {row.feePct != null ? ` / % ${row.feePct.toFixed(2).replace(".", ",")}` : ""}
                              </div>
                              {(row.cardFeeCents ?? 0) > 0 || (row.adminFeeCents ?? 0) > 0 ? (
                                <div className="mt-0.5 space-y-0.5 text-[11px] text-ink-soft">
                                  {(row.cardFeeCents ?? 0) > 0 ? (
                                    <div>Cartão/banco: −{formatBRL(row.cardFeeCents ?? 0)}</div>
                                  ) : null}
                                  {(row.adminFeeCents ?? 0) > 0 ? (
                                    <div>Taxa adm.: −{formatBRL(row.adminFeeCents ?? 0)}</div>
                                  ) : null}
                                </div>
                              ) : null}
                            </div>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className="whitespace-nowrap py-2.5 pr-3">
                          % {row.percent.toFixed(2).replace(".", ",")} {row.typeLabel}
                        </td>
                        <td className="py-2.5 pr-3">
                          {row.assistantDiscountCents ? formatBRL(row.assistantDiscountCents) : "—"}
                        </td>
                        <td className="py-2.5 pr-3">
                          {row.consumedCents ? (
                            <div>
                              <div className="font-medium text-ink">{formatBRL(row.consumedCents)}</div>
                              {deductedProducts.length > 0 ? (
                                <ul className="mt-0.5 space-y-0.5 text-[11px] text-ink-soft">
                                  {deductedProducts.map((prod, idx) => (
                                    <li key={`${row.id}-prod-${prod.productId ?? idx}`}>
                                      {prod.productName} ({formatStockQty(prod.quantity, prod.unit)}):{" "}
                                      <span className="font-medium text-rose-600">
                                        −{formatBRL(prod.deductedCents)}
                                      </span>
                                    </li>
                                  ))}
                                </ul>
                              ) : null}
                            </div>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className={cn("whitespace-nowrap px-3 py-2.5 text-right", moneyClass(row.availableCents))}>
                          {formatBRL(row.availableCents)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {currentTab !== "config" ? (
        <div className="fixed right-0 bottom-0 left-0 z-30 border-t border-line bg-white/95 px-6 py-3 backdrop-blur lg:left-64">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
              <span>
                {canManage ? "Comissões" : currentTab === "pagas" ? "Recebidas" : "Disponíveis"}{" "}
                <strong>{formatBRL(currentTab === "pagas" ? paid.reduce((sum, row) => sum + row.availableCents, 0) : commissionsTotal)}</strong>
              </span>
              {canManage ? (
                <>
                  <span className="text-ink-soft">
                    Vales <strong className="text-ink">{formatBRL(0)}</strong>
                  </span>
                  <span className="text-ink-soft">
                    Bonificações <strong className="text-ink">{formatBRL(0)}</strong>
                  </span>
                  <span className="text-ink-soft">
                    Solicitações de saída <strong className="text-ink">{formatBRL(0)}</strong>
                  </span>
                  <span>
                    Líquido <strong className="text-emerald-600">{formatBRL(net)}</strong>
                  </span>
                </>
              ) : null}
            </div>
            {canManage ? (
              <div className="flex flex-wrap items-center gap-2">
                {accounts.length ? (
                  <SearchSelect
                    value={accountId}
                    onChange={setAccountId}
                    placeholder="Conta"
                    className="w-44"
                    options={accounts.filter((a) => a.active).map((a) => ({ value: a.id, label: a.name }))}
                  />
                ) : null}
                {methods.length ? (
                  <SearchSelect
                    value={methodId}
                    onChange={setMethodId}
                    placeholder="Forma"
                    className="w-40"
                    options={methods.filter((m) => m.active).map((m) => ({ value: m.id, label: m.name }))}
                  />
                ) : null}
                <Button
                  type="button"
                  variant="outline"
                  disabled={!receiptDefaultRows.length}
                  onClick={() => openReceipt(receiptDefaultRows)}
                >
                  <FileText size={16} />
                  Recibo / Relatório
                </Button>
                <Button type="button" variant="success" disabled={pending || !payRows.length} onClick={() => pay(payRows.map((row) => row.id))}>
                  {pending ? "Pagando..." : "Pagar comissões"}
                </Button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-3">
                <p className="text-sm text-ink-soft">Consulta apenas. Pagamento e configurações ficam com o administrador.</p>
                <Button
                  type="button"
                  variant="outline"
                  disabled={!receiptDefaultRows.length}
                  onClick={() => openReceipt(receiptDefaultRows)}
                >
                  <FileText size={16} />
                  Emitir recibo
                </Button>
              </div>
            )}
          </div>
        </div>
      ) : null}

      <CommissionReceiptModal
        open={receiptState.open}
        salonName={salonName}
        from={from}
        to={to}
        rows={receiptState.rows}
        professionals={professionals}
        initialProfessionalId={receiptState.initialProfessionalId}
        onClose={() => setReceiptState((prev) => ({ ...prev, open: false }))}
      />
    </div>
  );
}

function TabButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "-mb-px inline-flex items-center border-b-2 px-4 py-2.5 text-sm",
        active ? "border-blue-600 font-medium text-blue-600" : "border-transparent text-ink-soft hover:text-ink",
      )}
    >
      {children}
    </button>
  );
}

function SummaryTable({
  rows,
  onEmitReceipt,
}: {
  rows: { id: string; name: string; count: number; pending: number; paid: number }[];
  onEmitReceipt: (professionalId: string) => void;
}) {
  if (!rows.length) return <p className="px-4 py-12 text-center text-sm text-ink-soft">Nenhuma comissão neste filtro.</p>;
  return (
    <table className="w-full text-sm">
      <thead className="bg-slate-50 text-left text-ink-soft">
        <tr>
          <th className="px-4 py-2.5 font-medium">Profissional</th>
          <th className="font-medium">Itens</th>
          <th className="font-medium">Pendente</th>
          <th className="font-medium">Pago</th>
          <th className="text-right font-medium">Líquido</th>
          <th className="px-4 text-right font-medium">Recibo</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.id} className="border-t border-line">
            <td className="px-4 py-2.5 font-medium">{row.name}</td>
            <td>{row.count}</td>
            <td className={moneyClass(row.pending)}>{formatBRL(row.pending)}</td>
            <td>{formatBRL(row.paid)}</td>
            <td className={cn("text-right", moneyClass(row.pending + row.paid))}>{formatBRL(row.pending + row.paid)}</td>
            <td className="px-4 py-2 text-right">
              <Button
                type="button"
                variant="outline"
                className="h-8 px-2.5 text-xs"
                onClick={() => onEmitReceipt(row.id)}
              >
                <FileText size={14} />
                Recibo
              </Button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function SettingsTable({ professionals }: { professionals: CommissionRule[] }) {
  const router = useRouter();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function save(formData: FormData) {
    setError(null);
    const id = String(formData.get("id") ?? "");
    setPendingId(id);
    setSavedId(null);
    try {
      const result = await updateCommissionRule(formData);
      if (result && "error" in result && result.error) {
        setError(result.error);
        return;
      }
      setSavedId(id);
      router.refresh();
    } finally {
      setPendingId(null);
    }
  }

  return (
    <div className="divide-y divide-line">
      <div className="bg-slate-50/80 px-4 py-3 text-xs text-ink-soft">
        Configure por colaborador a comissão padrão e quais descontos entram no cálculo do valor disponível (produtos consumidos nos procedimentos, taxas bancárias/cartão, custo adicional e taxa administrativa/imposto).
      </div>
      {error ? <p className="bg-rose-50 px-4 py-3 text-sm text-red-600">{error}</p> : null}
      {professionals.length === 0 ? (
        <p className="px-4 py-12 text-center text-sm text-ink-soft">Nenhum profissional cadastrado.</p>
      ) : (
        professionals.map((p) => (
          <form
            key={`${p.id}-${p.commissionPct}-${p.receivesCommission}-${p.commissionSettings.discountConsumedProducts}-${p.commissionSettings.discountCardFee}-${p.commissionSettings.discountExtraCost}-${p.commissionSettings.adminFeeBps}`}
            action={save}
            className="space-y-3 p-4"
          >
            <input type="hidden" name="id" value={p.id} />
            <input type="hidden" name="hasCommissionSettings" value="1" />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-4">
                <span className="text-sm font-semibold text-ink">{p.name}</span>
                <label className="flex items-center gap-2 text-xs text-ink-soft">
                  <span>Comissão padrão</span>
                  <Input
                    name="commissionPct"
                    type="number"
                    min={0}
                    max={100}
                    defaultValue={p.commissionPct}
                    className="h-9 w-20"
                  />
                  <span>%</span>
                </label>
                <label className="flex cursor-pointer items-center gap-2 text-xs text-ink">
                  <input
                    type="checkbox"
                    name="receivesCommission"
                    value="1"
                    defaultChecked={p.receivesCommission}
                    className="accent-blue-600"
                  />
                  Recebe comissão
                </label>
              </div>
              <div className="flex items-center gap-2">
                {savedId === p.id ? (
                  <span className="text-xs font-medium text-emerald-700">Salvo!</span>
                ) : null}
                <Button type="submit" variant="outline" className="h-9" disabled={pendingId === p.id}>
                  {pendingId === p.id ? "Salvando..." : "Salvar"}
                </Button>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <label className="grid gap-1 text-xs">
                <span className="font-medium text-ink-soft">Produtos consumidos</span>
                <Select
                  name="discountConsumedProducts"
                  defaultValue={p.commissionSettings.discountConsumedProducts}
                  className="h-9 text-xs"
                >
                  {COMMISSION_DEDUCTION_MODE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </Select>
              </label>

              <label className="grid gap-1 text-xs">
                <span className="font-medium text-ink-soft">Taxas bancárias / cartão</span>
                <Select
                  name="discountCardFee"
                  defaultValue={p.commissionSettings.discountCardFee}
                  className="h-9 text-xs"
                >
                  {COMMISSION_DEDUCTION_MODE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </Select>
              </label>

              <label className="grid gap-1 text-xs">
                <span className="font-medium text-ink-soft">Custo adicional do serviço</span>
                <Select
                  name="discountExtraCost"
                  defaultValue={p.commissionSettings.discountExtraCost}
                  className="h-9 text-xs"
                >
                  {COMMISSION_DEDUCTION_MODE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </Select>
              </label>

              <label className="grid gap-1 text-xs">
                <span className="font-medium text-ink-soft">Taxa adm. / imposto (%)</span>
                <div className="relative">
                  <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-xs text-ink-soft">
                    %
                  </span>
                  <Input
                    name="adminFeePct"
                    inputMode="decimal"
                    defaultValue={formatAdminFeePct(p.commissionSettings.adminFeeBps)}
                    placeholder="0,00"
                    className="h-9 pl-7 text-xs"
                  />
                </div>
              </label>
            </div>
          </form>
        ))
      )}
    </div>
  );
}
