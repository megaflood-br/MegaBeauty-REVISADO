import { formatBRL } from "@/lib/money";
import { formatStockQty, roundStockQty } from "@/lib/stock";

export type CommissionValueType = "PERCENT" | "FIXED";
export type AssistantDiscountFrom = "ESTABLISHMENT" | "PROFESSIONAL" | "SPLIT";
export type AssistantBasis = "GROSS" | "NET" | "PROFESSIONAL_COMMISSION";

export type ConsumedProductBreakdownItem = {
  productId: string | null;
  productName: string;
  quantity: number;
  unit: string;
  rawCostCents: number;
  deductedCents: number;
};

export type ProfessionalCommissionRuleLike = {
  itemType: "SERVICE" | "PRODUCT";
  serviceId: string | null;
  productId: string | null;
  commissionType: CommissionValueType;
  commissionValueCents: number;
  assistantDiscountFrom: AssistantDiscountFrom;
  assistantValueType: CommissionValueType;
  assistantValueCents: number;
  assistantBasis: AssistantBasis;
};

export const ASSISTANT_DISCOUNT_FROM_OPTIONS: { value: AssistantDiscountFrom; label: string }[] = [
  { value: "ESTABLISHMENT", label: "Estabelecimento" },
  { value: "PROFESSIONAL", label: "Profissional" },
  { value: "SPLIT", label: "Dividir (50/50)" },
];

export const ASSISTANT_BASIS_OPTIONS: { value: AssistantBasis; label: string }[] = [
  { value: "GROSS", label: "Valor bruto do serviço" },
  { value: "NET", label: "Valor líquido do serviço" },
  { value: "PROFESSIONAL_COMMISSION", label: "Comissão do profissional" },
];

export function normalizeCommissionValueType(raw: unknown): CommissionValueType {
  return String(raw ?? "").toUpperCase() === "FIXED" ? "FIXED" : "PERCENT";
}

export function normalizeAssistantDiscountFrom(raw: unknown): AssistantDiscountFrom {
  const upper = String(raw ?? "").toUpperCase();
  if (upper === "PROFESSIONAL" || upper === "SPLIT") return upper;
  return "ESTABLISHMENT";
}

export function normalizeAssistantBasis(raw: unknown): AssistantBasis {
  const upper = String(raw ?? "").toUpperCase();
  if (upper === "NET" || upper === "PROFESSIONAL_COMMISSION") return upper;
  return "GROSS";
}

export function clampCommissionValueCents(type: CommissionValueType, rawCents: number) {
  const safe = Number.isFinite(rawCents) ? Math.max(0, Math.round(rawCents)) : 0;
  return type === "PERCENT" ? Math.min(10000, safe) : safe;
}

export function calculateCommission(params: {
  priceCents: number;
  professionalPct: number;
  servicePct?: number | null;
  quantity?: number;
  rule?: { commissionType: string; commissionValueCents: number } | null;
}) {
  const safePrice = Math.max(0, Math.round(params.priceCents));
  const safeQty = params.quantity !== undefined && Number.isFinite(params.quantity) && params.quantity > 0 ? params.quantity : 1;

  if (params.rule) {
    const type = normalizeCommissionValueType(params.rule.commissionType);
    const valueCents = clampCommissionValueCents(type, params.rule.commissionValueCents);
    if (type === "FIXED") {
      const amountCents = Math.max(0, Math.round(valueCents * safeQty));
      const percent = safePrice > 0 ? Math.min(100, Math.round((amountCents / safePrice) * 100)) : 0;
      return { percent, amountCents };
    }
    const amountCents = Math.max(0, Math.round((safePrice * valueCents) / 10000));
    const percent = Math.round(valueCents / 100);
    return { percent, amountCents };
  }

  const percent = params.servicePct ?? params.professionalPct;
  const amountCents = Math.round((safePrice * percent) / 100);
  return { percent, amountCents };
}

