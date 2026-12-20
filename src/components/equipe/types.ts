import type {
  AssistantBasis,
  AssistantDiscountFrom,
  CommissionValueType,
  ProfessionalCommissionSettings,
} from "@/lib/commissions";

export type TeamCatalogService = {
  id: string;
  name: string;
  active: boolean;
  commissionPct: number | null;
};

export type TeamCatalogProduct = {
  id: string;
  name: string;
  active: boolean;
  commissionPct: number | null;
};

export type ProfessionalCommissionRuleFormValue = {
  id?: string;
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

export type ProfessionalFormValue = {
  id: string;
  name: string;
  nickname: string | null;
  color: string;
  phone: string | null;
  specialty: string | null;
  commissionPct: number;
  active: boolean;
  workStart: string;
  workEnd: string;
  workDays: string;
  imageUrl: string | null;
  birthDate: string | null;
  document: string | null;
  rg: string | null;
  notes: string | null;
  zip: string | null;
  address: string | null;
  addressNumber: string | null;
  complement: string | null;
  district: string | null;
  city: string | null;
  state: string | null;
  onlineBooking: boolean;
  generateAgenda: boolean;
  receivesCommission: boolean;
  isStockist: boolean;
  salonPartner: boolean;
  sortOrder: number;
  user: { id: string; email: string; role: string; name: string } | null;
  serviceIds: string[];
  commissionSettings: ProfessionalCommissionSettings;
  commissionRules: ProfessionalCommissionRuleFormValue[];
};
