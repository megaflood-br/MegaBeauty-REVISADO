"use client";

import { useRef, useState, type InputHTMLAttributes } from "react";
import { useRouter } from "next/navigation";
import { ImageIcon, Info, Trash2, X } from "lucide-react";
import { Button, Field, Input, Select, Textarea } from "@/components/ui";
import { useConfirm } from "@/components/confirm-dialog";
import { SearchSelect } from "@/components/search-select";
import { WebImagePicker } from "@/components/web-image-picker";
import { deleteService, saveServiceCategory, upsertService } from "@/app/actions/services";
import { DURATION_OPTIONS } from "@/lib/constants";
import { minutesToLabel } from "@/lib/dates";
import { formatBRL } from "@/lib/money";
import { readProductPhoto } from "@/lib/product-photo";
import { formatEquivalentUnits, formatStockQty, stockUnitLabel } from "@/lib/stock";
import { cn, initials } from "@/lib/utils";
import { parseServiceKnowledge, serializeServiceKnowledge, type ServiceKnowledge } from "@/lib/service-knowledge";
import { ServiceKnowledgeEditor } from "@/components/servicos/service-knowledge-editor";
import type { ServiceFormValue } from "@/components/servicos/types";

const TABS = [
  { id: "cadastro", label: "Cadastro" },
  { id: "ia", label: "Base IA (WhatsApp)" },
  { id: "configuracoes", label: "Configurações" },
  { id: "cashback", label: "Cashback" },
  { id: "cuidados", label: "Cuidados" },
  { id: "retorno", label: "Retorno" },
  { id: "comissoes", label: "Comissões e Auxiliares" },
  { id: "personalizar", label: "Personalizar" },
  { id: "produtos", label: "Produtos consumidos" },
  { id: "nota", label: "Configurar nota fiscal" },
] as const;

function centsToInput(cents: number) {
  return (cents / 100).toFixed(2).replace(".", ",");
}