export function calculateAssistantCommission(params: {
  grossPriceCents: number;
  netPriceCents?: number;
  professionalCommissionCents: number;
  quantity?: number;
  rule: {
    assistantDiscountFrom: string;
    assistantValueType: string;
    assistantValueCents: number;
    assistantBasis: string;
  };
}) {
  const safeQty = params.quantity !== undefined && Number.isFinite(params.quantity) && params.quantity > 0 ? params.quantity : 1;
  const type = normalizeCommissionValueType(params.rule.assistantValueType);
  const valueCents = clampCommissionValueCents(type, params.rule.assistantValueCents);
  const basis = normalizeAssistantBasis(params.rule.assistantBasis);
  const discountFrom = normalizeAssistantDiscountFrom(params.rule.assistantDiscountFrom);

  const basisAmountCents =
    basis === "PROFESSIONAL_COMMISSION"
      ? Math.max(0, params.professionalCommissionCents)
      : basis === "NET"
        ? Math.max(0, params.netPriceCents ?? params.grossPriceCents)
        : Math.max(0, params.grossPriceCents);

  const assistantAmountCents =
    type === "FIXED"
      ? Math.max(0, Math.round(valueCents * safeQty))
      : Math.max(0, Math.round((basisAmountCents * valueCents) / 10000));

  const professionalDiscountCents =
    discountFrom === "PROFESSIONAL"
      ? assistantAmountCents
      : discountFrom === "SPLIT"
        ? Math.round(assistantAmountCents / 2)
        : 0;
  const establishmentDiscountCents = Math.max(0, assistantAmountCents - professionalDiscountCents);

  return {
    assistantAmountCents,
    professionalDiscountCents,
    establishmentDiscountCents,
  };
}

export function sumCommissions(items: { amountCents: number; status: string }[]) {
  return items.reduce(
    (acc, item) => {
      acc.total += item.amountCents;
      if (item.status === "PAID") acc.paid += item.amountCents;
      else acc.pending += item.amountCents;
      return acc;
    },
    { total: 0, paid: 0, pending: 0 },
  );
}

export function consumedProductCents(usages: { quantity: number; costCents: number; unitEquals?: number }[]) {
  return Math.round(
    usages.reduce((sum, item) => {
      const eq = item.unitEquals && item.unitEquals > 0 ? item.unitEquals : 1;
      return sum + (item.quantity / eq) * item.costCents;
    }, 0),
  );
}

export function availableCommission(params: {
  amountCents: number;
  extraCostCents?: number;
  consumedCents?: number;
  assistantDiscountCents?: number;
  feeCents?: number;
}) {
  return (
    params.amountCents -
    Math.max(0, params.extraCostCents ?? 0) -
    Math.max(0, params.consumedCents ?? 0) -
    Math.max(0, params.assistantDiscountCents ?? 0) -
    Math.max(0, params.feeCents ?? 0)
  );
}

export type CommissionDeductionMode = "NONE" | "PROPORTIONAL" | "FULL";

export type ProfessionalCommissionSettings = {
  /** Desconto dos produtos consumidos nos procedimentos */
  discountConsumedProducts: CommissionDeductionMode;
  /** Desconto das taxas bancárias / maquininha de cartão */
  discountCardFee: CommissionDeductionMode;
  /** Desconto do custo adicional do serviço */
  discountExtraCost: CommissionDeductionMode;
  /** Taxa administrativa / imposto sobre a comissão em basis points (ex.: 250 = 2,50%) */
  adminFeeBps: number;
};

export const COMMISSION_DEDUCTION_MODE_OPTIONS: {
  value: CommissionDeductionMode;
  label: string;
  shortLabel: string;
}[] = [
  { value: "NONE", label: "Não descontar", shortLabel: "Não descontar" },
  { value: "PROPORTIONAL", label: "Proporcional à comissão", shortLabel: "Proporcional" },
  { value: "FULL", label: "Descontar 100%", shortLabel: "100%" },
];

