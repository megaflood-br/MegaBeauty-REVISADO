"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Pencil, Plus, Trash2, X } from "lucide-react";
import { Button, Card, Field, Input, Select } from "@/components/ui";
import { SearchSelect } from "@/components/search-select";
import { ConfirmDeleteButton } from "@/components/confirm-delete-button";
import {
  addComandaItem,
  closeComanda,
  removeComandaItemForm,
  updateComandaItemPrice,
} from "@/app/actions/comandas";
import {
  pickNextPaymentMethodKey,
  splitEvenlyCents,
  summarizeSplitPayments,
} from "@/lib/comandas";
import { formatBRL, parseBRLToCents } from "@/lib/money";
import { calendarDate, formatShortDate } from "@/lib/dates";
import { createClientKey } from "@/lib/utils";

function centsToInput(cents: number) {
  return (cents / 100).toFixed(2).replace(".", ",");
}

export function RemoveComandaItemButton({ itemId }: { itemId: string }) {
  return (
    <ConfirmDeleteButton
      title="Remover este item da comanda?"
      confirmLabel="Remover"
      ariaLabel="Remover"
      className="p-2 text-red-600"
      onConfirm={async () => {
        const form = new FormData();
        form.set("itemId", itemId);
        await removeComandaItemForm(form);
      }}
    >
      <Trash2 size={16} />
    </ConfirmDeleteButton>
  );
}

export function ComandaItemPriceCell({
  itemId,
  priceCents,
  lineTotalCents,
  quantity,
  editable,
}: {
  itemId: string;
  priceCents: number;
  lineTotalCents: number;
  quantity: number;
  editable: boolean;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(centsToInput(priceCents));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!editable) {
    return <span className="tabular-nums">{formatBRL(lineTotalCents)}</span>;
  }

  async function handleSave() {
    setError(null);
    setSaving(true);
    try {
      const res = await updateComandaItemPrice(itemId, draft);
      if (res && "error" in res && res.error) {
        setError(res.error);
        return;
      }
      setEditing(false);
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  if (editing) {
    return (
      <div className="space-y-1">
        <div className="flex items-center gap-1.5">
          <div className="relative w-28">
            <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-xs text-ink-soft">
              R$
            </span>
            <Input
              autoFocus
              inputMode="decimal"
              value={draft}
              onFocus={(e) => e.currentTarget.select()}
              onChange={(e) => setDraft(e.target.value.replace(/[^0-9.,]/g, ""))}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void handleSave();
                } else if (e.key === "Escape") {
                  setEditing(false);
                  setError(null);
                }
              }}
              className="h-9 pl-8 pr-2 text-sm tabular-nums"
              aria-label="Valor unitário"
            />
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            title="Salvar preço"
            aria-label="Salvar preço"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            <Check size={15} />
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => {
              setEditing(false);
              setError(null);
            }}
            title="Cancelar"
            aria-label="Cancelar"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line bg-white text-ink-soft hover:bg-sand"
          >
            <X size={15} />
          </button>
        </div>
        {quantity !== 1 ? (
          <p className="text-[11px] text-ink-soft">Valor unitário (x{quantity})</p>
        ) : null}
        {error ? <p className="text-xs text-red-600">{error}</p> : null}
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => {
        setDraft(centsToInput(priceCents));
        setError(null);
        setEditing(true);
      }}
      title="Clique para editar o preço deste item"
      className="group inline-flex items-center gap-1.5 rounded-lg px-2 py-1 -mx-2 text-left transition hover:bg-sand"
    >
      <span className="font-medium tabular-nums">{formatBRL(lineTotalCents)}</span>
      {quantity !== 1 ? (
        <span className="text-xs text-ink-soft">({formatBRL(priceCents)} un.)</span>
      ) : null}
      <Pencil size={13} className="text-ink-soft opacity-60 transition group-hover:text-wine group-hover:opacity-100" />
    </button>
  );
}

type PricedCatalogItem = {
  id: string;
  name: string;
  priceCents: number;
  promoPriceCents: number | null;
  promoName: string | null;
};

