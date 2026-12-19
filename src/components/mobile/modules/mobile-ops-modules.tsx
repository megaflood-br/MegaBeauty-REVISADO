"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Minus,
  Package,
  Plus,
  Search,
  Star,
  Trash2,
} from "lucide-react";
import type { MobileBootstrapPayload } from "@/lib/mobile-api-server";
import { formatBRL } from "@/lib/money";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, STOCK_UNITS } from "@/lib/constants";
import { saveTransaction } from "@/app/actions/finance";
import { deleteProduct, moveStock, upsertProduct } from "@/app/actions/inventory";
import { deleteService, toggleService, toggleServiceFavorite, upsertService } from "@/app/actions/services";
import {
  cancelClientPackage,
  consumeClientPackageItemManual,
  createClientPackage,
} from "@/app/actions/packages";
import { MobileBottomSheet } from "@/components/mobile/mobile-sheet";

/* ============================================================================
 * 1. FINANCEIRO NATIVO
 * ========================================================================== */
export type MobileFinancePayload = {
  month: string;
  monthInCents: number;
  monthOutCents: number;
  accounts: { id: string; name: string; isDefault: boolean }[];
  transactions: {
    id: string;
    type: string;
    category: string;
    amountCents: number;
    method: string;
    accountName: string;
    description: string | null;
    occurredAt: string;
  }[];
};