export function defaultProfessionalCommissionSettings(): ProfessionalCommissionSettings {
  return {
    discountConsumedProducts: "FULL",
    discountCardFee: "NONE",
    discountExtraCost: "FULL",
    adminFeeBps: 0,
  };
}

export function normalizeCommissionDeductionMode(
  raw: unknown,
  fallback: CommissionDeductionMode = "NONE",
): CommissionDeductionMode {
  const upper = String(raw ?? "").trim().toUpperCase();
  if (upper === "NONE" || upper === "PROPORTIONAL" || upper === "FULL") {
    return upper;
  }
  if (upper === "1" || upper === "TRUE") return "FULL";
  if (upper === "0" || upper === "FALSE") return "NONE";
  return fallback;
}

export function clampAdminFeeBps(rawBps: unknown): number {
  const n = Number(rawBps);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.min(10000, Math.round(n));
}

export function parseAdminFeePctToBps(rawPct: unknown): number {
  if (typeof rawPct === "number") {
    if (!Number.isFinite(rawPct) || rawPct <= 0) return 0;
    return Math.min(10000, Math.round(rawPct * 100));
  }
  const text = String(rawPct ?? "")
    .replace("%", "")
    .replace(/\s/g, "")
    .replace(",", ".")
    .trim();
  if (!text) return 0;
  const n = Number(text);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.min(10000, Math.round(n * 100));
}

export function formatAdminFeePct(bps: number): string {
  const safe = clampAdminFeeBps(bps);
  return (safe / 100).toFixed(2).replace(".", ",");
}

export function parseProfessionalCommissionSettings(
  raw: string | null | undefined,
): ProfessionalCommissionSettings {
  const defaults = defaultProfessionalCommissionSettings();
  if (!raw || typeof raw !== "string") return defaults;
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown> | null;
    if (!parsed || typeof parsed !== "object") return defaults;
    return {
      discountConsumedProducts: normalizeCommissionDeductionMode(
        parsed.discountConsumedProducts,
        defaults.discountConsumedProducts,
      ),
      discountCardFee: normalizeCommissionDeductionMode(
        parsed.discountCardFee,
        defaults.discountCardFee,
      ),
      discountExtraCost: normalizeCommissionDeductionMode(
        parsed.discountExtraCost,
        defaults.discountExtraCost,
      ),
      adminFeeBps: clampAdminFeeBps(parsed.adminFeeBps),
    };
  } catch {
    return defaults;
  }
}

export function serializeProfessionalCommissionSettings(
  input: Partial<ProfessionalCommissionSettings>,
): string {
  const defaults = defaultProfessionalCommissionSettings();
  const normalized: ProfessionalCommissionSettings = {
    discountConsumedProducts: normalizeCommissionDeductionMode(
      input.discountConsumedProducts,
      defaults.discountConsumedProducts,
    ),
    discountCardFee: normalizeCommissionDeductionMode(
      input.discountCardFee,
      defaults.discountCardFee,
    ),
    discountExtraCost: normalizeCommissionDeductionMode(
      input.discountExtraCost,
      defaults.discountExtraCost,
    ),
    adminFeeBps: clampAdminFeeBps(input.adminFeeBps),
  };
  return JSON.stringify(normalized);
}

export function applyDeductionMode(
  rawCents: number,
  mode: CommissionDeductionMode,
  commissionPercent: number,
): number {
  const safeRaw = Number.isFinite(rawCents) ? Math.max(0, Math.round(rawCents)) : 0;
  if (safeRaw <= 0 || mode === "NONE") return 0;
  if (mode === "FULL") return safeRaw;
  const safePct = Number.isFinite(commissionPercent)
    ? Math.min(100, Math.max(0, commissionPercent))
    : 0;
  return Math.max(0, Math.round((safeRaw * safePct) / 100));
}

