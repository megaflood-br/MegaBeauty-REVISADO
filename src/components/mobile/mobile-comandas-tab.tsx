"use client";

import { useMemo, useState } from "react";
import {
  Check,
  CheckCircle2,
  CreditCard,
  Package,
  Pencil,
  Plus,
  Receipt,
  Scissors,
  Trash2,
  X,
} from "lucide-react";
import type { MobileBootstrapPayload, MobileComandaItem } from "@/lib/mobile-api-server";
import { formatBRL, parseBRLToCents } from "@/lib/money";
import { calendarDate, formatShortDate } from "@/lib/dates";
import { PAYMENT_LABEL, type PaymentMethod } from "@/lib/constants";
import {
  formatComandaPaymentsSummary,
  pickNextPaymentMethodKey,
  splitEvenlyCents,
  summarizeSplitPayments,
} from "@/lib/comandas";
import { createClientKey } from "@/lib/utils";
import {
  addComandaItem,
  closeComanda,
  deleteComanda,
  removeComandaItem,
  updateComandaItemPrice,
} from "@/app/actions/comandas";
import { MobileBottomSheet } from "@/components/mobile/mobile-sheet";

function centsToInput(cents: number) {
  return (Math.max(0, cents) / 100).toFixed(2).replace(".", ",");
}

function formatMobilePaymentText(comanda: MobileComandaItem): string | null {
  if (comanda.payments && comanda.payments.length > 0) {
    return formatComandaPaymentsSummary(
      comanda.payments.map((p) => ({
        label: PAYMENT_LABEL[p.label as PaymentMethod] ?? p.label,
        amountCents: p.amountCents,
      })),
      formatBRL,
    );
  }
  if (!comanda.paymentMethod) return null;
  return PAYMENT_LABEL[comanda.paymentMethod as PaymentMethod] ?? comanda.paymentMethod;
}

type ComandaFilter = "OPEN" | "CLOSED" | "ALL";

