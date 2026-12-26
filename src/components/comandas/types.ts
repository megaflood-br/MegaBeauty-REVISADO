export type ComandaItemDraft = {
  key: string;
  type: "SERVICE" | "PRODUCT";
  catalogId: string;
  professionalId: string;
  quantity: number;
  priceCents: number;
  discount: string;
  discountType: "money" | "percent";
  clientPackageItemId?: string | null;
  packageLabel?: string | null;
};

export type PaymentDraft = {
  key: string;
  method: string;
  paymentMethodId?: string;
  methodName?: string;
  amountCents: number;
  installments: number;
  date: string;
};

export type PaymentMethodOption = {
  id: string;
  name: string;
  code: string;
  group: string;
  feeBps: number;
  accountName: string;
  settlementDays: number;
};

export type ComandaFormValue = {
  id: string;
  number: number;
  clientId: string;
  clientName: string;
  professionalId: string | null;
  status: string;
  notes: string | null;
  discountCents: number;
  creditCents: number;
  cashbackCents: number;
  paymentMethod: string | null;
  payments?: {
    method: string;
    label: string;
    amountCents: number;
  }[];
  occurredAt: string;
  totalCents: number;
  items: ComandaItemDraft[];
};