export function ServiceDrawer({
  open,
  service,
  categories,
  products,
  enableWebImageSearch = true,
  canCreateCategory = true,
  canRemove = true,
  onClose,
}: {
  open: boolean;
  service: ServiceFormValue | null;
  categories: { id: string; name: string }[];
  products: { id: string; name: string; unit?: string; unitEquals?: number; costCents?: number }[];
  enableWebImageSearch?: boolean;
  canCreateCategory?: boolean;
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
  const [categoryList, setCategoryList] = useState(categories);
  const [categoryId, setCategoryId] = useState(service?.categoryId ?? "");
  const [addingCategory, setAddingCategory] = useState(false);
  const [newCategory, setNewCategory] = useState("");
  const [savingCategory, setSavingCategory] = useState(false);
  const [imageUrl, setImageUrl] = useState(service?.imageUrl ?? "");
  const [userHasCustomImage, setUserHasCustomImage] = useState(Boolean(service?.imageUrl));
  const [color, setColor] = useState(service?.color ?? "#6366F1");
  const [name, setName] = useState(service?.name ?? "");
  const [active, setActive] = useState(service?.active ?? true);
  const [online, setOnline] = useState(service?.onlineBooking ?? true);
  const [favorite, setFavorite] = useState(service?.favorite ?? false);
  const [aftercare, setAftercare] = useState(service?.aftercare ?? "");
  const [aiKnowledge, setAiKnowledge] = useState<ServiceKnowledge>(() =>
    parseServiceKnowledge(service?.aiKnowledgeJson),
  );
  const [consumed, setConsumed] = useState(
    service?.products.length
      ? service.products.map((row) => ({ productId: row.productId, quantity: String(row.quantity).replace(".", ",") }))
      : [{ productId: "", quantity: "1" }],
  );

  const durationValues = new Set(DURATION_OPTIONS);
  if (service?.durationMin) durationValues.add(service.durationMin);
  const durationOptions = [...durationValues].sort((a, b) => a - b);

  if (!open) return null;

  async function handleAction(formData: FormData) {
    setError(null);
    setPending(true);
    formData.set("active", active ? "1" : "0");
    formData.set("onlineBooking", online ? "1" : "0");
    formData.set("favorite", favorite ? "1" : "");
    formData.set("color", color);
    formData.set("imageUrl", imageUrl);
    formData.set("aftercare", aftercare);
    formData.set("aiKnowledgeJson", serializeServiceKnowledge(aiKnowledge));
    formData.set("hasConsumedProducts", "1");
    formData.delete("consumedProductId");
    formData.delete("consumedQty");
    for (const row of consumed) {
      if (!row.productId) continue;
      formData.append("consumedProductId", row.productId);
      formData.append("consumedQty", row.quantity || "1");
    }
    try {
      const result = await upsertService(formData);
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
    if (!service) return;
    const ok = await confirm({
      title: `Excluir "${service.name}"?`,
      description:
        "O serviço será removido do catálogo. Comandas antigas mantêm o histórico registrado.",
      confirmLabel: "Excluir serviço",
      danger: true,
    });
    if (!ok) return;
    setError(null);
    setDeleting(true);
    try {
      const result = await deleteService(service.id);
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
          <h2 className="text-lg font-semibold">{service ? "Editar serviço" : "Novo serviço"}</h2>
          <button type="button" onClick={onClose} className="rounded-lg p-1 text-ink-soft hover:bg-sand" aria-label="Fechar">
            <X size={18} />
          </button>
        </div>
        <form action={handleAction} className="flex min-h-0 flex-1 flex-col">
          {service ? <input type="hidden" name="id" value={service.id} /> : null}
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
                    style={{ background: imageUrl ? undefined : name ? color : "#f1f5f9" }}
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
                      kind="service"
                      name={name}
                      imageUrl={imageUrl}
                      autoFetch={!service}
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
                    {canCreateCategory ? (
                      <>
                        <button
                          type="button"
                          className="mt-1 text-left text-xs font-medium text-blue-700 underline"
                          onClick={() => setAddingCategory((openState) => !openState)}
                        >
                          {addingCategory ? "Fechar" : "+ Nova categoria"}
                        </button>
                        {addingCategory ? (
                          <div className="mt-2 flex gap-2">
                            <Input
                              value={newCategory}
                              onChange={(e) => setNewCategory(e.target.value)}
                              placeholder="Ex.: Cabelo, Unhas, Estética"
                              maxLength={80}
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
                                  const result = await saveServiceCategory(fd);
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
                                    router.refresh();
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
                      </>
                    ) : null}
                  </Field>
                  <div className="grid gap-1.5 text-sm">
                    <span className="font-medium text-ink-soft">Preço de venda</span>
                    <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-2">
                      <Select name="priceType" defaultValue={service?.priceType ?? "fixed"}>
                        <option value="fixed">Preço fixo</option>
                        <option value="from">A partir de</option>
                      </Select>
                      <PrefixedInput
                        name="price"
                        prefix="R$"
                        placeholder="0,00"
                        defaultValue={service ? centsToInput(service.priceCents) : "0,00"}
                      />
                    </div>
                  </div>
                </div>

                <div className="grid gap-3 md:grid-cols-3">
                  <Field label="Custo adicional">
                    <PrefixedInput
                      name="extraCost"
                      prefix="R$"
                      placeholder="0,00"
                      defaultValue={service?.extraCostCents ? centsToInput(service.extraCostCents) : "0,00"}
                      info="Custo extra além do preço, usado no cálculo de margem."
                    />
                  </Field>
                  <Field label="Comissão">
                    <PrefixedInput
                      name="commissionPct"
                      prefix="%"
                      placeholder="0,00"
                      defaultValue={service?.commissionPct ?? "0,00"}
                      info="Percentual de comissão do profissional neste serviço."
                    />
                  </Field>
                  <Field label="Duração">
                    <Select name="durationMin" defaultValue={String(service?.durationMin ?? 15)}>
                      {durationOptions.map((min) => (
                        <option key={min} value={min}>
                          {minutesToLabel(min)}
                        </option>
                      ))}
                    </Select>
                  </Field>
                </div>

                <Field label="Descrição">
                  <Textarea
                    name="description"
                    placeholder="Essa descrição aparecerá para o seu cliente quando ele for agendar online"
                    defaultValue={service?.description ?? ""}
                    className="min-h-28"
                  />
                </Field>
              </div>

              <div className={tab === "ia" ? "block" : "hidden"}>
                <ServiceKnowledgeEditor
                  serviceName={name}
                  value={aiKnowledge}
                  aftercare={aftercare}
                  onChange={setAiKnowledge}
                  onAftercareChange={setAftercare}
                />
              </div>

              <div className={tab === "configuracoes" ? "grid gap-4" : "hidden"}>
                <ToggleRow label="Serviço ativo" hint="Aparece na agenda e no agendamento." checked={active} onChange={setActive} />
                <ToggleRow label="Disponível no agendamento online" checked={online} onChange={setOnline} />
                <ToggleRow label="Favorito" hint="Destaca o serviço na lista." checked={favorite} onChange={setFavorite} />
              </div>

              <div className={tab === "cashback" ? "grid max-w-sm gap-3" : "hidden"}>
                <Field label="Cashback (%)">
                  <Input name="cashbackPct" placeholder="0" defaultValue={service?.cashbackPct ?? ""} />
                </Field>
                <p className="text-sm text-ink-soft">Percentual creditado ao cliente após a conclusão do serviço.</p>
              </div>

              <div className={tab === "cuidados" ? "grid gap-3" : "hidden"}>
                <Field label="Cuidados pós-atendimento">
                  <Textarea
                    name="aftercare"
                    placeholder="Orientações enviadas ao cliente depois do serviço"
                    value={aftercare}
                    onChange={(e) => setAftercare(e.target.value)}
                    className="min-h-40"
                  />
                </Field>
                <p className="text-xs text-ink-soft">
                  Este texto também é lido automaticamente pela recepcionista IA na aba <strong>Base IA (WhatsApp)</strong>.
                </p>
              </div>

              <div className={tab === "retorno" ? "grid max-w-sm gap-3" : "hidden"}>
                <Field label="Retornar após (dias)">
                  <Input name="returnAfterDays" type="number" min={0} placeholder="30" defaultValue={service?.returnAfterDays ?? ""} />
                </Field>
                <p className="text-sm text-ink-soft">Usado para lembrar o cliente de remarcar.</p>
              </div>

              <div className={tab === "comissoes" ? "grid max-w-lg gap-3" : "hidden"}>
                <p className="text-sm text-ink-soft">
                  A comissão padrão do serviço fica na aba Cadastro. Auxiliares podem ser definidos no agendamento.
                </p>
              </div>

              <div className={tab === "personalizar" ? "grid max-w-sm gap-3" : "hidden"}>
                <Field label="Cor na agenda">
                  <Input type="color" value={color} onChange={(e) => setColor(e.target.value)} />
                </Field>
              </div>

              <div className={tab === "nota" ? "grid max-w-lg gap-3" : "hidden"}>
                <Field label="Item da lista (LC 116)">
                  <Input name="fiscalCode" defaultValue={service?.fiscalCode ?? ""} placeholder="6.01" />
                </Field>
                <Field label="ISS deste serviço (%)">
                  <Input name="issPct" type="number" min={0} max={100} defaultValue={service?.issPct ?? ""} placeholder="Padrão do salão" />
                </Field>
                <p className="text-sm text-ink-soft">
                  Se vazio, a emissão usa o código e o ISS de Configurações → Fiscal.
                </p>
              </div>

              <div className={tab === "produtos" ? "grid gap-3" : "hidden"}>
                {(() => {
                  const consumedDetails = consumed.map((row) => {
                    const selectedProduct = products.find((p) => p.id === row.productId);
                    const unit = selectedProduct?.unit ?? "un";
                    const unitEquals =
                      selectedProduct?.unitEquals && selectedProduct.unitEquals > 0
                        ? selectedProduct.unitEquals
                        : 1;
                    const qtyNum = Number(String(row.quantity).replace(",", "."));
                    const validQty = Number.isFinite(qtyNum) && qtyNum > 0 ? qtyNum : 0;
                    const unitSuffix = stockUnitLabel(unit, validQty !== 1);
                    const estCostCents =
                      selectedProduct?.costCents && validQty > 0
                        ? Math.round((validQty / unitEquals) * selectedProduct.costCents)
                        : 0;
                    return { row, selectedProduct, unit, unitEquals, validQty, unitSuffix, estCostCents };
                  });

                  const totalConsumedCostCents = consumedDetails.reduce(
                    (sum, item) => sum + item.estCostCents,
                    0,
                  );
                  const activeConsumedCount = consumedDetails.filter(
                    (item) => item.selectedProduct && item.validQty > 0,
                  ).length;
                  const missingCostCount = consumedDetails.filter(
                    (item) =>
                      item.selectedProduct &&
                      item.validQty > 0 &&
                      !(item.selectedProduct.costCents && item.selectedProduct.costCents > 0),
                  ).length;

                  return (
                    <>
                      <p className="text-sm text-ink-soft">
                        Informe quanto de cada produto é consumido em 1 execução deste serviço (na unidade de saída cadastrada no produto).
                      </p>

                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-cream/60 px-4 py-3">
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-ink-soft">
                            Total de produtos consumidos por execução
                          </div>
                          <div className="mt-0.5 text-[11px] text-ink-soft tabular-nums">
                            {activeConsumedCount === 0
                              ? "Nenhum produto selecionado"
                              : activeConsumedCount === 1
                                ? "1 produto vinculado"
                                : `${activeConsumedCount} produtos vinculados`}
                            {missingCostCount > 0
                              ? ` · ${missingCostCount} sem custo cadastrado`
                              : ""}
                          </div>
                        </div>
                        <div className="font-mono text-lg font-semibold text-ink tabular-nums">
                          {formatBRL(totalConsumedCostCents)}
                        </div>
                      </div>

                      {consumedDetails.map(
                        (
                          { row, selectedProduct, unit, unitEquals, validQty, unitSuffix, estCostCents },
                          index,
                        ) => (
                          <div key={index} className="space-y-1">
                            <div className="grid gap-2 md:grid-cols-[1fr_165px_36px]">
                              <SearchSelect
                                name="consumedProductId"
                                placeholder="Buscar produto..."
                                value={row.productId}
                                onChange={(productId) =>
                                  setConsumed((rows) =>
                                    rows.map((item, i) => (i === index ? { ...item, productId } : item)),
                                  )
                                }
                                emptyOption={{ value: "", label: "Selecionar produto" }}
                                options={products.map((p) => ({
                                  value: p.id,
                                  label:
                                    p.unit && p.unit !== "un"
                                      ? `${p.name} (${stockUnitLabel(p.unit, true)})`
                                      : p.name,
                                }))}
                              />
                              <div className="relative">
                                <Input
                                  name="consumedQty"
                                  inputMode="decimal"
                                  className="pr-24"
                                  value={row.quantity}
                                  onChange={(e) =>
                                    setConsumed((rows) =>
                                      rows.map((item, i) =>
                                        i === index ? { ...item, quantity: e.target.value } : item,
                                      ),
                                    )
                                  }
                                />
                                <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-ink-soft">
                                  {unitSuffix}
                                </span>
                              </div>
                              <button
                                type="button"
                                aria-label="Remover produto"
                                onClick={() =>
                                  setConsumed((rows) =>
                                    rows.length > 1
                                      ? rows.filter((_, i) => i !== index)
                                      : [{ productId: "", quantity: "1" }],
                                  )
                                }
                                className="flex h-10 w-9 items-center justify-center rounded-xl border border-line text-ink-soft hover:bg-rose-50 hover:text-rose-700"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                            {selectedProduct && validQty > 0 ? (
                              <p className="text-[11px] text-ink-soft tabular-nums">
                                Abate {formatStockQty(validQty, unit)}
                                {unitEquals > 1 ? ` (${formatEquivalentUnits(validQty, unitEquals)})` : ""}
                                {estCostCents > 0 ? ` · custo estimado ${formatBRL(estCostCents)}` : ""}
                              </p>
                            ) : null}
                          </div>
                        ),
                      )}

                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setConsumed((rows) => [...rows, { productId: "", quantity: "1" }])}
                      >
                        Adicionar produto
                      </Button>

                      {activeConsumedCount > 0 ? (
                        <div className="flex items-center justify-between border-t border-line pt-3 text-sm">
                          <span className="font-medium text-ink-soft">Custo total estimado</span>
                          <span className="font-mono font-semibold text-ink tabular-nums">
                            {formatBRL(totalConsumedCostCents)}
                          </span>
                        </div>
                      ) : null}
                    </>
                  );
                })()}
              </div>

              {error ? <p className="mt-3 text-sm text-red-600">{error}</p> : null}
            </div>
          </div>
          <div className="flex items-center justify-between gap-2 border-t border-line px-5 py-4">
            <div>
              {service && canRemove ? (
                <Button
                  type="button"
                  variant="ghost"
                  disabled={pending || deleting}
                  onClick={() => void handleDelete()}
                  className="text-rose-700 hover:bg-rose-50 hover:text-rose-800"
                >
                  <Trash2 size={15} />
                  {deleting ? "Excluindo..." : "Excluir serviço"}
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
