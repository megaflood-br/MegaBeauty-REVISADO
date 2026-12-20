"use client";

import { useRef, useState, type InputHTMLAttributes } from "react";
import { useRouter } from "next/navigation";
import { ImageIcon, Info, Trash2, X } from "lucide-react";
import { Button, Field, Input, Select, Textarea } from "@/components/ui";
import { useConfirm } from "@/components/confirm-dialog";
import { SearchSelect } from "@/components/search-select";
import { WebImagePicker } from "@/components/web-image-picker";
import { deleteProduct, saveProductCategory, upsertProduct } from "@/app/actions/inventory";
import { STOCK_UNITS } from "@/lib/constants";
import { formatBRL, parseBRLToCents } from "@/lib/money";
import { readProductPhoto } from "@/lib/product-photo";
import {
  costPerOutputUnitCents,
  formatEquivalentUnits,
  formatStockNumber,
  formatStockQty,
  roundStockQty,
  stockQtyToUnits,
  stockUnitLabel,
  unitsToStockQty,
} from "@/lib/stock";
import { cn, initials } from "@/lib/utils";
import type { ProductFormValue } from "@/components/estoque/types";

const TABS = [
  { id: "cadastro", label: "Cadastro" },
  { id: "configuracoes", label: "Configurações" },
  { id: "cashback", label: "Cashback" },
  { id: "retorno", label: "Retorno" },
  { id: "servicos", label: "Serviços vinculados" },
  { id: "nota", label: "Configurar nota fiscal" },
] as const;

function centsToInput(cents: number) {
  return (cents / 100).toFixed(2).replace(".", ",");
}

function parseInputDecimal(raw: string, fallback = 0): number {
  const n = Number(String(raw ?? "").replace(",", ".").trim());
  return Number.isFinite(n) ? n : fallback;
}

function numberToInput(value: number): string {
  const rounded = roundStockQty(value);
  return Number.isInteger(rounded) ? String(rounded) : String(rounded).replace(".", ",");
}

