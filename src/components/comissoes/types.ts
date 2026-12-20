import type {
  ConsumedProductBreakdownItem,
  ProfessionalCommissionSettings,
} from "@/lib/commissions";

export type CommissionRow = {
  id: string;
  date: string;
  professionalId: string;
  professionalName: string;
  clientName: string;
  clientId: string | null;
  refLabel: string | null;
  refHref: string | null;
  serviceName: string;
  quantity: number;
  extraCostCents: number;
  feeCents: number;
  cardFeeCents?: number;
  adminFeeCents?: number;
  feePct: number | null;
  percent: number;
  typeLabel: string;
  assistantDiscountCents: number;
  consumedCents: number;
  consumedItems?: ConsumedProductBreakdownItem[];
  amountCents: number;
  availableCents: number;
  status: "PENDING" | "PAID";
};

export type CommissionRule = {
  id: string;
  name: string;
  phone?: string | null;
  commissionPct: number;
  receivesCommission: boolean;
  commissionSettings: ProfessionalCommissionSettings;
};
