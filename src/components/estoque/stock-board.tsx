"use client";

import { useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { FlaskConical, Pencil, Plus, Tag, Trash2, X } from "lucide-react";
import { Button, Field, Input, Select } from "@/components/ui";
import { SearchSelect } from "@/components/search-select";
import { ProductDrawer } from "@/components/estoque/product-drawer";
import { ProductCategoryDrawer } from "@/components/estoque/category-drawer";
import {
  createProductLot,
  createProductRequest,
  deleteProduct,
  deleteProductCategory,
  moveStock,
  reviewProductRequest,
} from "@/app/actions/inventory";
import { useConfirm } from "@/components/confirm-dialog";
import { REQUEST_STATUS_LABEL } from "@/lib/constants";
import { formatBRL } from "@/lib/money";
import { formatShortDate } from "@/lib/dates";
import {
  formatEquivalentUnits,
  formatStockNumber,
  formatStockQty,
  isLowStock,
  stockUnitLabel,
  unitsToStockQty,
} from "@/lib/stock";
import { cn, initials } from "@/lib/utils";
import { LowStockAlert, type LowStockAlertItem } from "@/components/avisos/salon-alerts";
import type {
  ProductCategoryRow,
  ProductFormValue,
  ProductLotValue,
  ProductRequestValue,
  StockMovementValue,
} from "@/components/estoque/types";

type Tab = "produtos" | "movimentacoes" | "categorias" | "lotes" | "solicitacoes";
type ExtraDrawer = "lote" | "solicitacao" | "movimento" | null;

export function StockBoard({
  products,
  categories,
  brands,
  services,
  lots,
  requests,
  movements = [],
  professionals,
  restock = [],
  enableWebImageSearch = true,
  showSuppliers = true,
  canRemove = true,
}: {
  products: ProductFormValue[];
  categories: ProductCategoryRow[];
  brands: string[];
  services: { id: string; name: string }[];
  lots: ProductLotValue[];
  requests: ProductRequestValue[];
  movements?: StockMovementValue[];
  professionals: { id: string; name: string }[];
  restock?: LowStockAlertItem[];
  enableWebImageSearch?: boolean;
  showSuppliers?: boolean;
  canRemove?: boolean;
}) {
  const router = useRouter();
  const confirm = useConfirm();
  const [tab, setTab] = useState<Tab>("produtos");
  const [editing, setEditing] = useState<ProductFormValue | null | undefined>(undefined);
  const [categoryEdit, setCategoryEdit] = useState<ProductCategoryRow | null | undefined>(undefined);
  const [extra, setExtra] = useState<ExtraDrawer>(null);
  const [productError, setProductError] = useState<string | null>(null);
  const [deletingProductId, setDeletingProductId] = useState<string | null>(null);
  const [categoryError, setCategoryError] = useState<string | null>(null);
  const [requestError, setRequestError] = useState<string | null>(null);
  const pendingCount = requests.filter((r) => r.status === "PENDING").length;

  async function handleDeleteProduct(product: ProductFormValue) {
    const ok = await confirm({
      title: `Excluir "${product.name}"?`,
      description:
        "O produto, seus lotes e movimentações de estoque serão removidos. Comandas antigas mantêm o histórico registrado.",
      confirmLabel: "Excluir produto",
      danger: true,
    });
    if (!ok) return;
    setProductError(null);
    setDeletingProductId(product.id);
    try {
      const result = await deleteProduct(product.id);
      if (result && "error" in result && result.error) {
        setProductError(result.error);
        return;
      }
      router.refresh();
    } finally {
      setDeletingProductId(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h1 className="font-display text-3xl">Estoque</h1>
        <div className="flex flex-wrap gap-2">
          {tab === "produtos" || tab === "movimentacoes" ? (
            <>
              <Button type="button" variant="outline" onClick={() => setExtra("movimento")}>
                Movimentar
              </Button>
              {tab === "produtos" ? (
                <Button type="button" onClick={() => setEditing(null)}>
                  <Plus size={16} />
                  Novo produto
                </Button>
              ) : null}
            </>
          ) : null}
          {tab === "categorias" ? (
            <Button type="button" onClick={() => setCategoryEdit(null)}>
              <Plus size={16} />
              Nova categoria
            </Button>
          ) : null}
          {tab === "lotes" ? (
            <Button type="button" onClick={() => setExtra("lote")}>
              <Plus size={16} />
              Novo lote
            </Button>
          ) : null}
          {tab === "solicitacoes" ? (
            <Button type="button" onClick={() => setExtra("solicitacao")}>
              <Plus size={16} />
              Nova solicitação
            </Button>
          ) : null}
        </div>
      </div>

      <LowStockAlert items={restock} always showSuppliers={showSuppliers} />

      <div className="flex flex-wrap gap-1 border-b border-line">
        <TabButton active={tab === "produtos"} onClick={() => setTab("produtos")}>
          Produtos
        </TabButton>
        <TabButton active={tab === "movimentacoes"} onClick={() => setTab("movimentacoes")}>
          Movimentações
        </TabButton>
        <TabButton active={tab === "categorias"} onClick={() => setTab("categorias")}>
          Categorias
        </TabButton>
        <TabButton active={tab === "lotes"} onClick={() => setTab("lotes")}>
          Lotes e validades
        </TabButton>
        <TabButton active={tab === "solicitacoes"} onClick={() => setTab("solicitacoes")}>
          Solicitações
          {pendingCount ? (
            <span className="ml-1 rounded-full bg-blue-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">
              {pendingCount} novo{pendingCount > 1 ? "s" : ""}
            </span>
          ) : null}
        </TabButton>
      </div>

      {tab === "produtos" ? (
        <ProductTable
          products={products}
          error={productError}
          canRemove={canRemove}
          deletingId={deletingProductId}
          onEdit={setEditing}
          onDelete={handleDeleteProduct}
        />
      ) : null}
      {tab === "movimentacoes" ? <MovementsTable movements={movements} /> : null}
      {tab === "categorias" ? (
        <CategoriesTable
          categories={categories}
          error={categoryError}
          onEdit={setCategoryEdit}
          onDelete={async (id) => {
            const ok = await confirm({
              title: "Excluir esta categoria?",
              description: "Produtos desta categoria precisam ser recategorizados antes.",
              confirmLabel: "Excluir",
              danger: true,
            });
            if (!ok) return;
            setCategoryError(null);
            const fd = new FormData();
            fd.set("id", id);
            const result = await deleteProductCategory(fd);
            if (result && "error" in result && result.error) {
              setCategoryError(result.error);
              return;
            }
            router.refresh();
          }}
        />
      ) : null}
      {tab === "lotes" ? <LotsTable lots={lots} /> : null}
      {tab === "solicitacoes" ? (
        <RequestsTable
          requests={requests}
          error={requestError}
          onReview={async (id, status) => {
            setRequestError(null);
            const result = await reviewProductRequest(id, status);
            if (result && "error" in result && result.error) {
              setRequestError(result.error);
              return;
            }
            router.refresh();
          }}
        />
      ) : null}

      {editing !== undefined ? (
        <ProductDrawer
          key={editing?.id ?? "new"}
          open
          product={editing}
          categories={categories}
          brands={brands}
          services={services}
          enableWebImageSearch={enableWebImageSearch}
          canRemove={canRemove}
          onClose={() => setEditing(undefined)}
        />
      ) : null}

      {categoryEdit !== undefined ? (
        <ProductCategoryDrawer
          key={categoryEdit?.id ?? "new-cat"}
          open
          category={categoryEdit}
          onClose={() => setCategoryEdit(undefined)}
        />
      ) : null}

      {extra === "lote" ? (
        <SimpleDrawer title="Novo lote" onClose={() => setExtra(null)} action={createProductLot}>
          <ProductLotFields products={products} />
        </SimpleDrawer>
      ) : null}

      {extra === "solicitacao" ? (
        <SimpleDrawer title="Nova solicitação" onClose={() => setExtra(null)} action={createProductRequest}>
          <Field label="Produto" required>
            <SearchSelect
              name="productId"
              required
              placeholder="Buscar produto..."
              options={products.filter((p) => p.requestAvailable).map((p) => ({ value: p.id, label: p.name }))}
            />
          </Field>
          <Field label="Profissional">
            <SearchSelect
              name="professionalId"
              placeholder="Quem solicita..."
              emptyOption={{ value: "", label: "Sem profissional" }}
              options={professionals.map((p) => ({ value: p.id, label: p.name }))}
            />
          </Field>
          <Field label="Quantidade" required>
            <Input name="quantity" type="number" min={0.01} step="any" defaultValue={1} />
          </Field>
          <Field label="Observações">
            <Input name="notes" placeholder="Uso interno, cliente..." />
          </Field>
        </SimpleDrawer>
      ) : null}

      {extra === "movimento" ? (
        <SimpleDrawer title="Movimentar estoque" onClose={() => setExtra(null)} action={moveStock} submitLabel="Registrar">
          <StockMovementFields products={products} />
        </SimpleDrawer>
      ) : null}
    </div>
  );
}

function ProductTable({
  products,
  error,
  canRemove,
  deletingId,
  onEdit,
  onDelete,
}: {
  products: ProductFormValue[];
  error: string | null;
  canRemove: boolean;
  deletingId: string | null;
  onEdit: (product: ProductFormValue) => void;
  onDelete: (product: ProductFormValue) => void;
}) {
  const rows = useMemo(() => products, [products]);
  return (
    <div className="overflow-x-auto rounded-2xl border border-line bg-white">
      {error ? <p className="border-b border-line bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p> : null}
      {rows.length === 0 ? (
        <p className="px-4 py-12 text-center text-sm text-ink-soft">Nenhum produto cadastrado.</p>
      ) : (
        <div className="min-w-[640px]">
          <div className="flex items-center border-b border-line px-4 py-2.5 text-sm font-medium text-ink-soft">
            <div className="grid flex-1 grid-cols-[1fr_160px_120px] items-center gap-2">
              <span className="pl-12">Nome</span>
              <span>Marca</span>
              <span className="text-right">Estoque</span>
            </div>
            {canRemove ? <span className="w-10 shrink-0" /> : null}
          </div>
          <ul>
            {rows.map((p) => (
              <li key={p.id} className="flex items-center border-b border-line last:border-0">
                <button
                  type="button"
                  onClick={() => onEdit(p)}
                  className="grid min-w-0 flex-1 grid-cols-[1fr_160px_120px] items-center gap-2 px-4 py-3 text-left hover:bg-slate-50"
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <span
                      className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg text-xs font-semibold text-white"
                      style={{ background: "#2563EB" }}
                    >
                      {p.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={p.imageUrl} alt="" className="h-full w-full object-cover" />
                      ) : (
                        initials(p.name)
                      )}
                    </span>
                    <span className="min-w-0">
                      <span className="flex items-center gap-2">
                        <span className="truncate font-medium text-blue-700">{p.name}</span>
                        <FlaskConical size={14} className="shrink-0 text-slate-400" />
                      </span>
                      <span className="block text-xs text-ink-soft">
                        {p.categoryName ?? "Sem categoria"}
                        {p.saleCents ? ` · ${formatBRL(p.saleCents)}` : ""}
                        {p.services.length > 0
                          ? ` · ${p.services.length} serviço${p.services.length > 1 ? "s" : ""} vinculado${p.services.length > 1 ? "s" : ""}`
                          : ""}
                      </span>
                    </span>
                  </span>
                  <span className="truncate text-sm text-ink">{p.brand ?? "—"}</span>
                  <span className="text-right">
                    <span className={cn("block text-sm font-medium", isLowStock(p.stock, p.minStock) ? "text-warn" : "")}>
                      {formatStockQty(p.stock, p.unit)}
                    </span>
                    {p.unitEquals > 1 ? (
                      <span className="block text-[11px] text-ink-soft">
                        {formatEquivalentUnits(p.stock, p.unitEquals)}
                      </span>
                    ) : null}
                    {isLowStock(p.stock, p.minStock) ? (
                      <span className="block text-xs text-warn">mín. {formatStockQty(p.minStock, p.unit)}</span>
                    ) : null}
                  </span>
                </button>
                {canRemove ? (
                  <div className="pr-3">
                    <button
                      type="button"
                      disabled={deletingId === p.id}
                      className="rounded-lg p-2 text-ink-soft hover:bg-rose-50 hover:text-rose-700 disabled:opacity-50"
                      aria-label={`Excluir produto ${p.name}`}
                      onClick={() => onDelete(p)}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function CategoriesTable({
  categories,
  error,
  onEdit,
  onDelete,
}: {
  categories: ProductCategoryRow[];
  error: string | null;
  onEdit: (category: ProductCategoryRow) => void;
  onDelete: (id: string) => void;
}) {
  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-white">
      {error ? <p className="border-b border-line px-4 py-3 text-sm text-red-600">{error}</p> : null}
      {categories.length === 0 ? (
        <p className="px-4 py-12 text-center text-sm text-ink-soft">
          Nenhuma categoria cadastrada. Crie uma para poder cadastrar produtos.
        </p>
      ) : (
        <ul>
          {categories.map((category) => (
            <li key={category.id} className="flex items-center gap-3 border-b border-line px-4 py-3 last:border-0">
              <button type="button" onClick={() => onEdit(category)} className="min-w-0 flex-1 text-left">
                <div className="font-medium text-blue-700">{category.name}</div>
                <div className="text-xs text-ink-soft">
                  {category.productCount} produto{category.productCount === 1 ? "" : "s"}
                </div>
              </button>
              <button
                type="button"
                className="rounded-lg p-2 text-ink-soft hover:bg-sand"
                aria-label="Editar categoria"
                onClick={() => onEdit(category)}
              >
                <Pencil size={16} />
              </button>
              <button
                type="button"
                className="rounded-lg p-2 text-ink-soft hover:bg-rose-50 hover:text-rose-700"
                aria-label="Excluir categoria"
                onClick={() => onDelete(category.id)}
              >
                <Trash2 size={16} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function LotsTable({ lots }: { lots: ProductLotValue[] }) {
  const [now] = useState(() => Date.now());
  if (lots.length === 0) {
    return (
      <div className="rounded-2xl border border-line bg-white px-4 py-12 text-center text-sm text-ink-soft">
        Nenhum lote cadastrado.
      </div>
    );
  }
  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-white">
      <div className="grid grid-cols-[1fr_140px_100px_120px] gap-2 border-b border-line px-4 py-2.5 text-sm font-medium text-ink-soft">
        <span>Produto</span>
        <span>Lote</span>
        <span>Qtd</span>
        <span>Validade</span>
      </div>
      <ul>
        {lots.map((lot) => {
          const expired = new Date(lot.expiresAt).getTime() < now;
          return (
            <li key={lot.id} className="grid grid-cols-[1fr_140px_100px_120px] gap-2 border-b border-line px-4 py-3 last:border-0">
              <div>
                <div className="font-medium text-blue-700">{lot.productName}</div>
                <div className="text-xs text-ink-soft">{lot.brand ?? "Sem marca"}</div>
              </div>
              <div className="text-sm">{lot.code}</div>
              <div className="text-sm">
                {lot.quantity} {stockUnitLabel(lot.unit)}
              </div>
              <div className={cn("text-sm", expired ? "text-warn" : "")}>{formatShortDate(new Date(lot.expiresAt))}</div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function MovementsTable({ movements }: { movements: StockMovementValue[] }) {
  if (movements.length === 0) {
    return (
      <div className="rounded-2xl border border-line bg-white px-4 py-12 text-center text-sm text-ink-soft">
        Nenhuma movimentação registrada ainda. Ao fechar ou faturar uma comanda com serviços vinculados, a baixa aparece aqui.
      </div>
    );
  }
  return (
    <div className="overflow-x-auto rounded-2xl border border-line bg-white">
      <table className="w-full min-w-[680px] text-sm">
        <thead className="bg-slate-50 text-left text-ink-soft">
          <tr>
            <th className="px-4 py-2.5 font-medium">Data</th>
            <th className="font-medium">Produto</th>
            <th className="font-medium">Tipo</th>
            <th className="font-medium">Quantidade</th>
            <th className="px-4 font-medium">Origem / Motivo</th>
          </tr>
        </thead>
        <tbody>
          {movements.map((move) => {
            const typeLabel =
              move.type === "OUT" ? "Saída" : move.type === "ADJUST" ? "Ajuste" : "Entrada";
            const typeClass =
              move.type === "OUT"
                ? "bg-rose-50 text-rose-700"
                : move.type === "ADJUST"
                  ? "bg-slate-100 text-slate-700"
                  : "bg-emerald-50 text-emerald-700";
            const prefix = move.type === "OUT" ? "−" : move.type === "IN" ? "+" : "=";
            return (
              <tr key={move.id} className="border-t border-line">
                <td className="whitespace-nowrap px-4 py-2.5 text-ink-soft">
                  {formatShortDate(new Date(move.createdAt))}
                </td>
                <td className="py-2.5 font-medium text-ink">{move.productName}</td>
                <td className="py-2.5">
                  <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", typeClass)}>
                    {typeLabel}
                  </span>
                </td>
                <td className="py-2.5">
                  <div className="font-medium">
                    {prefix}
                    {formatStockQty(move.quantity, move.unit)}
                  </div>
                  {move.unitEquals > 1 ? (
                    <div className="text-[11px] text-ink-soft">
                      {formatEquivalentUnits(move.quantity, move.unitEquals)}
                    </div>
                  ) : null}
                </td>
                <td className="px-4 py-2.5 text-ink-soft">
                  <div className="flex flex-wrap items-center gap-2">
                    <span>{move.reason ?? "—"}</span>
                    {move.comandaId ? (
                      <Link
                        href={`/comandas/${move.comandaId}`}
                        className="text-xs font-medium text-blue-700 hover:underline"
                      >
                        Ver comanda
                      </Link>
                    ) : null}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function RequestsTable({
  requests,
  error,
  onReview,
}: {
  requests: ProductRequestValue[];
  error: string | null;
  onReview: (id: string, status: "APPROVED" | "REJECTED") => Promise<void>;
}) {
  if (requests.length === 0) {
    return (
      <div className="rounded-2xl border border-line bg-white px-4 py-12 text-center text-sm text-ink-soft">
        Nenhuma solicitação.
      </div>
    );
  }
  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-white">
      {error ? <p className="border-b border-line bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p> : null}
      <ul>
        {requests.map((req) => (
          <li key={req.id} className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3 last:border-0">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="font-medium text-blue-700">{req.productName}</span>
                <Tag size={14} className="text-slate-400" />
              </div>
              <div className="text-xs text-ink-soft">
                {req.professionalName ?? "Recepção"} · {req.quantity} {stockUnitLabel(req.unit)} · {formatShortDate(new Date(req.createdAt))}
                {req.notes ? ` · ${req.notes}` : ""}
              </div>
            </div>
            {req.status === "PENDING" ? (
              <div className="flex gap-2">
                <Button type="button" variant="outline" onClick={() => onReview(req.id, "REJECTED")}>
                  Recusar
                </Button>
                <Button type="button" onClick={() => onReview(req.id, "APPROVED")}>
                  Aprovar
                </Button>
              </div>
            ) : (
              <span
                className={cn(
                  "rounded-full px-2.5 py-1 text-xs font-medium",
                  req.status === "APPROVED" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-ink-soft",
                )}
              >
                {REQUEST_STATUS_LABEL[req.status] ?? req.status}
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function TabButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "-mb-px flex items-center border-b-2 px-4 py-2.5 text-sm",
        active ? "border-blue-600 font-medium text-blue-600" : "border-transparent text-ink-soft hover:text-ink",
      )}
    >
      {children}
    </button>
  );
}

function SimpleDrawer({
  title,
  onClose,
  action,
  submitLabel = "Salvar",
  children,
}: {
  title: string;
  onClose: () => void;
  action: (formData: FormData) => Promise<{ error?: string } | { ok?: boolean }>;
  submitLabel?: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleAction(formData: FormData) {
    setError(null);
    setPending(true);
    try {
      const result = await action(formData);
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

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button type="button" className="absolute inset-0 bg-slate-900/40" aria-label="Fechar" onClick={onClose} />
      <aside className="relative flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button type="button" onClick={onClose} className="rounded-lg p-1 text-ink-soft hover:bg-sand" aria-label="Fechar">
            <X size={18} />
          </button>
        </div>
        <form action={handleAction} className="flex min-h-0 flex-1 flex-col">
          <div className="grid flex-1 gap-3 overflow-y-auto px-5 py-4">{children}</div>
          {error ? <p className="px-5 text-sm text-red-600">{error}</p> : null}
          <div className="flex justify-end gap-2 border-t border-line px-5 py-4">
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? "Salvando..." : submitLabel}
            </Button>
          </div>
        </form>
      </aside>
    </div>
  );
}

function StockMovementFields({ products }: { products: ProductFormValue[] }) {
  const [productId, setProductId] = useState("");
  const [quantityMode, setQuantityMode] = useState<"units" | "output">("units");
  const [quantityText, setQuantityText] = useState("1");

  const selected = products.find((p) => p.id === productId) ?? null;
  const hasYield = Boolean(selected && selected.unitEquals > 1);
  const qtyNum = Number(quantityText.replace(",", "."));
  const validQty = Number.isFinite(qtyNum) && qtyNum > 0 ? qtyNum : 0;
  const convertedQty = selected && hasYield && quantityMode === "units"
    ? unitsToStockQty(validQty, selected.unitEquals)
    : validQty;

  return (
    <>
      <Field label="Produto" required>
        <SearchSelect
          name="productId"
          required
          value={productId}
          onChange={setProductId}
          placeholder="Buscar produto..."
          options={products.map((p) => ({ value: p.id, label: p.name }))}
        />
      </Field>
      <Field label="Tipo">
        <Select name="type">
          <option value="IN">Entrada</option>
          <option value="OUT">Saída</option>
          <option value="ADJUST">Ajuste (define saldo)</option>
        </Select>
      </Field>
      {hasYield && selected ? (
        <Field label="Informar quantidade em">
          <Select
            name="quantityMode"
            value={quantityMode}
            onChange={(e) => setQuantityMode(e.target.value === "units" ? "units" : "output")}
          >
            <option value="units">
              Unidades / frascos (1 un = {formatStockNumber(selected.unitEquals)} {stockUnitLabel(selected.unit, true)})
            </option>
            <option value="output">
              {stockUnitLabel(selected.unit, true)} (registro de saída)
            </option>
          </Select>
        </Field>
      ) : (
        <input type="hidden" name="quantityMode" value="output" />
      )}
      <Field label="Quantidade">
        <Input
          name="quantity"
          inputMode="decimal"
          value={quantityText}
          onChange={(e) => setQuantityText(e.target.value)}
        />
        {selected && hasYield && validQty > 0 ? (
          <p className="mt-1 text-xs text-blue-700">
            {quantityMode === "units"
              ? `Movimenta ${formatStockQty(convertedQty, selected.unit)} no estoque.`
              : `Equivale a ${formatEquivalentUnits(validQty, selected.unitEquals)}.`}
          </p>
        ) : null}
      </Field>
      <Field label="Motivo">
        <Input name="reason" placeholder="Compra, perda, uso..." />
      </Field>
    </>
  );
}

function ProductLotFields({ products }: { products: ProductFormValue[] }) {
  const [productId, setProductId] = useState("");
  const [quantityMode, setQuantityMode] = useState<"units" | "output">("units");
  const [quantityText, setQuantityText] = useState("1");

  const selected = products.find((p) => p.id === productId) ?? null;
  const hasYield = Boolean(selected && selected.unitEquals > 1);
  const qtyNum = Number(quantityText.replace(",", "."));
  const validQty = Number.isFinite(qtyNum) && qtyNum > 0 ? qtyNum : 0;

  return (
    <>
      <Field label="Produto" required>
        <SearchSelect
          name="productId"
          required
          value={productId}
          onChange={setProductId}
          placeholder="Buscar produto..."
          options={products.map((p) => ({ value: p.id, label: p.name }))}
        />
      </Field>
      <Field label="Código do lote" required>
        <Input name="code" required placeholder="Lote / NF" />
      </Field>
      {hasYield && selected ? (
        <Field label="Informar quantidade em">
          <Select
            name="quantityMode"
            value={quantityMode}
            onChange={(e) => setQuantityMode(e.target.value === "units" ? "units" : "output")}
          >
            <option value="units">
              Unidades / frascos (1 un = {formatStockNumber(selected.unitEquals)} {stockUnitLabel(selected.unit, true)})
            </option>
            <option value="output">
              {stockUnitLabel(selected.unit, true)}
            </option>
          </Select>
        </Field>
      ) : (
        <input type="hidden" name="quantityMode" value="output" />
      )}
      <Field label="Quantidade" required>
        <Input
          name="quantity"
          inputMode="decimal"
          value={quantityText}
          onChange={(e) => setQuantityText(e.target.value)}
        />
        {selected && hasYield && validQty > 0 && quantityMode === "units" ? (
          <p className="mt-1 text-xs text-blue-700">
            Entrada de {formatStockQty(unitsToStockQty(validQty, selected.unitEquals), selected.unit)}.
          </p>
        ) : null}
      </Field>
      <Field label="Validade" required>
        <Input name="expiresAt" type="date" required />
      </Field>
    </>
  );
}