export function proratePaymentFeeCents(params: {
  itemNetCents: number;
  orderItemsTotalCents: number;
  totalPaymentFeeCents: number;
}): number {
  const fee = Math.max(0, Math.round(params.totalPaymentFeeCents));
  const itemNet = Math.max(0, Math.round(params.itemNetCents));
  const orderTotal = Math.max(0, Math.round(params.orderItemsTotalCents));
  if (fee <= 0 || itemNet <= 0 || orderTotal <= 0) return 0;
  return Math.round((fee * Math.min(itemNet, orderTotal)) / orderTotal);
}

export function computeCommissionDeductions(params: {
  amountCents: number;
  percent: number;
  itemNetCents?: number;
  rawConsumedCents?: number;
  rawExtraCostCents?: number;
  rawPaymentFeeCents?: number;
  assistantDiscountCents?: number;
  settings: ProfessionalCommissionSettings;
}) {
  const consumedCents = applyDeductionMode(
    params.rawConsumedCents ?? 0,
    params.settings.discountConsumedProducts,
    params.percent,
  );
  const extraCostCents = applyDeductionMode(
    params.rawExtraCostCents ?? 0,
    params.settings.discountExtraCost,
    params.percent,
  );
  const cardFeeCents = applyDeductionMode(
    params.rawPaymentFeeCents ?? 0,
    params.settings.discountCardFee,
    params.percent,
  );
  const adminFeeCents =
    params.settings.adminFeeBps > 0
      ? Math.max(0, Math.round((Math.max(0, params.amountCents) * params.settings.adminFeeBps) / 10000))
      : 0;
  const feeCents = cardFeeCents + adminFeeCents;
  const assistantDiscountCents = Math.max(0, Math.round(params.assistantDiscountCents ?? 0));

  const feeBasisCents =
    params.itemNetCents && params.itemNetCents > 0
      ? params.itemNetCents
      : params.amountCents > 0
        ? params.amountCents
        : 0;
  const feePct =
    feeCents > 0 && feeBasisCents > 0
      ? Math.round((feeCents / feeBasisCents) * 10000) / 100
      : null;

  const availableCents = availableCommission({
    amountCents: params.amountCents,
    extraCostCents,
    consumedCents,
    assistantDiscountCents,
    feeCents,
  });

  return {
    consumedCents,
    extraCostCents,
    cardFeeCents,
    adminFeeCents,
    feeCents,
    feePct,
    assistantDiscountCents,
    availableCents,
  };
}

export type CommissionRecordInput = {
  id: string;
  professionalId: string;
  amountCents: number;
  percent: number;
  professional: {
    commissionSettingsJson?: string | null;
  };
  appointment?: {
    items: {
      priceCents: number;
      service: {
        name: string;
        extraCostCents: number;
        commissionPct: number | null;
        products: {
          quantity: number;
          product: {
            id?: string;
            name?: string;
            unit?: string | null;
            costCents: number;
            unitEquals?: number | null;
          };
        }[];
      };
    }[];
    transactions?: { type: string; feeCents: number; amountCents: number }[];
  } | null;
  comanda?: {
    items: {
      id: string;
      type: string;
      description: string;
      quantity: number;
      priceCents: number;
      discountCents: number;
      professionalId: string | null;
      service?: {
        name: string;
        extraCostCents: number;
        commissionPct: number | null;
        products: {
          quantity: number;
          product: {
            id?: string;
            name?: string;
            unit?: string | null;
            costCents: number;
            unitEquals?: number | null;
          };
        }[];
      } | null;
      product?: {
        name: string;
        extraCostCents: number;
        commissionPct: number | null;
      } | null;
    }[];
    transactions?: { type: string; feeCents: number; amountCents: number }[];
  } | null;
};

