"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Pencil, Trash2, X } from "lucide-react";
import { Button, Card, Field, Input, Select } from "@/components/ui";
import { SearchSelect } from "@/components/search-select";
import { ConfirmDeleteButton } from "@/components/confirm-delete-button";
import {
  addComandaItem,
  closeComanda,
  removeComandaItemForm,
  updateComandaItemPrice,
} from "@/app/actions/comandas";
import { formatBRL } from "@/lib/money";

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
  methods,
}: {
  comandaId: string;
  totalCents: number;
  defaultDiscountCents: number;
  methods: { id: string; code: string; name: string; accountName: string }[];
}) {
  const router = useRouter();
  const defaultMethodId =
    methods.find((m) => m.code === "PIX")?.id ?? methods[0]?.id ?? "";
  const [discount, setDiscount] = useState(centsToInput(defaultDiscountCents));
  const [paymentMethodId, setPaymentMethodId] = useState(defaultMethodId);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setPending(true);
    try {
      const fd = new FormData();
      fd.set("comandaId", comandaId);
      if (totalCents > 0) {
        fd.set("discount", discount);
        if (paymentMethodId) fd.set("paymentMethodId", paymentMethodId);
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

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col items-end gap-2">
      <div className="flex flex-wrap items-end gap-3">
        {totalCents > 0 ? (
          <>
            <Field label="Desconto">
              <Input
                name="discount"
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
              />
            </Field>
            <Field label="Pagamento">
              <Select
                name="paymentMethodId"
                value={paymentMethodId}
                onChange={(e) => setPaymentMethodId(e.target.value)}
              >
                {methods.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} · {m.accountName}
                  </option>
                ))}
              </Select>
            </Field>
          </>
        ) : null}
        <Button type="submit" variant="success" disabled={pending}>
          {pending
            ? "Fechando..."
            : totalCents === 0
              ? "Fechar e dar baixa no pacote"
              : "Fechar comanda"}
        </Button>
      </div>
      {error ? <p className="text-xs text-red-600">{error}</p> : null}
    </form>
  );
}
