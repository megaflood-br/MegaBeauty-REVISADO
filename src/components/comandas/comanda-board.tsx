"use client";

import { useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { CirclePlay, Plus } from "lucide-react";
import { Badge, Button, Input } from "@/components/ui";
import { ComandaDrawer } from "@/components/comandas/comanda-drawer";
import { DeleteComandaButton } from "@/components/comandas/delete-comanda-button";
import { ReopenComandaButton } from "@/components/comandas/reopen-comanda-button";
import { formatBRL } from "@/lib/money";
import { formatShortDate } from "@/lib/dates";
import { formatComandaPaymentsSummary } from "@/lib/comandas";
import { COMANDA_STATUS_COLOR, COMANDA_STATUS_LABEL, PAYMENT_LABEL, type ComandaStatus, type PaymentMethod } from "@/lib/constants";
import type { ComandaFormValue, PaymentMethodOption } from "@/components/comandas/types";
import type { ClientPackageBalanceItem, PackageClientSummary } from "@/lib/packages-shared";

export function ComandaBoard({
  comandas,
  nextNumber,
  clients,
  clientPackagesByClient = {},
  professionals,
  services,
  products,
  paymentMethods = [],
  canCreate = true,
  canEdit = true,
  canRemove = false,
  canReopen = false,
  hidePhones = false,
}: {
  comandas: ComandaFormValue[];
  nextNumber: number;
  clients: PackageClientSummary[];
  clientPackagesByClient?: Record<string, ClientPackageBalanceItem[]>;
  professionals: { id: string; name: string }[];
  services: { id: string; name: string; priceCents: number; promoPriceCents?: number | null; promoName?: string | null }[];
  products: { id: string; name: string; priceCents: number; promoPriceCents?: number | null; promoName?: string | null }[];
  paymentMethods?: PaymentMethodOption[];
  canCreate?: boolean;
  canEdit?: boolean;
  canRemove?: boolean;
  canReopen?: boolean;
  hidePhones?: boolean;
}) {
  const [editing, setEditing] = useState<ComandaFormValue | null | undefined>(undefined);
  const [actionError, setActionError] = useState<string | null>(null);
  const [showOpen, setShowOpen] = useState(true);
  const [showClosed, setShowClosed] = useState(true);
  const [showCancelled, setShowCancelled] = useState(false);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [methods, setMethods] = useState<string[]>(Object.keys(PAYMENT_LABEL));
  const hasActionsColumn = canReopen || canRemove;

  const visible = useMemo(
    () =>
      comandas.filter((c) => {
        if (c.status === "OPEN" && !showOpen) return false;
        if (c.status === "CLOSED" && !showClosed) return false;
        if (c.status === "CANCELLED" && !showCancelled) return false;
        if (from && c.occurredAt < from) return false;
        if (to && c.occurredAt > to) return false;
        if (c.status === "CLOSED") {
          const usedMethods =
            c.payments && c.payments.length > 0
              ? c.payments.map((p) => p.method)
              : c.paymentMethod
                ? [c.paymentMethod]
                : [];
          if (usedMethods.length > 0 && !usedMethods.some((m) => methods.includes(m))) {
            return false;
          }
        }
        return true;
      }),
    [comandas, showOpen, showClosed, showCancelled, from, to, methods],
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <h1 className="font-display text-3xl">Comandas</h1>
          <CirclePlay size={16} className="text-ink-soft" />
        </div>
        {canCreate ? (
          <Button type="button" onClick={() => setEditing(null)}>
            <Plus size={16} />
            Nova comanda
          </Button>
        ) : (
          <p className="text-sm text-ink-soft">Consulta apenas. Abrir comanda fica com quem tem permissão.</p>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-[240px_1fr]">
        <aside className="rounded-2xl border border-line bg-white p-4">
          <FilterGroup title="Status">
            <CheckRow label="Não excluídas" checked={showOpen || showClosed} onChange={(on) => { setShowOpen(on); setShowClosed(on); }} />
            <CheckRow label="Excluídas" checked={showCancelled} onChange={setShowCancelled} />
          </FilterGroup>
          <FilterGroup title="Pagamento">
            <CheckRow label="Em aberto" checked={showOpen} onChange={setShowOpen} />
            <CheckRow label="Pago" checked={showClosed} onChange={setShowClosed} />
          </FilterGroup>
          <FilterGroup title="Período">
            <label className="grid gap-1 text-sm">
              <span className="text-ink-soft">De</span>
              <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="h-10" />
            </label>
            <label className="grid gap-1 text-sm">
              <span className="text-ink-soft">Até</span>
              <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="h-10" />
            </label>
          </FilterGroup>
          <FilterGroup title="Forma de pagamento">
            {Object.entries(PAYMENT_LABEL).map(([value, label]) => (
              <CheckRow
                key={value}
                label={label}
                checked={methods.includes(value)}
                onChange={(on) => setMethods((list) => (on ? [...list, value] : list.filter((item) => item !== value)))}
              />
            ))}
          </FilterGroup>
        </aside>

        <div className="overflow-hidden rounded-2xl border border-line bg-white">
          {actionError ? (
            <div className="flex items-center justify-between gap-2 border-b border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
              <span>{actionError}</span>
              <button
                type="button"
                onClick={() => setActionError(null)}
                className="text-xs font-medium text-red-700 underline"
              >
                Fechar
              </button>
            </div>
          ) : null}
          {visible.length === 0 ? (
            <p className="px-4 py-12 text-center text-sm text-ink-soft">Nenhuma comanda neste filtro.</p>
          ) : (
            <div className="overflow-x-auto">
              <div
                className={`grid items-center gap-2 border-b border-line px-4 py-2.5 text-sm font-medium text-ink-soft ${
                  hasActionsColumn
                    ? "min-w-[720px] grid-cols-[80px_1fr_120px_120px_110px_184px]"
                    : "min-w-[540px] grid-cols-[80px_1fr_120px_120px_110px]"
                }`}
              >
                <span>Ticket</span>
                <span>Cliente</span>
                <span>Status</span>
                <span className="text-right">Total</span>
                <span className="text-right">Data</span>
                {hasActionsColumn ? <span className="text-right">Ações</span> : null}
              </div>
              <ul className={hasActionsColumn ? "min-w-[720px]" : "min-w-[540px]"}>
                {visible.map((c) => (
                  <li key={c.id} className="flex items-center border-b border-line last:border-0 hover:bg-slate-50">
                    {c.status === "OPEN" && canEdit ? (
                      <button
                        type="button"
                        onClick={() => setEditing(c)}
                        className={`grid min-w-0 flex-1 grid-cols-[80px_1fr_120px_120px_110px] items-center gap-2 py-3 text-left ${
                          hasActionsColumn ? "pl-4 pr-2" : "px-4"
                        }`}
                      >
                        <Row comanda={c} />
                      </button>
                    ) : (
                      <Link
                        href={`/comandas/${c.id}`}
                        className={`grid min-w-0 flex-1 grid-cols-[80px_1fr_120px_120px_110px] items-center gap-2 py-3 ${
                          hasActionsColumn ? "pl-4 pr-2" : "px-4"
                        }`}
                      >
                        <Row comanda={c} />
                      </Link>
                    )}
                    {hasActionsColumn ? (
                      <div className="flex w-[192px] shrink-0 items-center justify-end gap-1.5 pr-4">
                        {canReopen && c.status === "CLOSED" ? (
                          <ReopenComandaButton
                            comandaId={c.id}
                            comandaNumber={c.number}
                            compact
                            onError={setActionError}
                          />
                        ) : null}
                        {canRemove && c.status !== "CANCELLED" ? (
                          <DeleteComandaButton
                            comandaId={c.id}
                            comandaNumber={c.number}
                            comandaStatus={c.status}
                            compact
                            onError={setActionError}
                          />
                        ) : null}
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      {editing !== undefined && ((editing === null && canCreate) || (editing && canEdit)) ? (
        <ComandaDrawer
          key={editing?.id ?? "new"}
          open
          comanda={editing}
          nextNumber={nextNumber}
          clients={clients}
          clientPackagesByClient={clientPackagesByClient}
          professionals={professionals}
          services={services}
          products={products}
          paymentMethods={paymentMethods}
          canRemove={canRemove}
          hidePhones={hidePhones}
          onClose={() => setEditing(undefined)}
        />
      ) : null}
    </div>
  );
}

function Row({ comanda }: { comanda: ComandaFormValue }) {
  const splitSummary =
    comanda.status === "CLOSED" && comanda.payments && comanda.payments.length > 1
      ? formatComandaPaymentsSummary(
          comanda.payments.map((p) => ({
            label: PAYMENT_LABEL[p.label as PaymentMethod] ?? p.label,
            amountCents: p.amountCents,
          })),
          formatBRL,
        )
      : null;

  return (
    <>
      <span className="font-medium text-blue-700">#{comanda.number}</span>
      <span className="min-w-0">
        <span className="block truncate">{comanda.clientName}</span>
        {splitSummary ? (
          <span className="block truncate text-xs text-ink-soft tabular-nums">{splitSummary}</span>
        ) : null}
      </span>
      <span>
        <Badge color={COMANDA_STATUS_COLOR[comanda.status as ComandaStatus]}>
          {COMANDA_STATUS_LABEL[comanda.status as ComandaStatus]}
        </Badge>
      </span>
      <span className="text-right text-sm tabular-nums">{formatBRL(comanda.totalCents)}</span>
      <span className="text-right text-sm text-ink-soft">{formatShortDate(new Date(`${comanda.occurredAt}T12:00:00`))}</span>
    </>
  );
}

function FilterGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mb-5 last:mb-0">
      <div className="mb-2 text-xs font-semibold tracking-wide text-ink-soft uppercase">{title}</div>
      <div className="space-y-1.5">{children}</div>
    </div>
  );
}

function CheckRow({ label, checked, onChange }: { label: string; checked: boolean; onChange: (value: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-sm">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="accent-blue-600" />
      {label}
    </label>
  );
}