export function resolveCommissionRecordFinancials(
  record: CommissionRecordInput,
  matchedComandaItemId?: string | null,
) {
  const settings = parseProfessionalCommissionSettings(record.professional.commissionSettingsJson);

  const comandaItems = record.comanda?.items ?? [];
  const matchedComandaItem =
    (matchedComandaItemId
      ? comandaItems.find((item) => item.id === matchedComandaItemId)
      : null) ??
    comandaItems.find(
      (item) =>
        item.type === "SERVICE" &&
        (item.professionalId === record.professionalId || !item.professionalId),
    ) ??
    comandaItems.find((item) => item.type === "SERVICE") ??
    comandaItems.find(
      (item) => item.professionalId === record.professionalId || !item.professionalId,
    ) ??
    comandaItems[0] ??
    null;

  const appointmentItem = !matchedComandaItem ? record.appointment?.items[0] ?? null : null;

  const quantity = matchedComandaItem
    ? Math.max(0.01, Number(matchedComandaItem.quantity) || 1)
    : 1;

  const service = matchedComandaItem?.service ?? appointmentItem?.service ?? null;
  const product = matchedComandaItem?.product ?? null;

  const rawExtraCostCents = service
    ? Math.round((service.extraCostCents ?? 0) * quantity)
    : product
      ? Math.round((product.extraCostCents ?? 0) * quantity)
      : 0;

  const rawConsumedCents = service?.products?.length
    ? consumedProductCents(
        service.products.map((u) => ({
          quantity: u.quantity * quantity,
          costCents: u.product.costCents,
          unitEquals: u.product.unitEquals ?? 1,
        })),
      )
    : 0;

  const itemNetCents = matchedComandaItem
    ? Math.max(
        0,
        Math.round(matchedComandaItem.priceCents * quantity) - matchedComandaItem.discountCents,
      )
    : appointmentItem
      ? Math.max(0, appointmentItem.priceCents)
      : 0;

  const orderItemsTotalCents = matchedComandaItem
    ? comandaItems.reduce(
        (sum, item) =>
          sum + Math.max(0, Math.round(item.priceCents * (Number(item.quantity) || 1)) - item.discountCents),
        0,
      )
    : record.appointment?.items.reduce((sum, item) => sum + Math.max(0, item.priceCents), 0) ?? 0;

  const sourceTransactions =
    (record.comanda?.transactions?.length ? record.comanda.transactions : record.appointment?.transactions) ?? [];
  const totalPaymentFeeCents = sourceTransactions
    .filter((tx) => tx.type === "INCOME")
    .reduce((sum, tx) => sum + Math.max(0, tx.feeCents), 0);

  const rawPaymentFeeCents = proratePaymentFeeCents({
    itemNetCents,
    orderItemsTotalCents,
    totalPaymentFeeCents,
  });

  const deductions = computeCommissionDeductions({
    amountCents: record.amountCents,
    percent: record.percent,
    itemNetCents,
    rawConsumedCents,
    rawExtraCostCents,
    rawPaymentFeeCents,
    assistantDiscountCents: 0,
    settings,
  });

  const consumedItems: ConsumedProductBreakdownItem[] = (service?.products ?? []).map((u) => {
    const usedQty = roundStockQty(u.quantity * quantity);
    const eq = u.product.unitEquals && u.product.unitEquals > 0 ? u.product.unitEquals : 1;
    const itemRawCents = Math.max(0, Math.round((usedQty / eq) * u.product.costCents));
    const itemDeductedCents = applyDeductionMode(
      itemRawCents,
      settings.discountConsumedProducts,
      record.percent,
    );
    return {
      productId: u.product.id ?? null,
      productName: u.product.name?.trim() || "Produto",
      quantity: usedQty,
      unit: u.product.unit?.trim() || "un",
      rawCostCents: itemRawCents,
      deductedCents: itemDeductedCents,
    };
  });

  if (consumedItems.length > 0 && settings.discountConsumedProducts !== "NONE") {
    const summedDeducted = consumedItems.reduce((sum, item) => sum + item.deductedCents, 0);
    const diff = deductions.consumedCents - summedDeducted;
    if (diff !== 0) {
      const target =
        [...consumedItems].reverse().find((item) => item.deductedCents + diff >= 0 && item.rawCostCents > 0) ??
        consumedItems[consumedItems.length - 1];
      if (target && target.deductedCents + diff >= 0) {
        target.deductedCents += diff;
      }
    }
  }

  const serviceName =
    service?.name ??
    product?.name ??
    matchedComandaItem?.description ??
    "Serviço";

  const typeLabel =
    matchedComandaItem?.type === "PRODUCT"
      ? "Produto"
      : service?.commissionPct != null
        ? "Serviço"
        : "Normal";

  return {
    settings,
    serviceName,
    quantity,
    typeLabel,
    rawConsumedCents,
    rawExtraCostCents,
    rawPaymentFeeCents,
    consumedItems,
    ...deductions,
  };
}

