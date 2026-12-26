import type { AppointmentStatus } from "@/lib/constants";

export type AgendaClient = {
  id: string;
  name: string;
  phone: string;
  birthDate: string | null;
  creditCents: number;
  cashbackCents: number;
  openComandas: number;
  packages: { name: string; remaining: number; priceCents: number }[];
};

export type AgendaService = {
  id: string;
  name: string;
  durationMin: number;
  priceCents: number;
  categoryId?: string | null;
  categoryName?: string | null;
  categorySortOrder?: number | null;
};

export type AgendaProfessional = {
  id: string;
  name: string;
  color: string;
  specialty: string | null;
  workStart: string;
  workEnd: string;
  workDays?: string;
  serviceIds?: string[];
};

export type AgendaAppointment = {
  id: string;
  startAt: string;
  endAt: string;
  status: AppointmentStatus;
  colorId?: string | null;
  source?: string;
  notes: string | null;
  professionalId: string;
  comandaId: string | null;
  comandaStatus?: string | null;
  client: { id: string; name: string; phone: string };
  items: {
    serviceId: string;
    professionalId: string | null;
    startAt: string | null;
    durationMin: number;
    priceCents: number;
    service: { name: string; color: string };
  }[];
};

export type PendingOnlineRequest = {
  id: string;
  protocolCode: string;
  date: string;
  startAt: string;
  endAt: string;
  clientName: string;
  clientPhone: string;
  professionalName: string;
  serviceNames: string[];
  notes: string | null;
  whatsappInitiated: boolean;
};

export type AgendaScheduleBlock = {
  id: string;
  professionalId: string;
  startAt: string;
  endAt: string;
  reason: string | null;
};
