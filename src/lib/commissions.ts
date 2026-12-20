export type CommissionValueType = "PERCENT" | "FIXED";
export type AssistantDiscountFrom = "ESTABLISHMENT" | "PROFESSIONAL" | "SPLIT";
export type AssistantBasis = "GROSS" | "NET" | "PROFESSIONAL_COMMISSION";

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