export function aggregateConsumedProducts(
  items: ConsumedProductBreakdownItem[],
): ConsumedProductBreakdownItem[] {
  const map = new Map<string, ConsumedProductBreakdownItem>();
  for (const item of items) {
    if (item.quantity <= 0 && item.deductedCents <= 0 && item.rawCostCents <= 0) continue;
    const key = item.productId
      ? `${item.productId}::${item.unit}`
      : `${item.productName.toLowerCase()}::${item.unit}`;
    const existing = map.get(key);
    if (existing) {
      existing.quantity = roundStockQty(existing.quantity + item.quantity);
      existing.rawCostCents += item.rawCostCents;
      existing.deductedCents += item.deductedCents;
    } else {
      map.set(key, {
        productId: item.productId,
        productName: item.productName,
        quantity: roundStockQty(item.quantity),
        unit: item.unit,
        rawCostCents: item.rawCostCents,
        deductedCents: item.deductedCents,
      });
    }
  }
  return [...map.values()].sort(
    (a, b) => b.deductedCents - a.deductedCents || a.productName.localeCompare(b.productName),
  );
}

export type CommissionReceiptRowInput = {
  date: string;
  refLabel: string | null;
  clientName: string;
  serviceName: string;
  quantity: number;
  percent: number;
  amountCents: number;
  consumedCents: number;
  consumedItems?: ConsumedProductBreakdownItem[];
  feeCents: number;
  cardFeeCents?: number;
  adminFeeCents?: number;
  extraCostCents: number;
  assistantDiscountCents: number;
  availableCents: number;
  status: "PENDING" | "PAID";
};

