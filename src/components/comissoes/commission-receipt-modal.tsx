"use client";

import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Copy, FileText, MessageCircle, Printer, X } from "lucide-react";
import { Button, Select } from "@/components/ui";
import {
  aggregateConsumedProducts,
  formatCommissionReceiptText,
} from "@/lib/commissions";
import { formatShortDate } from "@/lib/dates";
import { formatBRL } from "@/lib/money";
import { formatStockQty } from "@/lib/stock";
import { cn } from "@/lib/utils";
import type { CommissionRow, CommissionRule } from "@/components/comissoes/types";

function toBrazilWhatsappPhone(phone?: string | null): string {
  const digits = String(phone ?? "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.length === 10 || digits.length === 11) return `55${digits}`;
  return digits;
}

function formatBrDateStr(isoDate: string): string {
  if (!isoDate) return "";
  const [y, m, d] = isoDate.split("-");
  if (!y || !m || !d) return isoDate;
  return `${d}/${m}/${y}`;
}

export function CommissionReceiptModal({
  open,
  salonName,
  from,
  to,
  rows,
  professionals,
  initialProfessionalId,
  onClose,
}: {
  open: boolean;
  salonName: string;
  from: string;
  to: string;
  rows: CommissionRow[];
  professionals: CommissionRule[];
  initialProfessionalId?: string;
  onClose: () => void;
}) {
  const rowProfessionals = useMemo(() => {
    const map = new Map<string, { id: string; name: string; phone: string | null }>();
    const phoneById = new Map(professionals.map((p) => [p.id, p.phone ?? null]));
    for (const row of rows) {
      if (!map.has(row.professionalId)) {
        map.set(row.professionalId, {
          id: row.professionalId,
          name: row.professionalName,
          phone: phoneById.get(row.professionalId) ?? null,
        });
      }
    }
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [rows, professionals]);

  const [selectedProfessionalId, setSelectedProfessionalId] = useState<string>("");
  const [copied, setCopied] = useState(false);

  const activeProfessionalId = useMemo(() => {
    if (selectedProfessionalId && rowProfessionals.some((p) => p.id === selectedProfessionalId)) {
      return selectedProfessionalId;
    }
    if (initialProfessionalId && rowProfessionals.some((p) => p.id === initialProfessionalId)) {
      return initialProfessionalId;
    }
    return rowProfessionals[0]?.id ?? "";
  }, [selectedProfessionalId, initialProfessionalId, rowProfessionals]);

  const activeProfessional = useMemo(
    () => rowProfessionals.find((p) => p.id === activeProfessionalId) ?? null,
    [rowProfessionals, activeProfessionalId],
  );

  const scopedRows = useMemo(() => {
    const list = activeProfessionalId
      ? rows.filter((r) => r.professionalId === activeProfessionalId)
      : rows;
    return [...list].sort((a, b) => a.date.localeCompare(b.date));
  }, [rows, activeProfessionalId]);

  const aggregatedProducts = useMemo(
    () =>
      aggregateConsumedProducts(
        scopedRows.flatMap((row) => (row.consumedItems ?? []).filter((item) => item.deductedCents > 0)),
      ),
    [scopedRows],
  );

  const totals = useMemo(() => {
    let grossCents = 0;
    let consumedCents = 0;
    let cardFeeCents = 0;
    let adminFeeCents = 0;
    let unsplitFeeCents = 0;
    let extraCostCents = 0;
    let assistantDiscountCents = 0;
    let availableCents = 0;

    for (const row of scopedRows) {
      grossCents += row.amountCents;
      consumedCents += row.consumedCents;
      cardFeeCents += row.cardFeeCents ?? 0;
      adminFeeCents += row.adminFeeCents ?? 0;
      if (!row.cardFeeCents && !row.adminFeeCents && row.feeCents > 0) {
        unsplitFeeCents += row.feeCents;
      }
      extraCostCents += row.extraCostCents;
      assistantDiscountCents += row.assistantDiscountCents;
      availableCents += row.availableCents;
    }

    const totalDiscountsCents =
      consumedCents + cardFeeCents + adminFeeCents + unsplitFeeCents + extraCostCents + assistantDiscountCents;

    return {
      grossCents,
      consumedCents,
      cardFeeCents,
      adminFeeCents,
      unsplitFeeCents,
      extraCostCents,
      assistantDiscountCents,
      totalDiscountsCents,
      availableCents,
    };
  }, [scopedRows]);

  const receiptText = useMemo(
    () =>
      formatCommissionReceiptText({
        salonName,
        professionalName: activeProfessional?.name ?? "Colaboradora",
        from,
        to,
        rows: scopedRows,
      }),
    [salonName, activeProfessional, from, to, scopedRows],
  );

  if (!open || typeof document === "undefined") return null;

  const allPaid = scopedRows.length > 0 && scopedRows.every((r) => r.status === "PAID");
  const allPending = scopedRows.length > 0 && scopedRows.every((r) => r.status === "PENDING");
  const documentTitle = allPaid
    ? "Recibo de Pagamento de Comissões"
    : allPending
      ? "Demonstrativo de Comissões a Pagar"
      : "Demonstrativo / Recibo de Comissões";
  const statusLabel = allPaid ? "Pago" : allPending ? "A pagar" : "Parcialmente pago";
  const statusClass = allPaid
    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
    : allPending
      ? "bg-amber-50 text-amber-700 border-amber-200"
      : "bg-blue-50 text-blue-700 border-blue-200";

  const waDigits = toBrazilWhatsappPhone(activeProfessional?.phone);
  const whatsappHref = waDigits
    ? `https://wa.me/${waDigits}?text=${encodeURIComponent(receiptText)}`
    : `https://wa.me/?text=${encodeURIComponent(receiptText)}`;

  const issuedAtLabel = formatShortDate(new Date());

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(receiptText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  }

  return createPortal(
    <div
      className="print-modal-portal fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={documentTitle}
    >
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-2xl print:block print:max-h-none print:max-w-none print:overflow-visible print:rounded-none print:border-0 print:shadow-none">
        {/* Top bar (hidden when printing) */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-line bg-slate-50 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <FileText size={18} className="text-blue-600" />
            <div>
              <h2 className="text-sm font-semibold text-ink">Relatório / Recibo de Comissões</h2>
              <p className="text-xs text-ink-soft">
                Imprima em PDF, copie o resumo ou envie direto no WhatsApp da colaboradora.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {rowProfessionals.length > 1 ? (
              <label className="flex items-center gap-2 text-xs text-ink-soft">
                <span>Colaboradora:</span>
                <Select
                  value={activeProfessionalId}
                  onChange={(e) => setSelectedProfessionalId(e.target.value)}
                  className="h-9 min-w-44 text-xs"
                >
                  {rowProfessionals.map((prof) => (
                    <option key={prof.id} value={prof.id}>
                      {prof.name}
                    </option>
                  ))}
                </Select>
              </label>
            ) : null}
            <Button type="button" variant="outline" className="h-9" onClick={handleCopy} disabled={!scopedRows.length}>
              {copied ? <Check size={15} className="text-emerald-600" /> : <Copy size={15} />}
              {copied ? "Copiado!" : "Copiar resumo"}
            </Button>
            {scopedRows.length > 0 ? (
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-medium text-white transition hover:bg-emerald-700"
              >
                <MessageCircle size={15} />
                Enviar no WhatsApp
              </a>
            ) : null}
            <Button
              type="button"
              variant="primary"
              className="h-9"
              onClick={() => window.print()}
              disabled={!scopedRows.length}
            >
              <Printer size={15} />
              Imprimir / PDF
            </Button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-white text-ink-soft hover:bg-sand hover:text-ink"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Printable receipt sheet */}
        <div className="overflow-y-auto p-6 print:overflow-visible print:p-0">
          <div className="print-root space-y-6 bg-white p-2 text-ink print:space-y-4 print:p-0">
            {/* Header */}
            <div className="print-avoid-break flex flex-wrap items-start justify-between gap-4 border-b border-line pb-4 print:pb-3">
              <div>
                <p className="text-xs font-semibold tracking-wide text-ink-soft uppercase">
                  {salonName || "Salão"}
                </p>
                <h1 className="mt-0.5 text-xl font-bold text-ink">{documentTitle}</h1>
                <p className="mt-1 text-xs text-ink-soft">Emitido em {issuedAtLabel}</p>
              </div>
              <span
                className={cn(
                  "inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold",
                  statusClass,
                )}
              >
                {statusLabel}
              </span>
            </div>

            {/* Metadata grid */}
            <div className="print-avoid-break grid gap-3 rounded-xl border border-line bg-slate-50/70 p-4 text-sm sm:grid-cols-3 print:grid-cols-3 print:p-3">
              <div>
                <div className="text-[11px] font-semibold tracking-wide text-ink-soft uppercase">
                  Colaboradora
                </div>
                <div className="mt-0.5 font-semibold text-ink">
                  {activeProfessional?.name ?? "—"}
                </div>
                {activeProfessional?.phone ? (
                  <div className="text-xs text-ink-soft">{activeProfessional.phone}</div>
                ) : null}
              </div>
              <div>
                <div className="text-[11px] font-semibold tracking-wide text-ink-soft uppercase">
                  Período
                </div>
                <div className="mt-0.5 font-medium text-ink">
                  {from && to ? `${formatBrDateStr(from)} a ${formatBrDateStr(to)}` : "Todos os lançamentos"}
                </div>
              </div>
              <div>
                <div className="text-[11px] font-semibold tracking-wide text-ink-soft uppercase">
                  Lançamentos
                </div>
                <div className="mt-0.5 font-medium text-ink">
                  {scopedRows.length} {scopedRows.length === 1 ? "atendimento" : "atendimentos"}
                </div>
              </div>
            </div>

            {/* Itemized services & deductions table */}
            {scopedRows.length === 0 ? (
              <p className="py-10 text-center text-sm text-ink-soft">
                Nenhuma comissão encontrada para emitir o recibo.
              </p>
            ) : (
              <>
                <div className="overflow-hidden rounded-xl border border-line">
                  <table className="w-full text-xs sm:text-sm">
                    <thead className="bg-slate-50 text-left text-xs text-ink-soft">
                      <tr>
                        <th className="px-3 py-2.5 font-medium">Data</th>
                        <th className="px-3 py-2.5 font-medium">Atendimento / Cliente</th>
                        <th className="px-3 py-2.5 text-right font-medium">Comissão bruta</th>
                        <th className="px-3 py-2.5 font-medium">Descontos discriminados</th>
                        <th className="px-3 py-2.5 text-right font-medium">Líquido</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {scopedRows.map((row) => {
                        const deductedProducts = (row.consumedItems ?? []).filter(
                          (item) => item.deductedCents > 0,
                        );
                        const hasAnyDiscount =
                          row.consumedCents > 0 ||
                          row.feeCents > 0 ||
                          row.extraCostCents > 0 ||
                          row.assistantDiscountCents > 0;

                        return (
                          <tr key={row.id} className="print-avoid-break align-top">
                            <td className="whitespace-nowrap px-3 py-2.5 text-ink-soft">
                              {formatBrDateStr(row.date)}
                            </td>
                            <td className="px-3 py-2.5">
                              <div className="font-medium text-ink">
                                {row.clientName}
                                {row.refLabel ? (
                                  <span className="ml-1 text-xs font-normal text-ink-soft">
                                    ({row.refLabel})
                                  </span>
                                ) : null}
                              </div>
                              <div className="text-xs text-ink-soft">
                                {row.serviceName} ({row.quantity}x)
                              </div>
                            </td>
                            <td className="whitespace-nowrap px-3 py-2.5 text-right">
                              <div className="font-medium text-ink">{formatBRL(row.amountCents)}</div>
                              <div className="text-[11px] text-ink-soft">
                                {row.percent.toFixed(2).replace(".", ",")}% {row.typeLabel}
                              </div>
                            </td>
                            <td className="px-3 py-2.5">
                              {!hasAnyDiscount ? (
                                <span className="text-xs text-ink-soft">Sem descontos</span>
                              ) : (
                                <ul className="space-y-0.5 text-xs">
                                  {deductedProducts.length > 0 ? (
                                    deductedProducts.map((prod, idx) => (
                                      <li
                                        key={`${row.id}-prod-${prod.productId ?? idx}`}
                                        className="flex items-baseline justify-between gap-2"
                                      >
                                        <span className="text-ink-soft">
                                          {prod.productName}{" "}
                                          <span className="text-[11px]">
                                            ({formatStockQty(prod.quantity, prod.unit)})
                                          </span>
                                        </span>
                                        <span className="whitespace-nowrap font-medium text-rose-600">
                                          −{formatBRL(prod.deductedCents)}
                                        </span>
                                      </li>
                                    ))
                                  ) : row.consumedCents > 0 ? (
                                    <li className="flex items-baseline justify-between gap-2">
                                      <span className="text-ink-soft">Produtos consumidos</span>
                                      <span className="whitespace-nowrap font-medium text-rose-600">
                                        −{formatBRL(row.consumedCents)}
                                      </span>
                                    </li>
                                  ) : null}

                                  {(row.cardFeeCents ?? 0) > 0 ? (
                                    <li className="flex items-baseline justify-between gap-2">
                                      <span className="text-ink-soft">Taxa bancária / cartão</span>
                                      <span className="whitespace-nowrap font-medium text-rose-600">
                                        −{formatBRL(row.cardFeeCents ?? 0)}
                                      </span>
                                    </li>
                                  ) : null}

                                  {(row.adminFeeCents ?? 0) > 0 ? (
                                    <li className="flex items-baseline justify-between gap-2">
                                      <span className="text-ink-soft">Taxa adm. / imposto</span>
                                      <span className="whitespace-nowrap font-medium text-rose-600">
                                        −{formatBRL(row.adminFeeCents ?? 0)}
                                      </span>
                                    </li>
                                  ) : null}

                                  {!row.cardFeeCents && !row.adminFeeCents && row.feeCents > 0 ? (
                                    <li className="flex items-baseline justify-between gap-2">
                                      <span className="text-ink-soft">Taxas</span>
                                      <span className="whitespace-nowrap font-medium text-rose-600">
                                        −{formatBRL(row.feeCents)}
                                      </span>
                                    </li>
                                  ) : null}

                                  {row.extraCostCents > 0 ? (
                                    <li className="flex items-baseline justify-between gap-2">
                                      <span className="text-ink-soft">Custo adicional</span>
                                      <span className="whitespace-nowrap font-medium text-rose-600">
                                        −{formatBRL(row.extraCostCents)}
                                      </span>
                                    </li>
                                  ) : null}

                                  {row.assistantDiscountCents > 0 ? (
                                    <li className="flex items-baseline justify-between gap-2">
                                      <span className="text-ink-soft">Desconto auxiliares</span>
                                      <span className="whitespace-nowrap font-medium text-rose-600">
                                        −{formatBRL(row.assistantDiscountCents)}
                                      </span>
                                    </li>
                                  ) : null}
                                </ul>
                              )}
                            </td>
                            <td
                              className={cn(
                                "whitespace-nowrap px-3 py-2.5 text-right font-semibold",
                                row.availableCents < 0 ? "text-rose-600" : "text-emerald-700",
                              )}
                            >
                              {formatBRL(row.availableCents)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Consolidated products + Financial summary */}
                <div className="print-avoid-break grid gap-4 sm:grid-cols-2 print:grid-cols-2">
                  {aggregatedProducts.length > 0 ? (
                    <div className="rounded-xl border border-line p-4">
                      <h3 className="text-xs font-semibold tracking-wide text-ink-soft uppercase">
                        Resumo de produtos descontados
                      </h3>
                      <table className="mt-2.5 w-full text-xs">
                        <thead>
                          <tr className="border-b border-line text-left text-ink-soft">
                            <th className="pb-1.5 font-medium">Produto</th>
                            <th className="pb-1.5 font-medium">Uso total</th>
                            <th className="pb-1.5 text-right font-medium">Desconto</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-line/60">
                          {aggregatedProducts.map((prod, idx) => (
                            <tr key={`${prod.productId ?? prod.productName}-${idx}`}>
                              <td className="py-1.5 font-medium text-ink">{prod.productName}</td>
                              <td className="py-1.5 text-ink-soft">
                                {formatStockQty(prod.quantity, prod.unit)}
                              </td>
                              <td className="py-1.5 text-right font-medium text-rose-600">
                                −{formatBRL(prod.deductedCents)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-dashed border-line p-4 text-xs text-ink-soft">
                      Nenhum produto de consumo foi descontado neste período.
                    </div>
                  )}

                  <div className="rounded-xl border border-line bg-slate-50/70 p-4">
                    <h3 className="text-xs font-semibold tracking-wide text-ink-soft uppercase">
                      Resumo financeiro
                    </h3>
                    <dl className="mt-2.5 space-y-1.5 text-sm">
                      <div className="flex justify-between">
                        <dt className="text-ink-soft">Comissão bruta</dt>
                        <dd className="font-medium text-ink">{formatBRL(totals.grossCents)}</dd>
                      </div>
                      {totals.consumedCents > 0 ? (
                        <div className="flex justify-between text-xs">
                          <dt className="text-ink-soft">(−) Produtos consumidos</dt>
                          <dd className="font-medium text-rose-600">
                            −{formatBRL(totals.consumedCents)}
                          </dd>
                        </div>
                      ) : null}
                      {totals.cardFeeCents > 0 ? (
                        <div className="flex justify-between text-xs">
                          <dt className="text-ink-soft">(−) Taxas bancárias / cartão</dt>
                          <dd className="font-medium text-rose-600">
                            −{formatBRL(totals.cardFeeCents)}
                          </dd>
                        </div>
                      ) : null}
                      {totals.adminFeeCents > 0 ? (
                        <div className="flex justify-between text-xs">
                          <dt className="text-ink-soft">(−) Taxa adm. / imposto</dt>
                          <dd className="font-medium text-rose-600">
                            −{formatBRL(totals.adminFeeCents)}
                          </dd>
                        </div>
                      ) : null}
                      {totals.unsplitFeeCents > 0 ? (
                        <div className="flex justify-between text-xs">
                          <dt className="text-ink-soft">(−) Taxas</dt>
                          <dd className="font-medium text-rose-600">
                            −{formatBRL(totals.unsplitFeeCents)}
                          </dd>
                        </div>
                      ) : null}
                      {totals.extraCostCents > 0 ? (
                        <div className="flex justify-between text-xs">
                          <dt className="text-ink-soft">(−) Custo adicional</dt>
                          <dd className="font-medium text-rose-600">
                            −{formatBRL(totals.extraCostCents)}
                          </dd>
                        </div>
                      ) : null}
                      {totals.assistantDiscountCents > 0 ? (
                        <div className="flex justify-between text-xs">
                          <dt className="text-ink-soft">(−) Desconto auxiliares</dt>
                          <dd className="font-medium text-rose-600">
                            −{formatBRL(totals.assistantDiscountCents)}
                          </dd>
                        </div>
                      ) : null}
                      <div className="flex justify-between border-t border-line pt-2 text-base font-bold">
                        <dt className="text-ink">
                          {allPaid ? "Total líquido pago" : "Total líquido a receber"}
                        </dt>
                        <dd
                          className={
                            totals.availableCents < 0 ? "text-rose-600" : "text-emerald-700"
                          }
                        >
                          {formatBRL(totals.availableCents)}
                        </dd>
                      </div>
                    </dl>
                  </div>
                </div>

                {/* Declaration & signature block */}
                <div className="print-avoid-break border-t border-line pt-6 text-xs text-ink-soft print:pt-4">
                  <p>
                    Declaro estar ciente do demonstrativo de comissões e dos descontos acima
                    discriminados referentes ao período informado.
                  </p>
                  <div className="mt-10 grid gap-8 sm:grid-cols-2 print:mt-8 print:grid-cols-2">
                    <div className="border-t border-slate-300 pt-1.5 text-center">
                      <div className="font-medium text-ink">{salonName || "Responsável"}</div>
                      <div className="text-[11px] text-ink-soft">Responsável / Estabelecimento</div>
                    </div>
                    <div className="border-t border-slate-300 pt-1.5 text-center">
                      <div className="font-medium text-ink">
                        {activeProfessional?.name ?? "Colaboradora"}
                      </div>
                      <div className="text-[11px] text-ink-soft">Assinatura da colaboradora</div>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