export function MobileComandasTab({
  data,
  selectedComandaId,
  onSelectComandaId,
  onOpenNewComanda,
  onRefresh,
  onToast,
}: {
  data: MobileBootstrapPayload;
  selectedComandaId: string | null;
  onSelectComandaId: (id: string | null) => void;
  onOpenNewComanda: () => void;
  onRefresh: () => Promise<void>;
  onToast: (message: string) => void;
}) {
  const [filter, setFilter] = useState<ComandaFilter>("OPEN");

  const selectedComanda = useMemo(
    () => data.comandas.find((c) => c.id === selectedComandaId) ?? null,
    [data.comandas, selectedComandaId],
  );

  const openCount = useMemo(
    () => data.comandas.filter((c) => c.status === "OPEN").length,
    [data.comandas],
  );
  const closedCount = useMemo(
    () => data.comandas.filter((c) => c.status === "CLOSED").length,
    [data.comandas],
  );

  const visibleComandas = useMemo(() => {
    if (filter === "ALL") return data.comandas;
    return data.comandas.filter((c) => c.status === filter);
  }, [data.comandas, filter]);

  return (
    <div className="space-y-4 pb-4">
      {/* Segmented filter bar */}
      <div className="flex items-center justify-between gap-2">
        <div className="grid flex-1 grid-cols-3 rounded-2xl border border-line bg-paper p-1 shadow-xs">
          {(
            [
              { id: "OPEN", label: `Abertas (${openCount})` },
              { id: "CLOSED", label: `Fechadas (${closedCount})` },
              { id: "ALL", label: "Todas" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`min-h-[42px] rounded-xl text-xs font-bold transition ${
                filter === tab.id
                  ? "bg-[var(--brand-secondary,#0f172a)] text-white shadow-xs"
                  : "text-ink-soft hover:text-ink"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Comandas list */}
      {visibleComandas.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-line bg-paper p-8 text-center">
          <Receipt size={28} className="mx-auto text-ink-soft" />
          <p className="mt-2 text-base font-bold text-ink">
            {filter === "OPEN" ? "Nenhuma comanda aberta" : "Nenhuma comanda encontrada"}
          </p>
          <p className="mt-1 text-xs text-ink-soft">
            Abra uma comanda avulsa ou pela agenda para registrar atendimentos e receber.
          </p>
          {data.permissions.comandasCreate ? (
            <button
              type="button"
              onClick={onOpenNewComanda}
              className="mt-4 inline-flex min-h-[46px] items-center gap-2 rounded-2xl bg-wine px-5 text-sm font-semibold text-white transition hover:bg-wine-deep active:scale-95"
            >
              <Plus size={18} />
              Nova comanda
            </button>
          ) : null}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-2">
          {visibleComandas.map((comanda) => {
            const isOpen = comanda.status === "OPEN";
            return (
              <button
                key={comanda.id}
                type="button"
                onClick={() => onSelectComandaId(comanda.id)}
                className="flex min-h-[82px] w-full items-center justify-between gap-3 rounded-2xl border border-line bg-paper p-4 text-left shadow-xs transition active:scale-[0.99]"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-lg px-2 py-0.5 text-[11px] font-bold tabular-nums ${
                        isOpen
                          ? "bg-gold-soft/80 text-wine-deep"
                          : "bg-emerald-50 text-emerald-700"
                      }`}
                    >
                      #{comanda.number}
                    </span>
                    <span className="truncate text-sm font-bold text-ink">
                      {comanda.clientName}
                    </span>
                  </div>
                  <p className="mt-1 truncate text-xs text-ink-soft">
                    {comanda.items.length > 0
                      ? comanda.items.map((i) => `${i.quantity > 1 ? `${i.quantity}x ` : ""}${i.description}`).join(" · ")
                      : "Toque para adicionar serviços ou produtos"}
                  </p>
                  <div className="mt-1.5 flex items-center gap-2 text-[11px] text-ink-soft">
                    <span>{isOpen ? "Aberta" : "Fechada"}</span>
                    {formatMobilePaymentText(comanda) ? (
                      <>
                        <span>·</span>
                        <span className="truncate">{formatMobilePaymentText(comanda)}</span>
                      </>
                    ) : null}
                  </div>
                </div>

                <div className="shrink-0 text-right">
                  <div className="text-base font-bold tabular-nums text-ink">
                    {formatBRL(comanda.totalCents)}
                  </div>
                  <span
                    className={`mt-1 inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                      isOpen
                        ? "bg-wine text-white"
                        : "bg-emerald-100 text-emerald-800"
                    }`}
                  >
                    {isOpen ? "Fechar" : "Ver"}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Checkout / Detail Sheet */}
      {selectedComanda ? (
        <ComandaCheckoutSheet
          key={`${selectedComanda.id}-${selectedComanda.items.length}-${selectedComanda.status}`}
          comanda={selectedComanda}
          data={data}
          onClose={() => onSelectComandaId(null)}
          onRefresh={onRefresh}
          onToast={onToast}
        />
      ) : null}
    </div>
  );
}

function ComandaCheckoutSheet({
  comanda,
  data,
  onClose,
  onRefresh,
  onToast,
}: {
  comanda: MobileComandaItem;
  data: MobileBootstrapPayload;
  onClose: () => void;
  onRefresh: () => Promise<void>;
  onToast: (message: string) => void;
}) {
  const isOpen = comanda.status === "OPEN";
  const [addKind, setAddKind] = useState<"SERVICE" | "PRODUCT">("SERVICE");
  const [selectedServiceId, setSelectedServiceId] = useState(data.services[0]?.id ?? "");
  const [selectedProductId, setSelectedProductId] = useState(data.products[0]?.id ?? "");
  const [selectedProfId, setSelectedProfId] = useState(
    comanda.professionalId || data.professionals[0]?.id || "",
  );
  const [addPriceInput, setAddPriceInput] = useState(() =>
    data.services[0] ? centsToInput(data.services[0].priceCents) : "",
  );
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editingPriceDraft, setEditingPriceDraft] = useState("");
  const [discountInput, setDiscountInput] = useState(
    comanda.discountCents > 0 ? (comanda.discountCents / 100).toFixed(2).replace(".", ",") : "",
  );
  const comandaOccurredDate = useMemo(
    () => calendarDate(new Date(comanda.occurredAt)),
    [comanda.occurredAt],
  );
  const [closedDate, setClosedDate] = useState(() => data.today);
  const isRetroactive = Boolean(closedDate && closedDate < data.today);
  const hasPastComandaDate = Boolean(
    comandaOccurredDate && comandaOccurredDate < data.today && comandaOccurredDate !== closedDate,
  );
  const [selectedMethodKey, setSelectedMethodKey] = useState(() => {
    if (data.paymentMethods.length > 0) {
      return `id:${data.paymentMethods[0].id}:${data.paymentMethods[0].code}`;
    }
    return "code:PIX";
  });
  const [splitMode, setSplitMode] = useState(false);
  const [splitRows, setSplitRows] = useState<{ key: string; methodKey: string; amount: string }[]>([]);
  const [busy, setBusy] = useState<string | null>(null);

  function syncAddPrice(kind: "SERVICE" | "PRODUCT", serviceId: string, productId: string) {
    if (kind === "SERVICE") {
      const srv = data.services.find((s) => s.id === serviceId);
      setAddPriceInput(srv ? centsToInput(srv.priceCents) : "");
    } else {
      const prod = data.products.find((p) => p.id === productId);
      setAddPriceInput(prod ? centsToInput(prod.saleCents) : "");
    }
  }

  function handleSelectAddKind(nextKind: "SERVICE" | "PRODUCT") {
    setAddKind(nextKind);
    syncAddPrice(nextKind, selectedServiceId, selectedProductId);
  }

  function handleSelectService(nextId: string) {
    setSelectedServiceId(nextId);
    syncAddPrice("SERVICE", nextId, selectedProductId);
  }

  function handleSelectProduct(nextId: string) {
    setSelectedProductId(nextId);
    syncAddPrice("PRODUCT", selectedServiceId, nextId);
  }

  const previewDiscountCents = parseBRLToCents(discountInput || "0");
  const itemsTotal = comanda.items.reduce(
    (sum, item) => sum + Math.max(0, Math.round(item.quantity * item.priceCents) - item.discountCents),
    0,
  );
  const finalTotal = Math.max(
    0,
    itemsTotal - previewDiscountCents - comanda.creditCents - comanda.cashbackCents,
  );

  const paymentOptions = useMemo(() => {
    if (data.paymentMethods.length > 0) {
      return data.paymentMethods.map((pm) => ({
        key: `id:${pm.id}:${pm.code}`,
        id: pm.id,
        code: pm.code,
        label: pm.name,
      }));
    }
    return [
      { key: "code:PIX", id: "", code: "PIX", label: "Pix" },
      { key: "code:CREDIT", id: "", code: "CREDIT", label: "Crédito" },
      { key: "code:DEBIT", id: "", code: "DEBIT", label: "Débito" },
      { key: "code:CASH", id: "", code: "CASH", label: "Dinheiro" },
    ];
  }, [data.paymentMethods]);

  async function handleAddItem() {
    setBusy("ADD");
    try {
      const fd = new FormData();
      fd.set("comandaId", comanda.id);
      fd.set("type", addKind);
      fd.set("quantity", "1");
      if (addKind === "SERVICE") {
        fd.set("serviceId", selectedServiceId);
        if (selectedProfId) fd.set("professionalId", selectedProfId);
      } else {
        fd.set("productId", selectedProductId);
      }
      if (addPriceInput.trim() !== "") {
        fd.set("price", addPriceInput.trim());
      }
      const res = await addComandaItem(fd);
      if (res && "error" in res && res.error) {
        onToast(res.error);
        return;
      }
      onToast("Item adicionado à comanda.");
      await onRefresh();
    } finally {
      setBusy(null);
    }
  }

  async function handleSaveItemPrice(itemId: string) {
    setBusy(`EDIT:${itemId}`);
    try {
      const res = await updateComandaItemPrice(itemId, editingPriceDraft);
      if (res && "error" in res && res.error) {
        onToast(res.error);
        return;
      }
      setEditingItemId(null);
      onToast("Preço atualizado.");
      await onRefresh();
    } finally {
      setBusy(null);
    }
  }

  async function handleRemoveItem(itemId: string) {
    setBusy(`DEL:${itemId}`);
    try {
      const res = await removeComandaItem(itemId);
      if (res && "error" in res && res.error) {
        onToast(res.error);
        return;
      }
      await onRefresh();
    } finally {
      setBusy(null);
    }
  }

  const [confirmDelete, setConfirmDelete] = useState(false);

  const splitSummary = useMemo(
    () =>
      summarizeSplitPayments(
        finalTotal,
        splitRows.map((r) => parseBRLToCents(r.amount)),
      ),
    [finalTotal, splitRows],
  );

  function enableSplitMode() {
    const firstKey = selectedMethodKey || paymentOptions[0]?.key || "code:PIX";
    const secondOpt = pickNextPaymentMethodKey(paymentOptions, [firstKey]);
    const secondKey = secondOpt?.key ?? firstKey;
    const [firstHalf, secondHalf] = splitEvenlyCents(finalTotal, 2);
    setSplitRows([
      { key: createClientKey(), methodKey: firstKey, amount: centsToInput(firstHalf) },
      { key: createClientKey(), methodKey: secondKey, amount: centsToInput(secondHalf) },
    ]);
    setSplitMode(true);
  }

  function addSplitRow() {
    const nextOpt = pickNextPaymentMethodKey(
      paymentOptions,
      splitRows.map((r) => r.methodKey),
    );
    setSplitRows((rows) => [
      ...rows,
      {
        key: createClientKey(),
        methodKey: nextOpt?.key ?? paymentOptions[0]?.key ?? "code:PIX",
        amount: splitSummary.remainingCents > 0 ? centsToInput(splitSummary.remainingCents) : "",
      },
    ]);
  }

  function removeSplitRow(rowKey: string) {
    const next = splitRows.filter((r) => r.key !== rowKey);
    if (next.length <= 1) {
      if (next[0]) setSelectedMethodKey(next[0].methodKey);
      setSplitRows([]);
      setSplitMode(false);
      return;
    }
    setSplitRows(next);
  }

  function splitEvenlyNow() {
    if (splitRows.length < 2 || finalTotal <= 0) return;
    const parts = splitEvenlyCents(finalTotal, splitRows.length);
    setSplitRows((rows) => rows.map((row, i) => ({ ...row, amount: centsToInput(parts[i] ?? 0) })));
  }

  async function handleCloseComanda() {
    if (splitMode && finalTotal > 0) {
      if (!splitSummary.hasValidRows) {
        onToast("Informe um valor maior que zero em cada forma de pagamento.");
        return;
      }
      if (!splitSummary.isCovered) {
        onToast(`Falta ${formatBRL(splitSummary.remainingCents)} para cobrir o total.`);
        return;
      }
    }

    setBusy("CLOSE");
    try {
      const fd = new FormData();
      fd.set("comandaId", comanda.id);
      fd.set("discount", discountInput || "0");
      if (closedDate) fd.set("closedDate", closedDate);
      if (splitMode && finalTotal > 0) {
        for (const row of splitRows) {
          const opt = paymentOptions.find((o) => o.key === row.methodKey) ?? paymentOptions[0];
          fd.append("payMethod", opt?.code || "PIX");
          fd.append("payMethodId", opt?.id || "");
          fd.append("payAmount", row.amount);
        }
      } else {
        const chosen = paymentOptions.find((opt) => opt.key === selectedMethodKey) ?? paymentOptions[0];
        fd.set("method", chosen?.code || "PIX");
        if (chosen?.id) fd.set("paymentMethodId", chosen.id);
      }
      const res = await closeComanda(fd);
      if (res && "error" in res && res.error) {
        onToast(res.error);
        return;
      }
      onToast(`Comanda #${comanda.number} fechada com sucesso!`);
      await onRefresh();
      onClose();
    } finally {
      setBusy(null);
    }
  }

  async function handleDeleteComanda() {
    setBusy("DELETE_COMANDA");
    try {
      const res = await deleteComanda(comanda.id);
      if (res && "error" in res && res.error) {
        onToast(res.error);
        return;
      }
      onToast(`Comanda #${comanda.number} excluída.`);
      await onRefresh();
      onClose();
    } finally {
      setBusy(null);
      setConfirmDelete(false);
    }
  }

  return (
    <MobileBottomSheet
      open={true}
      onClose={onClose}
      title={`Comanda #${comanda.number} · ${comanda.clientName}`}
      subtitle={isOpen ? "Aberta · Pronta para receber" : "Comanda encerrada"}
    >
      <div className="space-y-4">
        {/* Items list */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-bold uppercase tracking-wide text-ink-soft">
              Itens ({comanda.items.length})
            </div>
            {isOpen && data.permissions.comandasEdit && comanda.items.length > 0 ? (
              <span className="text-[11px] text-ink-soft">Toque no valor para editar</span>
            ) : null}
          </div>
          {comanda.items.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-line p-4 text-center text-xs text-ink-soft">
              Nenhum serviço ou produto lançado nesta comanda.
            </div>
          ) : (
            comanda.items.map((item) => {
              const isEditingThis = editingItemId === item.id;
              const lineTotalCents = Math.max(
                0,
                Math.round(item.quantity * item.priceCents) - item.discountCents,
              );
              return (
                <div
                  key={item.id}
                  className="flex flex-col gap-2 rounded-2xl border border-line bg-sand/45 px-3.5 py-2.5"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-ink">
                        {item.quantity > 1 ? `${item.quantity}x ` : ""}
                        {item.description}
                      </div>
                      <div className="text-[11px] text-ink-soft">
                        {item.type === "PRODUCT" ? "Produto" : item.professionalName || "Serviço"}
                        {item.quantity > 1 ? ` · Unit. ${formatBRL(item.priceCents)}` : ""}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      {isOpen && data.permissions.comandasEdit ? (
                        <button
                          type="button"
                          disabled={busy !== null}
                          onClick={() => {
                            setEditingItemId(item.id);
                            setEditingPriceDraft(centsToInput(item.priceCents));
                          }}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-line bg-paper px-2.5 py-1 text-sm font-bold tabular-nums text-ink transition active:scale-95"
                          title="Editar valor"
                        >
                          <span>{formatBRL(lineTotalCents)}</span>
                          <Pencil size={12} className="text-wine" />
                        </button>
                      ) : (
                        <span className="text-sm font-bold tabular-nums text-ink">
                          {formatBRL(lineTotalCents)}
                        </span>
                      )}
                      {isOpen && data.permissions.comandasEdit ? (
                        <button
                          type="button"
                          disabled={busy !== null}
                          onClick={() => void handleRemoveItem(item.id)}
                          aria-label="Remover item"
                          className="flex h-9 w-9 items-center justify-center rounded-xl text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 size={15} />
                        </button>
                      ) : null}
                    </div>
                  </div>

                  {isEditingThis ? (
                    <div className="flex items-center gap-2 border-t border-line/70 pt-2">
                      <div className="relative flex-1">
                        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-ink-soft">
                          R$
                        </span>
                        <input
                          type="text"
                          inputMode="decimal"
                          autoFocus
                          value={editingPriceDraft}
                          onFocus={(e) => e.currentTarget.select()}
                          onChange={(e) => setEditingPriceDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              void handleSaveItemPrice(item.id);
                            } else if (e.key === "Escape") {
                              setEditingItemId(null);
                            }
                          }}
                          aria-label={`Novo valor unitário de ${item.description}`}
                          className="h-10 w-full rounded-xl border border-wine/40 bg-paper pl-9 pr-3 text-right text-sm font-bold tabular-nums text-ink"
                        />
                      </div>
                      <button
                        type="button"
                        disabled={busy !== null}
                        onClick={() => void handleSaveItemPrice(item.id)}
                        aria-label="Salvar novo preço"
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-wine text-white active:scale-95 disabled:opacity-50"
                      >
                        <Check size={16} />
                      </button>
                      <button
                        type="button"
                        disabled={busy !== null}
                        onClick={() => setEditingItemId(null)}
                        aria-label="Cancelar edição de preço"
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line bg-paper text-ink-soft active:scale-95"
                      >
                        <X size={16} />
                      </button>
                    </div>
                  ) : null}
                </div>
              );
            })
          )}
        </div>

        {/* Quick add item */}
        {isOpen && data.permissions.comandasEdit ? (
          <div className="space-y-2.5 rounded-2xl border border-line bg-paper p-3.5">
            <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-sand p-1">
              <button
                type="button"
                onClick={() => handleSelectAddKind("SERVICE")}
                className={`flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg text-xs font-bold ${
                  addKind === "SERVICE" ? "bg-paper text-ink shadow-xs" : "text-ink-soft"
                }`}
              >
                <Scissors size={14} />
                Serviço
              </button>
              <button
                type="button"
                onClick={() => handleSelectAddKind("PRODUCT")}
                className={`flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg text-xs font-bold ${
                  addKind === "PRODUCT" ? "bg-paper text-ink shadow-xs" : "text-ink-soft"
                }`}
              >
                <Package size={14} />
                Produto
              </button>
            </div>

            {addKind === "SERVICE" ? (
              <div className="space-y-2">
                <select
                  value={selectedServiceId}
                  onChange={(e) => handleSelectService(e.target.value)}
                  className="h-12 w-full rounded-xl border border-line bg-paper px-3 text-sm text-ink"
                >
                  {data.services.map((srv) => (
                    <option key={srv.id} value={srv.id}>
                      {srv.name} — {formatBRL(srv.priceCents)}
                    </option>
                  ))}
                </select>
                {data.professionals.length > 0 ? (
                  <select
                    value={selectedProfId}
                    onChange={(e) => setSelectedProfId(e.target.value)}
                    className="h-11 w-full rounded-xl border border-line bg-paper px-3 text-xs text-ink"
                  >
                    {data.professionals.map((prof) => (
                      <option key={prof.id} value={prof.id}>
                        Profissional: {prof.nickname || prof.name}
                      </option>
                    ))}
                  </select>
                ) : null}
              </div>
            ) : (
              <select
                value={selectedProductId}
                onChange={(e) => handleSelectProduct(e.target.value)}
                className="h-12 w-full rounded-xl border border-line bg-paper px-3 text-sm text-ink"
              >
                {data.products.map((prod) => (
                  <option key={prod.id} value={prod.id}>
                    {prod.name} — {formatBRL(prod.saleCents)} (est: {prod.stock})
                  </option>
                ))}
              </select>
            )}

            <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-sand/40 px-3 py-2">
              <label className="text-xs font-semibold text-ink-soft" htmlFor="mobile-add-price">
                Valor na hora (R$)
              </label>
              <input
                id="mobile-add-price"
                type="text"
                inputMode="decimal"
                placeholder="0,00"
                value={addPriceInput}
                onFocus={(e) => e.currentTarget.select()}
                onChange={(e) => setAddPriceInput(e.target.value)}
                className="h-9 w-28 rounded-lg border border-line bg-paper px-2.5 text-right text-sm font-bold tabular-nums text-ink"
              />
            </div>

            <button
              type="button"
              disabled={busy !== null || (addKind === "SERVICE" ? !selectedServiceId : !selectedProductId)}
              onClick={() => void handleAddItem()}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-wine/30 bg-gold-soft/75 text-xs font-bold text-wine-deep transition active:scale-[0.98] disabled:opacity-50"
            >
              <Plus size={16} />
              {busy === "ADD" ? "Adicionando..." : "Adicionar item"}
            </button>
          </div>
        ) : null}

        {/* Checkout Payment section */}
        {isOpen && data.permissions.comandasEdit ? (
          <div className="space-y-3 rounded-2xl bg-sand/65 p-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-3">
                <label className="text-xs font-semibold text-ink-soft" htmlFor="mobile-closed-date">
                  Data de fechamento
                </label>
                <input
                  id="mobile-closed-date"
                  type="date"
                  value={closedDate}
                  onChange={(e) => setClosedDate(e.target.value)}
                  className="h-10 w-40 rounded-xl border border-line bg-paper px-3 text-sm font-semibold tabular-nums text-ink"
                />
              </div>
              {hasPastComandaDate ? (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setClosedDate(comandaOccurredDate)}
                    className="text-[11px] font-semibold text-wine"
                  >
                    Usar data da comanda ({formatShortDate(new Date(`${comandaOccurredDate}T12:00:00`))})
                  </button>
                </div>
              ) : null}
              {isRetroactive ? (
                <p className="text-[11px] font-medium text-amber-700 tabular-nums">
                  Fechamento retroativo: caixa e comissões serão registrados em{" "}
                  <strong>{formatShortDate(new Date(`${closedDate}T12:00:00`))}</strong>.
                </p>
              ) : null}
            </div>

            <div className="flex items-center justify-between gap-3">
              <label className="text-xs font-semibold text-ink-soft" htmlFor="mobile-discount">
                Desconto (R$)
              </label>
              <input
                id="mobile-discount"
                inputMode="decimal"
                placeholder="0,00"
                value={discountInput}
                onChange={(e) => setDiscountInput(e.target.value)}
                className="h-10 w-28 rounded-xl border border-line bg-paper px-3 text-right text-sm font-semibold tabular-nums text-ink"
              />
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-ink-soft">
                  <CreditCard size={14} className="text-wine" />
                  {splitMode ? "Formas de pagamento" : "Forma de pagamento"}
                </div>
                {finalTotal > 0 ? (
                  splitMode ? (
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={splitEvenlyNow}
                        className="text-xs font-semibold text-ink-soft underline-offset-2 hover:text-ink hover:underline"
                      >
                        Dividir igual
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSplitMode(false);
                          setSplitRows([]);
                        }}
                        className="text-xs font-semibold text-wine"
                      >
                        Pagamento único
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={enableSplitMode}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-wine"
                    >
                      <Plus size={13} />
                      Dividir pagamento
                    </button>
                  )
                ) : null}
              </div>

              {!splitMode ? (
                <div className="grid grid-cols-2 gap-2">
                  {paymentOptions.map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setSelectedMethodKey(opt.key)}
                      className={`min-h-[44px] rounded-xl px-3 text-xs font-bold transition ${
                        selectedMethodKey === opt.key
                          ? "bg-[var(--brand-secondary,#0f172a)] text-white"
                          : "border border-line bg-paper text-ink"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="space-y-2">
                  {splitRows.map((row, idx) => (
                    <div key={row.key} className="flex items-center gap-2">
                      <select
                        value={row.methodKey}
                        onChange={(e) =>
                          setSplitRows((list) =>
                            list.map((r) =>
                              r.key === row.key ? { ...r, methodKey: e.target.value } : r,
                            ),
                          )
                        }
                        aria-label={`Forma de pagamento ${idx + 1}`}
                        className="h-11 min-w-0 flex-1 rounded-xl border border-line bg-paper px-2.5 text-xs font-semibold text-ink"
                      >
                        {paymentOptions.map((opt) => (
                          <option key={opt.key} value={opt.key}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                      <div className="relative w-28 shrink-0">
                        <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-[11px] font-semibold text-ink-soft">
                          R$
                        </span>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={row.amount}
                          onFocus={(e) => e.currentTarget.select()}
                          onChange={(e) =>
                            setSplitRows((list) =>
                              list.map((r) =>
                                r.key === row.key
                                  ? { ...r, amount: e.target.value.replace(/[^0-9.,]/g, "") }
                                  : r,
                              ),
                            )
                          }
                          aria-label={`Valor da forma ${idx + 1}`}
                          className="h-11 w-full rounded-xl border border-line bg-paper pl-8 pr-2.5 text-right text-sm font-bold tabular-nums text-ink"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => removeSplitRow(row.key)}
                        aria-label={`Remover forma ${idx + 1}`}
                        className="flex h-11 w-10 shrink-0 items-center justify-center rounded-xl border border-line bg-paper text-rose-600 active:scale-95"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  ))}

                  {splitRows.length < 6 ? (
                    <button
                      type="button"
                      onClick={addSplitRow}
                      className="flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-wine/40 bg-paper text-xs font-semibold text-wine active:scale-[0.98]"
                    >
                      <Plus size={14} />
                      {splitSummary.remainingCents > 0
                        ? `Adicionar restante (${formatBRL(splitSummary.remainingCents)})`
                        : "Adicionar outra forma"}
                    </button>
                  ) : null}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs tabular-nums">
                    <span className="text-ink-soft">
                      Informado: <strong className="text-ink">{formatBRL(splitSummary.paidCents)}</strong>
                    </span>
                    {splitSummary.remainingCents > 0 ? (
                      <span className="font-bold text-amber-700">
                        Falta {formatBRL(splitSummary.remainingCents)}
                      </span>
                    ) : splitSummary.changeCents > 0 ? (
                      <span className="font-bold text-blue-700">
                        Troco {formatBRL(splitSummary.changeCents)}
                      </span>
                    ) : (
                      <span className="font-bold text-emerald-700">Valor fechado</span>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between border-t border-line pt-3">
              <span className="text-sm font-semibold text-ink">Total a receber</span>
              <span className="text-xl font-bold tabular-nums text-wine-deep">
                {formatBRL(finalTotal)}
              </span>
            </div>

            <button
              type="button"
              disabled={
                busy !== null ||
                comanda.items.length === 0 ||
                (splitMode && finalTotal > 0 && !splitSummary.isCovered)
              }
              onClick={() => void handleCloseComanda()}
              className="flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-wine px-4 text-sm font-bold text-white shadow-sm transition hover:bg-wine-deep active:scale-[0.98] disabled:opacity-50"
            >
              <CheckCircle2 size={19} />
              {busy === "CLOSE" ? "Fechando comanda..." : `Fechar comanda · ${formatBRL(finalTotal)}`}
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-3 rounded-2xl bg-emerald-50 px-4 py-3.5 text-emerald-900">
            <div className="min-w-0">
              <p className="text-xs font-semibold">Pagamento recebido</p>
              <p className="mt-0.5 text-xs text-emerald-700 tabular-nums">
                {formatMobilePaymentText(comanda) ?? "Encerrada"}
                {comanda.closedAt ? ` · Fechada em ${formatShortDate(new Date(comanda.closedAt))}` : ""}
              </p>
            </div>
            <span className="shrink-0 text-xl font-bold tabular-nums">{formatBRL(comanda.totalCents)}</span>
          </div>
        )}

        {data.permissions.comandasRemove && comanda.status !== "CANCELLED" ? (
          confirmDelete ? (
            <div className="space-y-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-3.5">
              <p className="text-xs font-bold text-rose-900">
                Excluir comanda #{comanda.number}?
              </p>
              <p className="text-xs text-rose-800">
                {isOpen
                  ? "A comanda será marcada como excluída e sairá das comandas em aberto."
                  : "Lançamentos financeiros, comissões pendentes, estoque, crédito, cashback e baixas de pacote desta comanda serão estornados."}
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={() => setConfirmDelete(false)}
                  className="min-h-[42px] rounded-xl border border-line bg-paper text-xs font-bold text-ink"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={() => void handleDeleteComanda()}
                  className="min-h-[42px] rounded-xl bg-rose-600 text-xs font-bold text-white disabled:opacity-50"
                >
                  {busy === "DELETE_COMANDA" ? "Excluindo..." : "Sim, excluir"}
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => setConfirmDelete(true)}
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl border border-rose-200 bg-paper text-xs font-bold text-rose-600 transition hover:bg-rose-50 active:scale-[0.98] disabled:opacity-50"
            >
              <Trash2 size={15} />
              Excluir comanda
            </button>
          )
        ) : null}
      </div>
    </MobileBottomSheet>
  );
}