function formatBrDate(isoDate: string): string {
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function formatCommissionReceiptText(params: {
  salonName: string;
  professionalName: string;
  from?: string;
  to?: string;
  rows: CommissionReceiptRowInput[];
}): string {
  const allPaid = params.rows.length > 0 && params.rows.every((r) => r.status === "PAID");
  const allPending = params.rows.length > 0 && params.rows.every((r) => r.status === "PENDING");
  const title = allPaid
    ? "RECIBO DE PAGAMENTO DE COMISSÕES"
    : allPending
      ? "DEMONSTRATIVO DE COMISSÕES A PAGAR"
      : "DEMONSTRATIVO / RECIBO DE COMISSÕES";

  const lines: string[] = [
    `*${title}*`,
    params.salonName ? `Salão: ${params.salonName}` : "",
    `Colaboradora: ${params.professionalName}`,
    params.from && params.to
      ? `Período: ${formatBrDate(params.from)} a ${formatBrDate(params.to)}`
      : "",
    "",
    "*Detalhamento dos serviços:*",
  ].filter((line, idx) => idx === 4 || line !== "");

  for (const row of params.rows) {
    const ref = row.refLabel ? ` (${row.refLabel})` : "";
    lines.push(
      `• ${formatBrDate(row.date)} - ${row.clientName}${ref} · ${row.serviceName} (${row.quantity}x)`,
    );
    lines.push(
      `  Comissão (${row.percent.toFixed(2).replace(".", ",")}%): ${formatBRL(row.amountCents)}`,
    );

    const deductedProducts = (row.consumedItems ?? []).filter((item) => item.deductedCents > 0);
    if (deductedProducts.length > 0) {
      for (const prod of deductedProducts) {
        lines.push(
          `  (-) Produto: ${prod.productName} (${formatStockQty(prod.quantity, prod.unit)}): -${formatBRL(prod.deductedCents)}`,
        );
      }
    } else if (row.consumedCents > 0) {
      lines.push(`  (-) Produtos consumidos: -${formatBRL(row.consumedCents)}`);
    }

    if ((row.cardFeeCents ?? 0) > 0) {
      lines.push(`  (-) Taxa bancária/cartão: -${formatBRL(row.cardFeeCents ?? 0)}`);
    }
    if ((row.adminFeeCents ?? 0) > 0) {
      lines.push(`  (-) Taxa adm./imposto: -${formatBRL(row.adminFeeCents ?? 0)}`);
    }
    if (!row.cardFeeCents && !row.adminFeeCents && row.feeCents > 0) {
      lines.push(`  (-) Taxas: -${formatBRL(row.feeCents)}`);
    }
    if (row.extraCostCents > 0) {
      lines.push(`  (-) Custo adicional: -${formatBRL(row.extraCostCents)}`);
    }
    if (row.assistantDiscountCents > 0) {
      lines.push(`  (-) Desconto auxiliares: -${formatBRL(row.assistantDiscountCents)}`);
    }
    lines.push(`  = Líquido: ${formatBRL(row.availableCents)}`);
  }

  const aggregatedProducts = aggregateConsumedProducts(
    params.rows.flatMap((r) => (r.consumedItems ?? []).filter((i) => i.deductedCents > 0)),
  );
  if (aggregatedProducts.length > 0) {
    lines.push("");
    lines.push("*Resumo de produtos descontados:*");
    for (const prod of aggregatedProducts) {
      lines.push(
        `- ${prod.productName} (${formatStockQty(prod.quantity, prod.unit)}): -${formatBRL(prod.deductedCents)}`,
      );
    }
  }

  const grossTotal = params.rows.reduce((sum, r) => sum + r.amountCents, 0);
  const consumedTotal = params.rows.reduce((sum, r) => sum + r.consumedCents, 0);
  const cardFeeTotal = params.rows.reduce((sum, r) => sum + (r.cardFeeCents ?? 0), 0);
  const adminFeeTotal = params.rows.reduce((sum, r) => sum + (r.adminFeeCents ?? 0), 0);
  const unsplitFeeTotal = params.rows.reduce(
    (sum, r) => sum + (!r.cardFeeCents && !r.adminFeeCents ? r.feeCents : 0),
    0,
  );
  const extraCostTotal = params.rows.reduce((sum, r) => sum + r.extraCostCents, 0);
  const assistantTotal = params.rows.reduce((sum, r) => sum + r.assistantDiscountCents, 0);
  const netTotal = params.rows.reduce((sum, r) => sum + r.availableCents, 0);

  lines.push("");
  lines.push("*Resumo financeiro:*");
  lines.push(`Comissão bruta: ${formatBRL(grossTotal)}`);
  if (consumedTotal > 0) lines.push(`(-) Produtos consumidos: -${formatBRL(consumedTotal)}`);
  if (cardFeeTotal > 0) lines.push(`(-) Taxas bancárias/cartão: -${formatBRL(cardFeeTotal)}`);
  if (adminFeeTotal > 0) lines.push(`(-) Taxa adm./imposto: -${formatBRL(adminFeeTotal)}`);
  if (unsplitFeeTotal > 0) lines.push(`(-) Taxas: -${formatBRL(unsplitFeeTotal)}`);
  if (extraCostTotal > 0) lines.push(`(-) Custo adicional: -${formatBRL(extraCostTotal)}`);
  if (assistantTotal > 0) lines.push(`(-) Desconto auxiliares: -${formatBRL(assistantTotal)}`);
  lines.push(`*Total líquido ${allPaid ? "pago" : "a receber"}: ${formatBRL(netTotal)}*`);

  return lines.join("\n");
}