export function ComandaAddItemCards({
  comandaId,
  defaultProfessionalId,
  services,
  products,
  professionals,
}: {
  comandaId: string;
  defaultProfessionalId: string;
  services: PricedCatalogItem[];
  products: PricedCatalogItem[];
  professionals: { id: string; name: string }[];
}) {
  const router = useRouter();

  const [serviceId, setServiceId] = useState("");
  const [servicePrice, setServicePrice] = useState("");
  const [professionalId, setProfessionalId] = useState(defaultProfessionalId);
  const [servicePending, setServicePending] = useState(false);
  const [serviceError, setServiceError] = useState<string | null>(null);

  const [productId, setProductId] = useState("");
  const [productQty, setProductQty] = useState("1");
  const [productPrice, setProductPrice] = useState("");
  const [productPending, setProductPending] = useState(false);
  const [productError, setProductError] = useState<string | null>(null);

  function handleSelectService(nextId: string) {
    setServiceId(nextId);
    const match = services.find((s) => s.id === nextId);
    setServicePrice(match ? centsToInput(match.promoPriceCents ?? match.priceCents) : "");
  }

  function handleSelectProduct(nextId: string) {
    setProductId(nextId);
    const match = products.find((p) => p.id === nextId);
    setProductPrice(match ? centsToInput(match.promoPriceCents ?? match.priceCents) : "");
  }

  async function submitService(e: React.FormEvent) {
    e.preventDefault();
    setServiceError(null);
    setServicePending(true);
    try {
      const fd = new FormData();
      fd.set("comandaId", comandaId);
      fd.set("type", "SERVICE");
      fd.set("serviceId", serviceId);
      if (professionalId) fd.set("professionalId", professionalId);
      if (servicePrice.trim() !== "") fd.set("price", servicePrice.trim());
      const res = await addComandaItem(fd);
      if (res && "error" in res && res.error) {
        setServiceError(res.error);
        return;
      }
      setServiceId("");
      setServicePrice("");
      router.refresh();
    } finally {
      setServicePending(false);
    }
  }

  async function submitProduct(e: React.FormEvent) {
    e.preventDefault();
    setProductError(null);
    setProductPending(true);
    try {
      const fd = new FormData();
      fd.set("comandaId", comandaId);
      fd.set("type", "PRODUCT");
      fd.set("productId", productId);
      fd.set("quantity", productQty || "1");
      if (productPrice.trim() !== "") fd.set("price", productPrice.trim());
      const res = await addComandaItem(fd);
      if (res && "error" in res && res.error) {
        setProductError(res.error);
        return;
      }
      setProductId("");
      setProductQty("1");
      setProductPrice("");
      router.refresh();
    } finally {
      setProductPending(false);
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <h2 className="font-display text-xl">Adicionar serviço</h2>
        <form onSubmit={(e) => void submitService(e)} className="mt-3 grid gap-3">
          <Field label="Serviço">
            <SearchSelect
              name="serviceId"
              required
              placeholder="Buscar serviço..."
              value={serviceId}
              onChange={handleSelectService}
              options={services.map((s) => ({
                value: s.id,
                label: s.name,
                hint:
                  s.promoPriceCents != null
                    ? `${formatBRL(s.promoPriceCents)} na ${s.promoName}`
                    : formatBRL(s.priceCents),
              }))}
            />
          </Field>
          <div className="grid gap-3 sm:grid-cols-[1fr_150px]">
            <Field label="Profissional">
              <SearchSelect
                name="professionalId"
                placeholder="Buscar profissional..."
                value={professionalId}
                onChange={setProfessionalId}
                options={professionals.map((p) => ({ value: p.id, label: p.name }))}
              />
            </Field>
            <Field label="Valor (R$)">
              <div className="relative">
                <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-xs text-ink-soft">
                  R$
                </span>
                <Input
                  name="price"
                  inputMode="decimal"
                  placeholder="0,00"
                  value={servicePrice}
                  onFocus={(e) => e.currentTarget.select()}
                  onChange={(e) => setServicePrice(e.target.value.replace(/[^0-9.,]/g, ""))}
                  className="pl-9 tabular-nums"
                />
              </div>
            </Field>
          </div>
          {serviceError ? <p className="text-xs text-red-600">{serviceError}</p> : null}
          <Button type="submit" disabled={servicePending || !serviceId}>
            {servicePending ? "Incluindo..." : "Incluir serviço"}
          </Button>
        </form>
      </Card>

      <Card>
        <h2 className="font-display text-xl">Adicionar produto</h2>
        <form onSubmit={(e) => void submitProduct(e)} className="mt-3 grid gap-3">
          <Field label="Produto">
            <SearchSelect
              name="productId"
              required
              placeholder="Buscar produto..."
              value={productId}
              onChange={handleSelectProduct}
              options={products.map((p) => ({
                value: p.id,
                label: p.name,
                hint:
                  p.promoPriceCents != null
                    ? `${formatBRL(p.promoPriceCents)} na ${p.promoName}`
                    : formatBRL(p.priceCents),
              }))}
            />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Quantidade">
              <Input
                name="quantity"
                type="number"
                min={1}
                value={productQty}
                onChange={(e) => setProductQty(e.target.value)}
              />
            </Field>
            <Field label="Valor unitário (R$)">
              <div className="relative">
                <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-xs text-ink-soft">
                  R$
                </span>
                <Input
                  name="price"
                  inputMode="decimal"
                  placeholder="0,00"
                  value={productPrice}
                  onFocus={(e) => e.currentTarget.select()}
                  onChange={(e) => setProductPrice(e.target.value.replace(/[^0-9.,]/g, ""))}
                  className="pl-9 tabular-nums"
                />
              </div>
            </Field>
          </div>
          {productError ? <p className="text-xs text-red-600">{productError}</p> : null}
          <Button type="submit" disabled={productPending || !productId}>
            {productPending ? "Incluindo..." : "Incluir produto"}
          </Button>
        </form>
      </Card>
    </div>
  );
}

export function CloseComandaForm({
  comandaId,
  totalCents,
  defaultDiscountCents,
  comandaDate,
  methods,
}: {
  comandaId: string;
  totalCents: number;
  defaultDiscountCents: number;
  comandaDate?: string;
  methods: { id: string; code: string; name: string; accountName: string }[];
}) {
  const router = useRouter();
  const baseTotalCents = totalCents + Math.max(0, defaultDiscountCents);
  const todayStr = useMemo(() => calendarDate(), []);

  const methodOptions = useMemo(() => {
    if (methods.length > 0) {
      return methods.map((m) => ({
        key: `id:${m.id}`,
        id: m.id,
        code: m.code,
        label: `${m.name} · ${m.accountName}`,
        shortLabel: m.name,
      }));
    }
    return [
      { key: "code:PIX", id: "", code: "PIX", label: "Pix", shortLabel: "Pix" },
      { key: "code:CASH", id: "", code: "CASH", label: "Dinheiro", shortLabel: "Dinheiro" },
      { key: "code:CREDIT", id: "", code: "CREDIT", label: "Crédito", shortLabel: "Crédito" },
      { key: "code:DEBIT", id: "", code: "DEBIT", label: "Débito", shortLabel: "Débito" },
    ];
  }, [methods]);

  const defaultOption =
    methodOptions.find((m) => m.code === "PIX") ?? methodOptions[0];

  const [discount, setDiscount] = useState(centsToInput(defaultDiscountCents));
  const [closedDate, setClosedDate] = useState(() => todayStr);
  const [rows, setRows] = useState<{ key: string; methodKey: string; amount: string }[]>(() => [
    {
      key: createClientKey(),
      methodKey: defaultOption?.key ?? "code:PIX",
      amount: centsToInput(totalCents),
    },
  ]);
  const [autoSyncSingle, setAutoSyncSingle] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isRetroactive = Boolean(closedDate && closedDate < todayStr);
  const hasPastComandaDate = Boolean(comandaDate && comandaDate < todayStr && comandaDate !== closedDate);

  const discountCents = Math.max(0, parseBRLToCents(discount));
  const netTotalCents = Math.max(0, baseTotalCents - discountCents);

  const effectiveRows = useMemo(() => {
    if (rows.length === 1 && autoSyncSingle) {
      return [{ ...rows[0], amount: centsToInput(netTotalCents) }];
    }
    return rows;
  }, [rows, autoSyncSingle, netTotalCents]);

  const summary = useMemo(
    () =>
      summarizeSplitPayments(
        netTotalCents,
        effectiveRows.map((r) => parseBRLToCents(r.amount)),
      ),
    [netTotalCents, effectiveRows],
  );

  function handleAddPaymentRow() {
    setError(null);
    const nextMethod = pickNextPaymentMethodKey(
      methodOptions,
      effectiveRows.map((r) => r.methodKey),
    );
    const nextMethodKey = nextMethod?.key ?? defaultOption?.key ?? "code:PIX";

    if (effectiveRows.length === 1 && summary.remainingCents === 0 && netTotalCents > 0) {
      const [firstHalf, secondHalf] = splitEvenlyCents(netTotalCents, 2);
      setAutoSyncSingle(false);
      setRows([
        { ...effectiveRows[0], amount: centsToInput(firstHalf) },
        { key: createClientKey(), methodKey: nextMethodKey, amount: centsToInput(secondHalf) },
      ]);
      return;
    }

    setAutoSyncSingle(false);
    setRows([
      ...effectiveRows,
      {
        key: createClientKey(),
        methodKey: nextMethodKey,
        amount: summary.remainingCents > 0 ? centsToInput(summary.remainingCents) : "",
      },
    ]);
  }

  function handleSplitEvenly() {
    if (effectiveRows.length < 2 || netTotalCents <= 0) return;
    const parts = splitEvenlyCents(netTotalCents, effectiveRows.length);
    setAutoSyncSingle(false);
    setRows(effectiveRows.map((row, idx) => ({ ...row, amount: centsToInput(parts[idx] ?? 0) })));
    setError(null);
  }

  function handleRemoveRow(rowKey: string) {
    setError(null);
    const remainingRows = effectiveRows.filter((r) => r.key !== rowKey);
    if (remainingRows.length <= 1) {
      const only = remainingRows[0] ?? {
        key: createClientKey(),
        methodKey: defaultOption?.key ?? "code:PIX",
        amount: centsToInput(netTotalCents),
      };
      setAutoSyncSingle(true);
      setRows([{ ...only, amount: centsToInput(netTotalCents) }]);
      return;
    }
    setRows(remainingRows);
  }

  function handleUpdateRow(rowKey: string, patch: { methodKey?: string; amount?: string }) {
    setError(null);
    if (patch.amount !== undefined) {
      setAutoSyncSingle(false);
    }
    setRows(effectiveRows.map((r) => (r.key === rowKey ? { ...r, ...patch } : r)));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (netTotalCents > 0) {
      if (!summary.hasValidRows) {
        setError("Informe um valor maior que zero em cada forma de pagamento.");
        return;
      }
      if (!summary.isCovered) {
        setError(`Falta ${formatBRL(summary.remainingCents)} para cobrir o total da comanda.`);
        return;
      }
    }

    setPending(true);
    try {
      const fd = new FormData();
      fd.set("comandaId", comandaId);
      if (closedDate) fd.set("closedDate", closedDate);
      if (baseTotalCents > 0) {
        fd.set("discount", discount);
      }
      if (netTotalCents > 0) {
        for (const row of effectiveRows) {
          const opt = methodOptions.find((m) => m.key === row.methodKey) ?? defaultOption;
          fd.append("payMethod", opt?.code ?? "PIX");
          fd.append("payMethodId", opt?.id ?? "");
          fd.append("payAmount", row.amount);
        }
      } else {
        fd.set("method", "PACKAGE");
      }
      const res = await closeComanda(fd);
      if (res && "error" in res && res.error) {
        setError(res.error);
        return;
      }
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  if (baseTotalCents === 0) {
    return (
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="flex flex-col items-end gap-2 rounded-xl border border-line bg-slate-50/70 p-3.5"
      >
        <div className="flex flex-wrap items-end gap-3">
          <Field label="Data de fechamento">
            <Input
              name="closedDate"
              type="date"
              value={closedDate}
              onChange={(e) => setClosedDate(e.target.value)}
              className="bg-white tabular-nums"
            />
          </Field>
          <Button type="submit" variant="success" disabled={pending}>
            {pending ? "Fechando..." : "Fechar e dar baixa no pacote"}
          </Button>
        </div>
        {hasPastComandaDate && comandaDate ? (
          <button
            type="button"
            onClick={() => setClosedDate(comandaDate)}
            className="text-xs font-medium text-wine hover:underline"
          >
            Usar data da comanda ({formatShortDate(new Date(`${comandaDate}T12:00:00`))})
          </button>
        ) : null}
        {error ? <p className="text-xs text-red-600">{error}</p> : null}
      </form>
    );
  }

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      className="w-full max-w-2xl space-y-3 rounded-xl border border-line bg-slate-50/70 p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-semibold text-ink">Fechamento e pagamento</span>
        <div className="flex flex-wrap items-center gap-2">
          {effectiveRows.length >= 2 && netTotalCents > 0 ? (
            <button
              type="button"
              onClick={handleSplitEvenly}
              className="text-xs font-medium text-ink-soft underline-offset-2 hover:text-ink hover:underline"
            >
              Dividir igual
            </button>
          ) : null}
          {netTotalCents > 0 && effectiveRows.length < 6 ? (
            <Button
              type="button"
              variant="outline"
              onClick={handleAddPaymentRow}
              className="h-8 px-2.5 text-xs whitespace-nowrap"
            >
              <Plus size={14} />
              {summary.remainingCents > 0
                ? `Adicionar restante (${formatBRL(summary.remainingCents)})`
                : "Adicionar forma de pagamento"}
            </Button>
          ) : null}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-[170px_1fr]">
        <div className="space-y-2.5">
          <Field label="Data de fechamento">
            <Input
              name="closedDate"
              type="date"
              value={closedDate}
              onChange={(e) => setClosedDate(e.target.value)}
              className="bg-white tabular-nums"
            />
          </Field>
          {hasPastComandaDate && comandaDate ? (
            <button
              type="button"
              onClick={() => setClosedDate(comandaDate)}
              className="block text-left text-[11px] font-medium text-wine hover:underline"
            >
              Usar data da comanda ({formatShortDate(new Date(`${comandaDate}T12:00:00`))})
            </button>
          ) : null}
          <Field label="Desconto (R$)">
            <div className="relative">
              <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-xs text-ink-soft">
                R$
              </span>
              <Input
                name="discount"
                inputMode="decimal"
                value={discount}
                onFocus={(e) => e.currentTarget.select()}
                onChange={(e) => setDiscount(e.target.value.replace(/[^0-9.,]/g, ""))}
                className="bg-white pl-9 tabular-nums"
              />
            </div>
          </Field>
        </div>

        {netTotalCents > 0 ? (
          <div className="space-y-2">
            {effectiveRows.map((row, index) => (
              <div
                key={row.key}
                className="grid items-end gap-2 sm:grid-cols-[1fr_132px_auto]"
              >
                <Field label={index === 0 ? "Forma de pagamento" : `Forma ${index + 1}`}>
                  <Select
                    value={row.methodKey}
                    onChange={(e) => handleUpdateRow(row.key, { methodKey: e.target.value })}
                    className="bg-white"
                  >
                    {methodOptions.map((m) => (
                      <option key={m.key} value={m.key}>
                        {m.label}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label={index === 0 ? "Valor (R$)" : "Valor"}>
                  <div className="relative">
                    <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-xs text-ink-soft">
                      R$
                    </span>
                    <Input
                      inputMode="decimal"
                      value={row.amount}
                      onFocus={(e) => e.currentTarget.select()}
                      onChange={(e) =>
                        handleUpdateRow(row.key, {
                          amount: e.target.value.replace(/[^0-9.,]/g, ""),
                        })
                      }
                      className="bg-white pl-9 text-right tabular-nums"
                      aria-label={`Valor da forma de pagamento ${index + 1}`}
                    />
                  </div>
                </Field>
                {effectiveRows.length > 1 ? (
                  <button
                    type="button"
                    onClick={() => handleRemoveRow(row.key)}
                    aria-label={`Remover forma de pagamento ${index + 1}`}
                    title="Remover forma de pagamento"
                    className="flex h-11 w-10 items-center justify-center rounded-lg border border-line bg-white text-ink-soft hover:bg-sand hover:text-red-600"
                  >
                    <Trash2 size={15} />
                  </button>
                ) : (
                  <div className="hidden sm:block" />
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="flex items-end pb-2 text-sm text-ink-soft">
            Desconto cobre 100% da comanda.
          </div>
        )}
      </div>

      {isRetroactive ? (
        <p className="text-xs text-amber-700 tabular-nums">
          Fechamento retroativo: caixa e comissões serão registrados em{" "}
          <strong>{formatShortDate(new Date(`${closedDate}T12:00:00`))}</strong>.
        </p>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums">
          <span className="text-ink-soft">
            Total a pagar: <strong className="text-ink">{formatBRL(netTotalCents)}</strong>
          </span>
          {netTotalCents > 0 ? (
            <>
              <span aria-hidden="true" className="text-ink-soft">·</span>
              <span className="text-ink-soft">
                Informado: <strong className="text-ink">{formatBRL(summary.paidCents)}</strong>
              </span>
              <span aria-hidden="true" className="text-ink-soft">·</span>
              {summary.remainingCents > 0 ? (
                <span className="font-semibold text-amber-700">
                  Falta {formatBRL(summary.remainingCents)}
                </span>
              ) : summary.changeCents > 0 ? (
                <span className="font-semibold text-blue-700">
                  Troco {formatBRL(summary.changeCents)}
                </span>
              ) : (
                <span className="font-semibold text-emerald-700">Valor fechado</span>
              )}
            </>
          ) : null}
        </div>
        <Button
          type="submit"
          variant="success"
          disabled={pending || (netTotalCents > 0 && !summary.isCovered)}
          className="whitespace-nowrap"
        >
          {pending
            ? "Fechando..."
            : netTotalCents === 0
              ? "Fechar comanda"
              : `Fechar comanda · ${formatBRL(netTotalCents)}`}
        </Button>
      </div>

      {error ? <p className="text-xs text-red-600">{error}</p> : null}
    </form>
  );
}