export function ProductDrawer({
  open,
  product,
  categories,
  brands,
  services,
  enableWebImageSearch = true,
  canRemove = true,
  onClose,
}: {
  open: boolean;
  product: ProductFormValue | null;
  categories: { id: string; name: string }[];
  brands: string[];
  services: { id: string; name: string }[];
  enableWebImageSearch?: boolean;
  canRemove?: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const confirm = useConfirm();
  const fileRef = useRef<HTMLInputElement>(null);
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("cadastro");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [imageUrl, setImageUrl] = useState(product?.imageUrl ?? "");
  const [userHasCustomImage, setUserHasCustomImage] = useState(Boolean(product?.imageUrl));
  const [name, setName] = useState(product?.name ?? "");
  const [brand, setBrand] = useState(product?.brand ?? "");
  const [costText, setCostText] = useState(product ? centsToInput(product.costCents) : "0,00");
  const [unit, setUnit] = useState(product?.unit ?? "un");
  const [unitEqualsText, setUnitEqualsText] = useState(numberToInput(product?.unitEquals ?? 1));
  const [stockInputMode, setStockInputMode] = useState<"output" | "units">("output");
  const [stockText, setStockText] = useState(numberToInput(product?.stock ?? 0));
  const [minStockText, setMinStockText] = useState(
    numberToInput(product?.minStock && product.minStock > 0 ? product.minStock : 2),
  );
  const [active, setActive] = useState(product?.active ?? true);
  const [requestAvailable, setRequestAvailable] = useState(product?.requestAvailable ?? true);
  const [linked, setLinked] = useState(
    product?.services.length
      ? product.services.map((row) => ({ serviceId: row.serviceId, quantity: numberToInput(row.quantity) }))
      : [{ serviceId: "", quantity: "1" }],
  );
  const [categoryList, setCategoryList] = useState(categories);
  const [categoryId, setCategoryId] = useState(product?.categoryId ?? "");
  const [addingCategory, setAddingCategory] = useState(categories.length === 0);
  const [newCategory, setNewCategory] = useState("");
  const [savingCategory, setSavingCategory] = useState(false);

  const unitShort = stockUnitLabel(unit);
  const unitPlural = stockUnitLabel(unit, true);
  const parsedUnitEquals = Math.max(roundStockQty(parseInputDecimal(unitEqualsText, 1)), 0.01);
  const isFractional = unit !== "un" || parsedUnitEquals > 1;
  const effectiveStockMode = isFractional ? stockInputMode : "output";
  const parsedStockRaw = Math.max(parseInputDecimal(stockText, 0), 0);
  const stockInOutputUnits =
    effectiveStockMode === "units" && parsedUnitEquals !== 1
      ? unitsToStockQty(parsedStockRaw, parsedUnitEquals)
      : roundStockQty(parsedStockRaw);
  const parsedMinStock = Math.max(roundStockQty(parseInputDecimal(minStockText, 2)), 0);
  const parsedCostCents = parseBRLToCents(costText);
  const unitOutputCostCents = costPerOutputUnitCents(parsedCostCents, parsedUnitEquals);

  if (!open) return null;

  function handleSwitchStockMode(nextMode: "output" | "units") {
    if (nextMode === effectiveStockMode) return;
    const currentOutputQty = stockInOutputUnits;
    if (nextMode === "units") {
      setStockText(numberToInput(stockQtyToUnits(currentOutputQty, parsedUnitEquals)));
    } else {
      setStockText(numberToInput(currentOutputQty));
    }
    setStockInputMode(nextMode);
  }

  function handleUnitChange(nextUnit: string) {
    setUnit(nextUnit);
    if (nextUnit === "un") {
      setStockInputMode("output");
    }
  }

  async function handleAction(formData: FormData) {
    setError(null);
    setPending(true);
    formData.set("active", active ? "1" : "0");
    formData.set("requestAvailable", requestAvailable ? "1" : "0");
    formData.set("imageUrl", imageUrl);
    formData.set("unit", unit);
    formData.set("unitEquals", unitEqualsText);
    formData.set("stock", stockText);
    formData.set("stockInputMode", effectiveStockMode);
    formData.set("minStock", minStockText);
    formData.set("hasLinkedServices", "1");
    formData.delete("linkedServiceId");
    formData.delete("linkedQty");
    for (const row of linked) {
      if (!row.serviceId) continue;
      formData.append("linkedServiceId", row.serviceId);
      formData.append("linkedQty", row.quantity || "1");
    }
    try {
      const result = await upsertProduct(formData);
      if (result && "error" in result && result.error) {
        setError(result.error);
        return;
      }
      onClose();
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  async function handleDelete() {
    if (!product) return;
    const ok = await confirm({
      title: `Excluir "${product.name}"?`,
      description:
        "O produto, seus lotes e movimentações de estoque serão removidos. Comandas antigas mantêm o histórico registrado.",
      confirmLabel: "Excluir produto",
      danger: true,
    });
    if (!ok) return;
    setError(null);
    setDeleting(true);
    try {
      const result = await deleteProduct(product.id);
      if (result && "error" in result && result.error) {
        setError(result.error);
        return;
      }
      onClose();
      router.refresh();
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button type="button" className="absolute inset-0 bg-slate-900/40" aria-label="Fechar" onClick={onClose} />
      <aside className="relative flex h-full w-full max-w-3xl flex-col bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 className="text-lg font-semibold">{product ? "Editar produto" : "Novo produto"}</h2>
          <button type="button" onClick={onClose} className="rounded-lg p-1 text-ink-soft hover:bg-sand" aria-label="Fechar">
            <X size={18} />
          </button>
        </div>
        <form action={handleAction} className="flex min-h-0 flex-1 flex-col">
          {product ? <input type="hidden" name="id" value={product.id} /> : null}
          <div className="grid min-h-0 flex-1 lg:grid-cols-[220px_1fr]">
            <nav className="flex gap-1 overflow-x-auto border-b border-line px-2 py-3 lg:block lg:overflow-visible lg:border-r lg:border-b-0">
              {TABS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  disabled={"disabled" in item && (item as { disabled?: boolean }).disabled === true}
                  onClick={() => setTab(item.id)}
                  className={cn(
                    "flex w-full shrink-0 rounded-lg px-3 py-2 text-left text-sm whitespace-nowrap lg:rounded-none lg:border-l-2",
                    "disabled" in item && (item as { disabled?: boolean }).disabled === true
                      ? "cursor-not-allowed border-transparent text-slate-400"
                      : tab === item.id
                        ? "border-blue-600 bg-blue-50 font-medium text-blue-600 lg:bg-transparent"
                        : "border-transparent text-slate-600 hover:bg-sand",
                  )}
                >
                  {item.label}
                </button>
              ))}
            </nav>

            <div className="min-h-0 overflow-y-auto px-5 py-4">
              <div className={tab === "cadastro" ? "grid gap-4" : "hidden"}>
                <div className="flex flex-col items-center gap-2">
                  <div
                    className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-xl border border-line text-lg font-semibold"
                    style={{ background: imageUrl ? undefined : name ? "#2563EB" : "#f1f5f9" }}
                  >
                    {imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={imageUrl} alt="" className="h-full w-full object-cover" />
                    ) : name ? (
                      <span className="text-white">{initials(name)}</span>
                    ) : (
                      <ImageIcon size={28} className="text-slate-400" />
                    )}
                  </div>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = "";
                      if (!file) return;
                      void readProductPhoto(file)
                        .then((url) => {
                          setError(null);
                          setImageUrl(url);
                          setUserHasCustomImage(true);
                        })
                        .catch((err: Error) => setError(err.message));
                    }}
                  />
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <Button type="button" className="h-8 px-4 text-xs" onClick={() => fileRef.current?.click()}>
                      {imageUrl ? "Alterar" : "Enviar foto"}
                    </Button>
                    {imageUrl ? (
                      <Button
                        type="button"
                        variant="ghost"
                        className="h-8 px-3 text-xs"
                        onClick={() => {
                          setImageUrl("");
                          setUserHasCustomImage(true);
                        }}
                      >
                        Remover
                      </Button>
                    ) : null}
                  </div>
                  {enableWebImageSearch ? (
                    <WebImagePicker
                      kind="product"
                      name={name}
                      brand={brand}
                      imageUrl={imageUrl}
                      autoFetch={!product}
                      userHasCustomImage={userHasCustomImage}
                      onSelectImage={setImageUrl}
                      onManualOverride={() => setUserHasCustomImage(true)}
                      onError={setError}
                    />
                  ) : null}
                </div>

                <Field label="Nome" required>
                  <Input name="name" required placeholder="Informe o nome" value={name} onChange={(e) => setName(e.target.value)} />
                </Field>

                <div className="grid gap-3 md:grid-cols-2">
                  <Field label="Categoria" required>
                    <SearchSelect
                      name="categoryId"
                      required
                      placeholder={categoryList.length ? "Categoria" : "Cadastre uma categoria"}
                      value={categoryId}
                      onChange={setCategoryId}
                      options={categoryList.map((c) => ({ value: c.id, label: c.name }))}
                    />
                    <button
                      type="button"
                      className="mt-1 text-xs font-medium text-blue-700 underline"
                      onClick={() => setAddingCategory((open) => !open)}
                    >
                      {addingCategory ? "Fechar" : "Nova categoria"}
                    </button>
                    {addingCategory ? (
                      <div className="mt-2 flex gap-2">
                        <Input
                          value={newCategory}
                          onChange={(e) => setNewCategory(e.target.value)}
                          placeholder="Ex.: Coloração"
                        />
                        <Button
                          type="button"
                          variant="outline"
                          className="shrink-0"
                          disabled={savingCategory || !newCategory.trim()}
                          onClick={async () => {
                            setError(null);
                            setSavingCategory(true);
                            const fd = new FormData();
                            fd.set("name", newCategory.trim());
                            try {
                              const result = await saveProductCategory(fd);
                              if (result && "error" in result && result.error) {
                                setError(result.error);
                                return;
                              }
                              if (result && "id" in result && result.id && result.name) {
                                setCategoryList((list) =>
                                  list.some((item) => item.id === result.id)
                                    ? list
                                    : [...list, { id: result.id, name: result.name }],
                                );
                                setCategoryId(result.id);
                                setNewCategory("");
                                setAddingCategory(false);
                              }
                            } finally {
                              setSavingCategory(false);
                            }
                          }}
                        >
                          {savingCategory ? "..." : "Criar"}
                        </Button>
                      </div>
                    ) : null}
                  </Field>
                  <Field label="Marca">
                    <Input
                      name="brand"
                      list="product-brands"
                      placeholder="Marca"
                      value={brand}
                      onChange={(e) => setBrand(e.target.value)}
                    />
                    <datalist id="product-brands">
                      {brands.map((b) => (
                        <option key={b} value={b} />
                      ))}
                    </datalist>
                  </Field>
                  <Field label="Preço de venda">
                    <PrefixedInput name="sale" prefix="R$" placeholder="0,00" defaultValue={product ? centsToInput(product.saleCents) : "0,00"} />
                  </Field>
                  <Field label="Custo de compra (por unidade/frasco)">
                    <PrefixedInput
                      name="cost"
                      prefix="R$"
                      placeholder="0,00"
                      value={costText}
                      onChange={(e) => setCostText(e.target.value)}
                    />
                  </Field>
                </div>

                <div className="grid gap-3 md:grid-cols-2">
                  <Field label="Registro de saída" required>
                    <Select name="unit" value={unit} onChange={(e) => handleUnitChange(e.target.value)}>
                      {STOCK_UNITS.map((item) => (
                        <option key={item.value} value={item.value}>
                          {item.label}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Uma unidade equivale a">
                    <SuffixedInput
                      name="unitEquals"
                      inputMode="decimal"
                      suffix={parsedUnitEquals === 1 ? unitShort : unitPlural}
                      info={
                        unit === "app"
                          ? "Quantas aplicações/usos rende 1 frasco ou embalagem (ex.: 1 esmalte = 8 aplicações)."
                          : unit === "ml"
                            ? "Quantos ml tem 1 frasco (ex.: 1000 ml)."
                            : unit === "g"
                              ? "Quantos gramas tem 1 embalagem (ex.: 60 g)."
                              : "Quantidade de saída correspondente a 1 embalagem comprada."
                      }
                      value={unitEqualsText}
                      onChange={(e) => setUnitEqualsText(e.target.value)}
                    />
                  </Field>
                  <Field label="Estoque mínimo">
                    <SuffixedInput
                      name="minStock"
                      inputMode="decimal"
                      suffix={parsedMinStock === 1 ? unitShort : unitPlural}
                      info="Quando o saldo chegar nesse valor, o produto entra no alerta de estoque baixo."
                      value={minStockText}
                      onChange={(e) => setMinStockText(e.target.value)}
                    />
                    {isFractional && parsedUnitEquals > 1 ? (
                      <p className="mt-1 text-xs text-ink-soft">
                        Equivale a {formatEquivalentUnits(parsedMinStock, parsedUnitEquals)}.
                      </p>
                    ) : null}
                  </Field>
                  <Field label={product ? "Estoque atual" : "Estoque inicial"}>
                    <SuffixedInput
                      name="stock"
                      inputMode="decimal"
                      suffix={
                        effectiveStockMode === "units"
                          ? parsedStockRaw === 1
                            ? "unidade"
                            : "unidades"
                          : parsedStockRaw === 1
                            ? unitShort
                            : unitPlural
                      }
                      value={stockText}
                      onChange={(e) => setStockText(e.target.value)}
                    />
                    {isFractional && parsedUnitEquals > 1 ? (
                      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="text-ink-soft">
                          {effectiveStockMode === "units"
                            ? `= ${formatStockQty(stockInOutputUnits, unit)}`
                            : `= ${formatEquivalentUnits(stockInOutputUnits, parsedUnitEquals)}`}
                        </span>
                        <div className="inline-flex rounded-lg border border-line bg-slate-50 p-0.5 text-[11px]">
                          <button
                            type="button"
                            onClick={() => handleSwitchStockMode("units")}
                            className={cn(
                              "rounded-md px-2 py-0.5 font-medium transition",
                              effectiveStockMode === "units" ? "bg-white text-blue-700 shadow-xs" : "text-ink-soft hover:text-ink",
                            )}
                          >
                            Unidades
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSwitchStockMode("output")}
                            className={cn(
                              "rounded-md px-2 py-0.5 font-medium transition",
                              effectiveStockMode === "output" ? "bg-white text-blue-700 shadow-xs" : "text-ink-soft hover:text-ink",
                            )}
                          >
                            {unitPlural}
                          </button>
                        </div>
                      </div>
                    ) : null}
                  </Field>
                </div>

                {isFractional && parsedUnitEquals > 1 ? (
                  <div className="rounded-xl border border-blue-200 bg-blue-50/70 px-4 py-3 text-xs text-slate-700">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-medium text-blue-900">
                      <span>
                        1 unidade = {formatStockNumber(parsedUnitEquals)} {unitPlural}
                      </span>
                      <span>
                        Saldo: {formatStockQty(stockInOutputUnits, unit)} ({formatEquivalentUnits(stockInOutputUnits, parsedUnitEquals)})
                      </span>
                      {parsedCostCents > 0 ? (
                        <span>
                          Custo por {unitShort}: {formatBRL(unitOutputCostCents)}
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1 text-slate-600">
                      Na aba{" "}
                      <button
                        type="button"
                        onClick={() => setTab("servicos")}
                        className="font-medium text-blue-700 underline"
                      >
                        Serviços vinculados
                      </button>
                      , informe quantas {unitPlural} cada atendimento consome (ex.: 1 {unitShort} por serviço). Ao vender ou dar entrada em 1 unidade, o estoque movimenta {formatStockNumber(parsedUnitEquals)} {unitPlural} automaticamente.
                    </p>
                  </div>
                ) : (
                  <div className="rounded-xl border border-line bg-slate-50/80 px-4 py-2.5 text-xs text-ink-soft">
                    Produto rende vários atendimentos (ex.: 1 frasco de esmalte = 8 mãos)? Mude{" "}
                    <strong className="text-ink">Registro de saída</strong> para{" "}
                    <strong className="text-ink">em aplicação / uso</strong> e informe o rendimento em{" "}
                    <strong className="text-ink">Uma unidade equivale a</strong>.
                  </div>
                )}

                <ToggleRow
                  label="Disponível para solicitação"
                  hint="Profissionais podem pedir este item na aba Solicitações."
                  checked={requestAvailable}
                  onChange={setRequestAvailable}
                />

                <div className="grid gap-3 md:grid-cols-2">
                  <Field label="Preço para profissional">
                    <PrefixedInput
                      name="professionalPrice"
                      prefix="R$"
                      placeholder="0,00"
                      defaultValue={product ? centsToInput(product.professionalPriceCents) : "0,00"}
                    />
                  </Field>
                  <Field label="Custo adicional">
                    <PrefixedInput
                      name="extraCost"
                      prefix="R$"
                      placeholder="0,00"
                      defaultValue={product?.extraCostCents ? centsToInput(product.extraCostCents) : "0,00"}
                    />
                  </Field>
                  <Field label="Comissão padrão">
                    <PrefixedInput
                      name="commissionPct"
                      prefix="%"
                      placeholder="0,00"
                      defaultValue={product?.commissionPct ?? "0,00"}
                    />
                  </Field>
                  <Field label="Código do item">
                    <Input name="sku" placeholder="SKU" defaultValue={product?.sku ?? ""} />
                  </Field>
                  <Field label="Código de barras">
                    <Input name="barcode" placeholder="EAN / GTIN" defaultValue={product?.barcode ?? ""} />
                  </Field>
                </div>

                <Field label="Observações">
                  <Textarea name="notes" placeholder="Anotações" defaultValue={product?.notes ?? ""} className="min-h-28" />
                </Field>
              </div>

              <div className={tab === "configuracoes" ? "grid gap-4" : "hidden"}>
                <ToggleRow label="Produto ativo" hint="Aparece nas comandas, serviços e movimentações." checked={active} onChange={setActive} />
              </div>

              <div className={tab === "cashback" ? "grid max-w-sm gap-3" : "hidden"}>
                <Field label="Cashback (%)">
                  <Input name="cashbackPct" placeholder="0" defaultValue={product?.cashbackPct ?? ""} />
                </Field>
                <p className="text-sm text-ink-soft">Percentual creditado ao cliente na venda deste produto.</p>
              </div>

              <div className={tab === "retorno" ? "grid max-w-sm gap-3" : "hidden"}>
                <Field label="Retornar após (dias)">
                  <Input name="returnAfterDays" type="number" min={0} placeholder="30" defaultValue={product?.returnAfterDays ?? ""} />
                </Field>
                <p className="text-sm text-ink-soft">Usado para lembrar a reposição ou a próxima compra do cliente.</p>
              </div>

              <div className={tab === "nota" ? "grid max-w-lg gap-3" : "hidden"}>
                <Field label="NCM">
                  <Input name="ncm" defaultValue={product?.ncm ?? ""} placeholder="33049990" />
                </Field>
                <Field label="CFOP">
                  <Input name="cfop" defaultValue={product?.cfop ?? ""} placeholder="5102" />
                </Field>
                <p className="text-sm text-ink-soft">Usados na NFC-e / NF-e quando o produto entra na comanda.</p>
              </div>

              <div className={tab === "servicos" ? "grid gap-3" : "hidden"}>
                <div>
                  <p className="text-sm text-ink-soft">
                    Serviços que consomem este produto automaticamente ao finalizar a comanda ou atendimento.
                  </p>
                  {isFractional && parsedUnitEquals > 1 ? (
                    <p className="mt-1 text-xs text-blue-700">
                      Informe o consumo em <strong>{unitPlural}</strong> (1 unidade = {formatStockNumber(parsedUnitEquals)} {unitPlural}
                      {parsedCostCents > 0 ? ` · ${formatBRL(unitOutputCostCents)}/${unitShort}` : ""}).
                    </p>
                  ) : null}
                </div>
                {linked.map((row, index) => {
                  const rowQty = Math.max(parseInputDecimal(row.quantity, 0), 0);
                  const rowCostCents =
                    parsedCostCents > 0 && rowQty > 0
                      ? Math.round((rowQty / parsedUnitEquals) * parsedCostCents)
                      : 0;
                  return (
                    <div key={index} className="space-y-1">
                      <div className="grid gap-2 md:grid-cols-[1fr_165px_36px]">
                        <SearchSelect
                          name="linkedServiceId"
                          placeholder="Buscar serviço..."
                          value={row.serviceId}
                          onChange={(serviceId) =>
                            setLinked((rows) => rows.map((item, i) => (i === index ? { ...item, serviceId } : item)))
                          }
                          emptyOption={{ value: "", label: "Selecionar serviço" }}
                          options={services.map((s) => ({ value: s.id, label: s.name }))}
                        />
                        <SuffixedInput
                          name="linkedQty"
                          inputMode="decimal"
                          suffix={rowQty === 1 ? unitShort : unitPlural}
                          value={row.quantity}
                          onChange={(e) =>
                            setLinked((rows) =>
                              rows.map((item, i) => (i === index ? { ...item, quantity: e.target.value } : item)),
                            )
                          }
                        />
                        <button
                          type="button"
                          aria-label="Remover vínculo"
                          onClick={() =>
                            setLinked((rows) =>
                              rows.length > 1 ? rows.filter((_, i) => i !== index) : [{ serviceId: "", quantity: "1" }],
                            )
                          }
                          className="flex h-10 w-9 items-center justify-center rounded-xl border border-line text-ink-soft hover:bg-rose-50 hover:text-rose-700"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                      {row.serviceId && rowQty > 0 ? (
                        <p className="text-[11px] text-ink-soft">
                          Abate {formatStockQty(rowQty, unit)} por atendimento
                          {parsedUnitEquals > 1
                            ? ` (${formatEquivalentUnits(rowQty, parsedUnitEquals)})`
                            : ""}
                          {rowCostCents > 0 ? ` · custo estimado ${formatBRL(rowCostCents)}` : ""}
                        </p>
                      ) : null}
                    </div>
                  );
                })}
                <Button type="button" variant="outline" onClick={() => setLinked((rows) => [...rows, { serviceId: "", quantity: "1" }])}>
                  Adicionar serviço
                </Button>
              </div>

              {error ? <p className="mt-3 text-sm text-red-600">{error}</p> : null}
            </div>
          </div>
          <div className="flex items-center justify-between gap-2 border-t border-line px-5 py-4">
            <div>
              {product && canRemove ? (
                <Button
                  type="button"
                  variant="ghost"
                  disabled={pending || deleting}
                  onClick={() => void handleDelete()}
                  className="text-rose-700 hover:bg-rose-50 hover:text-rose-800"
                >
                  <Trash2 size={15} />
                  {deleting ? "Excluindo..." : "Excluir produto"}
                </Button>
              ) : null}
            </div>
            <div className="flex gap-2">
              <Button type="button" variant="ghost" onClick={onClose}>
                Cancelar
              </Button>
              <Button type="submit" disabled={pending || deleting}>
                {pending ? "Salvando..." : "Salvar"}
              </Button>
            </div>
          </div>
        </form>
      </aside>
    </div>
  );
}

function PrefixedInput({
  prefix,
  info,
  className,
  ...props
}: {
  prefix: string;
  info?: string;
} & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-ink-soft">{prefix}</span>
      <Input className={cn("pl-10", info ? "pr-9" : undefined, className)} {...props} />
      {info ? (
        <span title={info} className="absolute top-1/2 right-3 -translate-y-1/2 text-ink-soft">
          <Info size={14} aria-label={info} />
        </span>
      ) : null}
    </div>
  );
}

function SuffixedInput({
  suffix,
  info,
  className,
  ...props
}: {
  suffix: string;
  info?: string;
} & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className="relative">
      <Input className={cn("pr-24", className)} {...props} />
      <span className="absolute top-1/2 right-3 flex -translate-y-1/2 items-center gap-1 text-sm text-ink-soft">
        {info ? (
          <span title={info}>
            <Info size={14} aria-label={info} />
          </span>
        ) : null}
        <span>{suffix}</span>
      </span>
    </div>
  );
}

function ToggleRow({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-4 rounded-xl border border-line px-4 py-3">
      <div>
        <div className="text-sm font-medium">{label}</div>
        {hint ? <p className="text-xs text-ink-soft">{hint}</p> : null}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cn("relative h-6 w-11 shrink-0 rounded-full transition", checked ? "bg-blue-600" : "bg-slate-300")}
      >
        <span className={cn("absolute top-0.5 left-0.5 block h-5 w-5 rounded-full bg-white transition", checked ? "translate-x-5" : "translate-x-0")} />
      </button>
    </div>
  );
}