export function MobileFinanceModule({
  payload,
  bootstrap,
  onReload,
  onToast,
}: {
  payload: MobileFinancePayload;
  bootstrap: MobileBootstrapPayload;
  onReload: () => Promise<void>;
  onToast: (msg: string) => void;
}) {
  const [filter, setFilter] = useState<"ALL" | "INCOME" | "EXPENSE">("ALL");
  const [newSheet, setNewSheet] = useState<"INCOME" | "EXPENSE" | null>(null);
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("servico");
  const [description, setDescription] = useState("");
  const [methodId, setMethodId] = useState(bootstrap.paymentMethods[0]?.id ?? "");
  const [accountId, setAccountId] = useState(
    payload.accounts.find((a) => a.isDefault)?.id ?? payload.accounts[0]?.id ?? "",
  );
  const [saving, setSaving] = useState(false);

  const visible = useMemo(() => {
    if (filter === "ALL") return payload.transactions;
    return payload.transactions.filter((t) => t.type === filter);
  }, [filter, payload.transactions]);

  const balance = payload.monthInCents - payload.monthOutCents;

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!newSheet) return;
    setSaving(true);
    try {
      const fd = new FormData();
      fd.set("type", newSheet);
      fd.set("amount", amount);
      fd.set("category", category);
      fd.set("description", description);
      if (methodId) fd.set("methodId", methodId);
      fd.set("method", "PIX");
      if (accountId) fd.set("accountId", accountId);
      const res = await saveTransaction(fd);
      if (res && "error" in res && res.error) {
        onToast(res.error);
        return;
      }
      onToast(newSheet === "INCOME" ? "Entrada registrada!" : "Despesa registrada!");
      setNewSheet(null);
      setAmount("");
      setDescription("");
      await onReload();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4 pb-6">
      <section className="rounded-[24px] bg-[var(--brand-secondary,#0f172a)] p-4 text-white">
        <p className="text-xs text-slate-300">Saldo do mês ({payload.month})</p>
        <p className="mt-1 text-2xl font-bold tabular-nums">{formatBRL(balance)}</p>
        <div className="mt-3 grid grid-cols-2 gap-2.5">
          <div className="rounded-2xl bg-white/10 p-3">
            <p className="text-[11px] text-slate-300">Entradas</p>
            <p className="mt-0.5 text-base font-bold tabular-nums text-emerald-300">
              {formatBRL(payload.monthInCents)}
            </p>
          </div>
          <div className="rounded-2xl bg-white/10 p-3">
            <p className="text-[11px] text-slate-300">Saídas</p>
            <p className="mt-0.5 text-base font-bold tabular-nums text-rose-300">
              {formatBRL(payload.monthOutCents)}
            </p>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              setCategory("servico");
              setNewSheet("INCOME");
            }}
            className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl bg-emerald-600 text-xs font-bold text-white transition active:scale-95"
          >
            <ArrowDownLeft size={16} />
            Nova entrada
          </button>
          <button
            type="button"
            onClick={() => {
              setCategory("outros");
              setNewSheet("EXPENSE");
            }}
            className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl bg-wine text-xs font-bold text-white transition active:scale-95"
          >
            <ArrowUpRight size={16} />
            Nova despesa
          </button>
        </div>
      </section>

      <div className="grid grid-cols-3 rounded-2xl border border-line bg-paper p-1">
        {(
          [
            { id: "ALL", label: "Todos" },
            { id: "INCOME", label: "Entradas" },
            { id: "EXPENSE", label: "Saídas" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`min-h-[40px] rounded-xl text-xs font-bold ${
              filter === tab.id ? "bg-[var(--brand-secondary,#0f172a)] text-white" : "text-ink-soft"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="space-y-2">
        {visible.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line bg-paper p-6 text-center text-xs text-ink-soft">
            Nenhum lançamento encontrado.
          </div>
        ) : (
          visible.map((tx) => {
            const isIn = tx.type === "INCOME";
            return (
              <div
                key={tx.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-paper p-3.5 shadow-xs"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                      isIn ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"
                    }`}
                  >
                    {isIn ? <ArrowDownLeft size={18} /> : <ArrowUpRight size={18} />}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-ink">
                      {tx.description || tx.category}
                    </p>
                    <p className="truncate text-[11px] text-ink-soft">
                      {tx.method} · {tx.accountName} ·{" "}
                      {new Date(tx.occurredAt).toLocaleDateString("pt-BR")}
                    </p>
                  </div>
                </div>
                <span
                  className={`shrink-0 text-sm font-bold tabular-nums ${
                    isIn ? "text-emerald-700" : "text-rose-700"
                  }`}
                >
                  {isIn ? "+" : "-"}
                  {formatBRL(tx.amountCents)}
                </span>
              </div>
            );
          })
        )}
      </div>

      <MobileBottomSheet
        open={Boolean(newSheet)}
        onClose={() => setNewSheet(null)}
        title={newSheet === "INCOME" ? "Nova entrada" : "Nova despesa"}
      >
        <form onSubmit={(e) => void handleSave(e)} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-soft">Valor (R$) *</label>
            <input
              inputMode="decimal"
              required
              placeholder="0,00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="h-12 w-full rounded-2xl border border-line bg-paper px-3.5 text-base font-bold tabular-nums text-ink"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-soft">Categoria</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="h-12 w-full rounded-2xl border border-line bg-paper px-3.5 text-sm text-ink"
            >
              {(newSheet === "INCOME" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            {bootstrap.paymentMethods.length > 0 ? (
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink-soft">Pagamento</label>
                <select
                  value={methodId}
                  onChange={(e) => setMethodId(e.target.value)}
                  className="h-12 w-full rounded-2xl border border-line bg-paper px-3 text-sm text-ink"
                >
                  {bootstrap.paymentMethods.map((pm) => (
                    <option key={pm.id} value={pm.id}>
                      {pm.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}
            {payload.accounts.length > 0 ? (
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink-soft">Conta</label>
                <select
                  value={accountId}
                  onChange={(e) => setAccountId(e.target.value)}
                  className="h-12 w-full rounded-2xl border border-line bg-paper px-3 text-sm text-ink"
                >
                  {payload.accounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-soft">Descrição</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ex.: Aluguel, compra de tinta, venda avulsa..."
              className="h-12 w-full rounded-2xl border border-line bg-paper px-3.5 text-sm text-ink"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="h-13 w-full rounded-2xl bg-wine text-sm font-bold text-white transition hover:bg-wine-deep disabled:opacity-55"
          >
            {saving ? "Salvando..." : "Salvar lançamento"}
          </button>
        </form>
      </MobileBottomSheet>
    </div>
  );
}

/* ============================================================================
 * 2. ESTOQUE NATIVO
 * ========================================================================== */
export type MobileStockPayload = {
  canRemove?: boolean;
  categories: { id: string; name: string }[];
  products: {
    id: string;
    name: string;
    brand: string | null;
    unit: string;
    stock: number;
    minStock: number;
    costCents: number;
    saleCents: number;
    active: boolean;
    categoryId: string | null;
    categoryName: string | null;
  }[];
  movements: {
    id: string;
    type: string;
    quantity: number;
    reason: string | null;
    productName: string;
    unit: string;
    createdAt: string;
  }[];
};

export function MobileStockModule({
  payload,
  onReload,
  onToast,
}: {
  payload: MobileStockPayload;
  onReload: () => Promise<void>;
  onToast: (msg: string) => void;
}) {
  const [tab, setTab] = useState<"ALL" | "LOW" | "MOVES">("ALL");
  const [query, setQuery] = useState("");
  const [moveTarget, setMoveTarget] = useState<MobileStockPayload["products"][number] | null>(null);
  const [moveType, setMoveType] = useState<"IN" | "OUT" | "ADJUST">("IN");
  const [moveQty, setMoveQty] = useState("1");
  const [moveReason, setMoveReason] = useState("");
  const [newProdOpen, setNewProdOpen] = useState(false);
  const [prodName, setProdName] = useState("");
  const [prodCatId, setProdCatId] = useState(payload.categories[0]?.id ?? "");
  const [prodSale, setProdSale] = useState("");
  const [prodCost, setProdCost] = useState("");
  const [prodStock, setProdStock] = useState("1");
  const [prodUnit, setProdUnit] = useState("un");
  const [saving, setSaving] = useState(false);
  const [confirmDeleteProd, setConfirmDeleteProd] = useState(false);

  const products = useMemo(() => {
    const q = query.trim().toLowerCase();
    return payload.products.filter((p) => {
      if (tab === "LOW" && p.stock > p.minStock) return false;
      if (!q) return true;
      return `${p.name} ${p.brand ?? ""} ${p.categoryName ?? ""}`.toLowerCase().includes(q);
    });
  }, [payload.products, query, tab]);

  async function handleMove(e: React.FormEvent) {
    e.preventDefault();
    if (!moveTarget) return;
    setSaving(true);
    try {
      const fd = new FormData();
      fd.set("productId", moveTarget.id);
      fd.set("type", moveType);
      fd.set("quantity", moveQty);
      fd.set("reason", moveReason || "Movimentação pelo app");
      const res = await moveStock(fd);
      if (res && "error" in res && res.error) {
        onToast(res.error);
        return;
      }
      onToast("Estoque atualizado!");
      setMoveTarget(null);
      setMoveQty("1");
      setMoveReason("");
      await onReload();
    } finally {
      setSaving(false);
    }
  }

  async function handleNewProduct(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const fd = new FormData();
      fd.set("name", prodName);
      fd.set("categoryId", prodCatId);
      fd.set("sale", prodSale || "0");
      fd.set("cost", prodCost || "0");
      fd.set("stock", prodStock || "0");
      fd.set("unit", prodUnit);
      fd.set("minStock", "2");
      const res = await upsertProduct(fd);
      if (res && "error" in res && res.error) {
        onToast(res.error);
        return;
      }
      onToast("Produto cadastrado!");
      setNewProdOpen(false);
      setProdName("");
      setProdSale("");
      setProdCost("");
      await onReload();
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteProduct() {
    if (!moveTarget) return;
    setSaving(true);
    try {
      const res = await deleteProduct(moveTarget.id);
      if (res && "error" in res && res.error) {
        onToast(res.error);
        return;
      }
      onToast("Produto excluído.");
      setConfirmDeleteProd(false);
      setMoveTarget(null);
      await onReload();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4 pb-6">
      <div className="flex items-center gap-2">
        <div className="grid flex-1 grid-cols-3 rounded-2xl border border-line bg-paper p-1">
          {(
            [
              { id: "ALL", label: "Produtos" },
              { id: "LOW", label: "Baixos" },
              { id: "MOVES", label: "Histórico" },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`min-h-[40px] rounded-xl text-xs font-bold ${
                tab === t.id ? "bg-[var(--brand-secondary,#0f172a)] text-white" : "text-ink-soft"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        {payload.categories.length > 0 ? (
          <button
            type="button"
            onClick={() => setNewProdOpen(true)}
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-wine text-white shadow-xs active:scale-95"
            aria-label="Novo produto"
          >
            <Plus size={20} />
          </button>
        ) : null}
      </div>

      {tab !== "MOVES" ? (
        <>
          <div className="relative">
            <Search
              size={16}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-soft"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar produto ou marca..."
              className="h-12 w-full rounded-2xl border border-line bg-paper pl-10 pr-4 text-sm text-ink"
            />
          </div>

          <div className="space-y-2">
            {products.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-line bg-paper p-6 text-center text-xs text-ink-soft">
                Nenhum produto encontrado.
              </div>
            ) : (
              products.map((prod) => {
                const isLow = prod.stock <= prod.minStock;
                return (
                  <button
                    key={prod.id}
                    type="button"
                    onClick={() => {
                      setConfirmDeleteProd(false);
                      setMoveType(isLow ? "IN" : "OUT");
                      setMoveTarget(prod);
                    }}
                    className="flex min-h-[72px] w-full items-center justify-between gap-3 rounded-2xl border border-line bg-paper p-3.5 text-left shadow-xs transition active:scale-[0.99]"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        {isLow ? <AlertTriangle size={14} className="shrink-0 text-amber-600" /> : null}
                        <span className="truncate text-sm font-bold text-ink">{prod.name}</span>
                      </div>
                      <p className="mt-0.5 truncate text-xs text-ink-soft">
                        {[prod.categoryName, prod.brand, formatBRL(prod.saleCents)]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <span
                        className={`inline-block rounded-xl px-2.5 py-1 text-xs font-bold tabular-nums ${
                          isLow
                            ? "bg-amber-100 text-amber-900"
                            : "bg-emerald-50 text-emerald-700"
                        }`}
                      >
                        {prod.stock} {prod.unit}
                      </span>
                      <p className="mt-0.5 text-[10px] text-ink-soft">mín. {prod.minStock}</p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </>
      ) : (
        <div className="space-y-2">
          {payload.movements.map((m) => (
            <div
              key={m.id}
              className="flex items-center justify-between rounded-2xl border border-line bg-paper p-3.5"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-ink">{m.productName}</p>
                <p className="truncate text-xs text-ink-soft">
                  {m.reason || m.type} · {new Date(m.createdAt).toLocaleDateString("pt-BR")}
                </p>
              </div>
              <span
                className={`shrink-0 text-sm font-bold tabular-nums ${
                  m.type === "IN" ? "text-emerald-700" : "text-rose-700"
                }`}
              >
                {m.type === "IN" ? "+" : m.type === "OUT" ? "-" : "="}
                {m.quantity} {m.unit}
              </span>
            </div>
          ))}
        </div>
      )}

      <MobileBottomSheet
        open={Boolean(moveTarget)}
        onClose={() => {
          setConfirmDeleteProd(false);
          setMoveTarget(null);
        }}
        title={moveTarget?.name ?? "Movimentar estoque"}
        subtitle={moveTarget ? `Atual: ${moveTarget.stock} ${moveTarget.unit}` : undefined}
      >
        <form onSubmit={(e) => void handleMove(e)} className="space-y-3.5">
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: "IN", label: "Entrada" },
                { id: "OUT", label: "Saída" },
                { id: "ADJUST", label: "Ajustar" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setMoveType(opt.id)}
                className={`min-h-[44px] rounded-xl text-xs font-bold ${
                  moveType === opt.id
                    ? "bg-[var(--brand-secondary,#0f172a)] text-white"
                    : "border border-line bg-paper text-ink"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-soft">Quantidade *</label>
            <input
              inputMode="decimal"
              required
              value={moveQty}
              onChange={(e) => setMoveQty(e.target.value)}
              className="h-12 w-full rounded-2xl border border-line bg-paper px-3.5 text-base font-bold tabular-nums text-ink"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-soft">Motivo</label>
            <input
              type="text"
              value={moveReason}
              onChange={(e) => setMoveReason(e.target.value)}
              placeholder="Ex.: Reposição de compra, uso interno..."
              className="h-12 w-full rounded-2xl border border-line bg-paper px-3.5 text-sm text-ink"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="h-13 w-full rounded-2xl bg-wine text-sm font-bold text-white"
          >
            {saving ? "Atualizando..." : "Confirmar movimentação"}
          </button>

          {payload.canRemove !== false && moveTarget ? (
            <div className="border-t border-line pt-3">
              {confirmDeleteProd ? (
                <div className="space-y-2 rounded-2xl border border-rose-200 bg-rose-50 p-3">
                  <p className="text-xs font-semibold text-rose-800">
                    Excluir &ldquo;{moveTarget.name}&rdquo; e seu histórico de estoque? Comandas antigas permanecem intactas.
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => setConfirmDeleteProd(false)}
                      className="h-10 rounded-xl border border-line bg-paper text-xs font-bold text-ink"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleDeleteProduct()}
                      className="h-10 rounded-xl bg-rose-600 text-xs font-bold text-white disabled:opacity-50"
                    >
                      {saving ? "Excluindo..." : "Confirmar exclusão"}
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setConfirmDeleteProd(true)}
                  className="flex h-11 w-full items-center justify-center gap-2 rounded-2xl border border-rose-200 bg-rose-50/70 text-xs font-bold text-rose-700"
                >
                  <Trash2 size={15} />
                  Excluir cadastro do produto
                </button>
              )}
            </div>
          ) : null}
        </form>
      </MobileBottomSheet>

      <MobileBottomSheet
        open={newProdOpen}
        onClose={() => setNewProdOpen(false)}
        title="Novo produto"
      >
        <form onSubmit={(e) => void handleNewProduct(e)} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-soft">Nome *</label>
            <input
              required
              value={prodName}
              onChange={(e) => setProdName(e.target.value)}
              className="h-12 w-full rounded-2xl border border-line bg-paper px-3.5 text-sm text-ink"
            />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink-soft">Categoria</label>
              <select
                value={prodCatId}
                onChange={(e) => setProdCatId(e.target.value)}
                className="h-12 w-full rounded-2xl border border-line bg-paper px-3 text-sm text-ink"
              >
                {payload.categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink-soft">Unidade</label>
              <select
                value={prodUnit}
                onChange={(e) => setProdUnit(e.target.value)}
                className="h-12 w-full rounded-2xl border border-line bg-paper px-3 text-sm text-ink"
              >
                {STOCK_UNITS.map((u) => (
                  <option key={u.value} value={u.value}>
                    {u.short}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink-soft">Custo</label>
              <input
                inputMode="decimal"
                placeholder="0,00"
                value={prodCost}
                onChange={(e) => setProdCost(e.target.value)}
                className="h-12 w-full rounded-2xl border border-line bg-paper px-3 text-sm text-ink"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink-soft">Venda</label>
              <input
                inputMode="decimal"
                placeholder="0,00"
                value={prodSale}
                onChange={(e) => setProdSale(e.target.value)}
                className="h-12 w-full rounded-2xl border border-line bg-paper px-3 text-sm text-ink"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink-soft">Estoque</label>
              <input
                inputMode="decimal"
                value={prodStock}
                onChange={(e) => setProdStock(e.target.value)}
                className="h-12 w-full rounded-2xl border border-line bg-paper px-3 text-sm text-ink"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="h-13 w-full rounded-2xl bg-wine text-sm font-bold text-white"
          >
            {saving ? "Salvando..." : "Cadastrar produto"}
          </button>
        </form>
      </MobileBottomSheet>
    </div>
  );
}

/* ============================================================================
 * 3. SERVIÇOS NATIVO
 * ========================================================================== */
export type MobileServicesPayload = {
  canRemove?: boolean;
  categories: { id: string; name: string }[];
  services: {
    id: string;
    name: string;
    durationMin: number;
    priceCents: number;
    commissionPct: number | null;
    active: boolean;
    favorite: boolean;
    onlineBooking: boolean;
    categoryId: string | null;
    categoryName: string | null;
  }[];
};

export function MobileServicesModule({
  payload,
  onReload,
  onToast,
}: {
  payload: MobileServicesPayload;
  onReload: () => Promise<void>;
  onToast: (msg: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [editOpen, setEditOpen] = useState(false);
  const [editingId, setEditingId] = useState("");
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [durationMin, setDurationMin] = useState("45");
  const [categoryId, setCategoryId] = useState(payload.categories[0]?.id ?? "");
  const [saving, setSaving] = useState(false);
  const [confirmDeleteSrv, setConfirmDeleteSrv] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return payload.services;
    return payload.services.filter((s) =>
      `${s.name} ${s.categoryName ?? ""}`.toLowerCase().includes(q),
    );
  }, [payload.services, query]);

  function openNew() {
    setConfirmDeleteSrv(false);
    setEditingId("");
    setName("");
    setPrice("");
    setDurationMin("45");
    setCategoryId(payload.categories[0]?.id ?? "");
    setEditOpen(true);
  }

  function openEdit(srv: MobileServicesPayload["services"][number]) {
    setConfirmDeleteSrv(false);
    setEditingId(srv.id);
    setName(srv.name);
    setPrice((srv.priceCents / 100).toFixed(2).replace(".", ","));
    setDurationMin(String(srv.durationMin));
    setCategoryId(srv.categoryId ?? "");
    setEditOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const fd = new FormData();
      if (editingId) fd.set("id", editingId);
      fd.set("name", name);
      fd.set("price", price);
      fd.set("durationMin", durationMin);
      if (categoryId) fd.set("categoryId", categoryId);
      const res = await upsertService(fd);
      if (res && "error" in res && res.error) {
        onToast(res.error);
        return;
      }
      onToast(editingId ? "Serviço atualizado!" : "Serviço cadastrado!");
      setEditOpen(false);
      await onReload();
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteService() {
    if (!editingId) return;
    setSaving(true);
    try {
      const res = await deleteService(editingId);
      if (res && "error" in res && res.error) {
        onToast(res.error);
        return;
      }
      onToast("Serviço excluído.");
      setConfirmDeleteSrv(false);
      setEditOpen(false);
      await onReload();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4 pb-6">
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search
            size={16}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-soft"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar serviço..."
            className="h-12 w-full rounded-2xl border border-line bg-paper pl-10 pr-4 text-sm text-ink"
          />
        </div>
        <button
          type="button"
          onClick={openNew}
          aria-label="Novo serviço"
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-wine text-white active:scale-95"
        >
          <Plus size={20} />
        </button>
      </div>

      <div className="space-y-2">
        {filtered.map((srv) => (
          <div
            key={srv.id}
            className={`flex items-center justify-between gap-2 rounded-2xl border border-line bg-paper p-3.5 shadow-xs ${
              srv.active ? "" : "opacity-60"
            }`}
          >
            <button
              type="button"
              onClick={() => openEdit(srv)}
              className="min-w-0 flex-1 text-left"
            >
              <div className="truncate text-sm font-bold text-ink">{srv.name}</div>
              <div className="mt-0.5 text-xs text-ink-soft">
                {srv.durationMin} min {srv.categoryName ? `· ${srv.categoryName}` : ""}
              </div>
            </button>

            <div className="flex shrink-0 items-center gap-1.5">
              <span className="text-sm font-bold tabular-nums text-wine-deep">
                {formatBRL(srv.priceCents)}
              </span>
              <button
                type="button"
                onClick={async () => {
                  await toggleServiceFavorite(srv.id);
                  await onReload();
                }}
                aria-label="Favoritar serviço"
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-sand/70 text-amber-600"
              >
                <Star size={16} fill={srv.favorite ? "currentColor" : "none"} />
              </button>
              <button
                type="button"
                onClick={async () => {
                  await toggleService(srv.id, !srv.active);
                  onToast(srv.active ? "Serviço desativado." : "Serviço ativado.");
                  await onReload();
                }}
                className={`min-h-[36px] rounded-xl px-2.5 text-[11px] font-bold ${
                  srv.active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"
                }`}
              >
                {srv.active ? "Ativo" : "Inativo"}
              </button>
            </div>
          </div>
        ))}
      </div>

      <MobileBottomSheet
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title={editingId ? "Editar serviço" : "Novo serviço"}
      >
        <form onSubmit={(e) => void handleSave(e)} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-soft">Nome *</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="h-12 w-full rounded-2xl border border-line bg-paper px-3.5 text-sm text-ink"
            />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink-soft">Preço (R$) *</label>
              <input
                required
                inputMode="decimal"
                placeholder="0,00"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="h-12 w-full rounded-2xl border border-line bg-paper px-3.5 text-sm font-bold text-ink"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink-soft">Duração (min)</label>
              <input
                type="number"
                min={5}
                value={durationMin}
                onChange={(e) => setDurationMin(e.target.value)}
                className="h-12 w-full rounded-2xl border border-line bg-paper px-3.5 text-sm font-bold text-ink"
              />
            </div>
          </div>
          {payload.categories.length > 0 ? (
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink-soft">Categoria</label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="h-12 w-full rounded-2xl border border-line bg-paper px-3.5 text-sm text-ink"
              >
                <option value="">Sem categoria</option>
                {payload.categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
          <button
            type="submit"
            disabled={saving}
            className="h-13 w-full rounded-2xl bg-wine text-sm font-bold text-white"
          >
            {saving ? "Salvando..." : "Salvar serviço"}
          </button>

          {editingId && payload.canRemove !== false ? (
            <div className="border-t border-line pt-3">
              {confirmDeleteSrv ? (
                <div className="space-y-2 rounded-2xl border border-rose-200 bg-rose-50 p-3">
                  <p className="text-xs font-semibold text-rose-800">
                    Excluir &ldquo;{name}&rdquo; do catálogo? Comandas antigas mantêm o histórico registrado.
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => setConfirmDeleteSrv(false)}
                      className="h-10 rounded-xl border border-line bg-paper text-xs font-bold text-ink"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleDeleteService()}
                      className="h-10 rounded-xl bg-rose-600 text-xs font-bold text-white disabled:opacity-50"
                    >
                      {saving ? "Excluindo..." : "Confirmar exclusão"}
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setConfirmDeleteSrv(true)}
                  className="flex h-11 w-full items-center justify-center gap-2 rounded-2xl border border-rose-200 bg-rose-50/70 text-xs font-bold text-rose-700"
                >
                  <Trash2 size={15} />
                  Excluir cadastro do serviço
                </button>
              )}
            </div>
          ) : null}
        </form>
      </MobileBottomSheet>
    </div>
  );
}

/* ============================================================================
 * 4. PACOTES NATIVO
 * ========================================================================== */
export type MobilePackagesPayload = {
  templates: {
    id: string;
    name: string;
    priceCents: number;
    sessions: number;
    validityDays: number | null;
    items: {
      type: string;
      serviceId: string | null;
      productId: string | null;
      description: string;
      quantity: number;
      unitPriceCents: number;
    }[];
  }[];
  clientPackages: {
    id: string;
    number: number;
    name: string;
    status: string;
    remaining: number;
    totalCents: number;
    clientId: string;
    clientName: string;
    purchasedAt: string;
    expiresAt: string | null;
    items: {
      id: string;
      description: string;
      totalQty: number;
      remainingQty: number;
    }[];
  }[];
};

export function MobilePackagesModule({
  payload,
  bootstrap,
  onReload,
  onToast,
}: {
  payload: MobilePackagesPayload;
  bootstrap: MobileBootstrapPayload;
  onReload: () => Promise<void>;
  onToast: (msg: string) => void;
}) {
  const [sellOpen, setSellOpen] = useState(false);
  const [clientId, setClientId] = useState(bootstrap.clients[0]?.id ?? "");
  const [templateId, setTemplateId] = useState(payload.templates[0]?.id ?? "");
  const [serviceId, setServiceId] = useState(bootstrap.services[0]?.id ?? "");
  const [qty, setQty] = useState("4");
  const [unitPrice, setUnitPrice] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("PIX");
  const [busy, setBusy] = useState<string | null>(null);

  async function handleConsume(itemId: string) {
    setBusy(itemId);
    try {
      const fd = new FormData();
      fd.set("clientPackageItemId", itemId);
      fd.set("quantity", "1");
      fd.set("notes", "Baixa pelo app");
      const res = await consumeClientPackageItemManual(fd);
      if (res && "error" in res && res.error) {
        onToast(res.error);
        return;
      }
      onToast("1 sessão baixada do pacote!");
      await onReload();
    } finally {
      setBusy(null);
    }
  }

  async function handleSell(e: React.FormEvent) {
    e.preventDefault();
    setBusy("SELL");
    try {
      const fd = new FormData();
      fd.set("clientId", clientId);
      fd.set("paymentMethod", paymentMethod);
      const tpl = payload.templates.find((t) => t.id === templateId);
      if (tpl && tpl.items.length > 0) {
        fd.set("packageId", tpl.id);
        fd.set("name", tpl.name);
        for (const item of tpl.items) {
          const id = item.type === "PRODUCT" ? item.productId : item.serviceId;
          if (!id) continue;
          fd.append("itemKey", `${item.type}:${id}`);
          fd.append("itemQty", String(item.quantity));
          fd.append("itemPrice", (item.unitPriceCents / 100).toFixed(2).replace(".", ","));
          fd.append("itemDiscount", "0");
          fd.append("itemDiscountType", "money");
        }
      } else {
        const srv = bootstrap.services.find((s) => s.id === serviceId);
        if (!srv) {
          onToast("Selecione um serviço.");
          return;
        }
        fd.append("itemKey", `SERVICE:${srv.id}`);
        fd.append("itemQty", qty || "4");
        fd.append(
          "itemPrice",
          unitPrice || (srv.priceCents / 100).toFixed(2).replace(".", ","),
        );
        fd.append("itemDiscount", "0");
        fd.append("itemDiscountType", "money");
      }

      const res = await createClientPackage(fd);
      if (res && "error" in res && res.error) {
        onToast(res.error);
        return;
      }
      onToast("Pacote vendido e lançado no financeiro!");
      setSellOpen(false);
      await onReload();
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-4 pb-6">
      <button
        type="button"
        onClick={() => setSellOpen(true)}
        className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-wine text-sm font-bold text-white shadow-xs transition active:scale-[0.98]"
      >
        <Package size={18} />
        Vender novo pacote
      </button>

      {payload.clientPackages.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-paper p-6 text-center text-xs text-ink-soft">
          Nenhum pacote vendido ainda.
        </div>
      ) : (
        <div className="space-y-3">
          {payload.clientPackages.map((cp) => (
            <div
              key={cp.id}
              className="rounded-2xl border border-line bg-paper p-4 shadow-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="rounded-lg bg-gold-soft/80 px-2 py-0.5 text-[11px] font-bold text-wine-deep">
                      #{cp.number}
                    </span>
                    <span className="truncate text-sm font-bold text-ink">{cp.clientName}</span>
                  </div>
                  <p className="mt-1 truncate text-xs text-ink-soft">
                    {cp.name} · {formatBRL(cp.totalCents)}
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                    cp.status === "ACTIVE"
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {cp.status === "ACTIVE" ? `Restam ${cp.remaining}` : cp.status}
                </span>
              </div>

              <div className="mt-3 space-y-1.5">
                {cp.items.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 rounded-xl bg-sand/65 px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-ink">{item.description}</p>
                      <p className="text-[11px] tabular-nums text-ink-soft">
                        {item.remainingQty} de {item.totalQty} disponíveis
                      </p>
                    </div>
                    {cp.status === "ACTIVE" && item.remainingQty > 0 ? (
                      <button
                        type="button"
                        disabled={busy !== null}
                        onClick={() => void handleConsume(item.id)}
                        className="flex min-h-[36px] shrink-0 items-center gap-1 rounded-xl bg-[var(--brand-secondary,#0f172a)] px-3 text-[11px] font-bold text-white active:scale-95"
                      >
                        <Minus size={12} />
                        Usar 1
                      </button>
                    ) : (
                      <CheckCircle2 size={16} className="text-emerald-600" />
                    )}
                  </div>
                ))}
              </div>

              {cp.status === "ACTIVE" ? (
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={async () => {
                    const res = await cancelClientPackage(cp.id);
                    if (res && "error" in res && res.error) onToast(res.error);
                    else {
                      onToast("Pacote cancelado.");
                      await onReload();
                    }
                  }}
                  className="mt-2.5 text-[11px] font-semibold text-rose-600 hover:underline"
                >
                  Cancelar pacote
                </button>
              ) : null}
            </div>
          ))}
        </div>
      )}

      <MobileBottomSheet open={sellOpen} onClose={() => setSellOpen(false)} title="Vender pacote">
        <form onSubmit={(e) => void handleSell(e)} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-soft">Cliente *</label>
            <select
              value={clientId}
              onChange={(e) => setClientId(e.target.value)}
              className="h-12 w-full rounded-2xl border border-line bg-paper px-3.5 text-sm text-ink"
            >
              {bootstrap.clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          {payload.templates.length > 0 ? (
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink-soft">
                Modelo pronto (ou personalizado)
              </label>
              <select
                value={templateId}
                onChange={(e) => setTemplateId(e.target.value)}
                className="h-12 w-full rounded-2xl border border-line bg-paper px-3.5 text-sm text-ink"
              >
                {payload.templates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.sessions}x · {formatBRL(t.priceCents)})
                  </option>
                ))}
                <option value="">Personalizado (escolher serviço)</option>
              </select>
            </div>
          ) : null}

          {!templateId ? (
            <>
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink-soft">Serviço</label>
                <select
                  value={serviceId}
                  onChange={(e) => setServiceId(e.target.value)}
                  className="h-12 w-full rounded-2xl border border-line bg-paper px-3.5 text-sm text-ink"
                >
                  {bootstrap.services.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({formatBRL(s.priceCents)})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink-soft">Sessões</label>
                  <input
                    type="number"
                    min={1}
                    value={qty}
                    onChange={(e) => setQty(e.target.value)}
                    className="h-12 w-full rounded-2xl border border-line bg-paper px-3.5 text-sm font-bold text-ink"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink-soft">
                    Valor unitário (opcional)
                  </label>
                  <input
                    inputMode="decimal"
                    placeholder="Preço padrão"
                    value={unitPrice}
                    onChange={(e) => setUnitPrice(e.target.value)}
                    className="h-12 w-full rounded-2xl border border-line bg-paper px-3.5 text-sm text-ink"
                  />
                </div>
              </div>
            </>
          ) : null}

          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-soft">Pagamento</label>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              className="h-12 w-full rounded-2xl border border-line bg-paper px-3.5 text-sm text-ink"
            >
              <option value="PIX">Pix</option>
              <option value="CREDIT">Cartão de Crédito</option>
              <option value="DEBIT">Cartão de Débito</option>
              <option value="CASH">Dinheiro</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={busy !== null}
            className="h-13 w-full rounded-2xl bg-wine text-sm font-bold text-white"
          >
            {busy === "SELL" ? "Finalizando venda..." : "Confirmar venda do pacote"}
          </button>
        </form>
      </MobileBottomSheet>
    </div>
  );
}
