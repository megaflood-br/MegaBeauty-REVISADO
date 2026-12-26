"use server";

import { revalidatePath } from "next/cache";
import { addMinutes } from "date-fns";
import QRCode from "qrcode";
import { prisma } from "@/lib/db";
import { hasConflict } from "@/lib/appointments";
import {
  calendarDate,
  formatDayLabel,
  formatTime,
  minutesInTz,
  rangeOfCalendarDate,
} from "@/lib/dates";
import { applyCatalogPrice } from "@/lib/promotions";
import { loadPromoRules } from "@/lib/promo-load";
import { withTenantContext } from "@/lib/tenant-context";
import { appointmentPin } from "@/lib/whatsapp-campaigns";
import {
  PUBLIC_BOOKING_MAX_DAYS,
  isDateInBookingWindow,
  type BookingBusyInterval,
} from "@/lib/booking-availability";
import { formatWorkDaysSummary, isWorkingOnDate, validateWorkingSchedule } from "@/lib/work-days";
import {
  ANY_PROFESSIONAL_ID,
  MAX_PENDING_ONLINE_PER_PHONE,
  buildClientInitiatedWhatsAppMessage,
  buildSafeWhatsAppDeepLink,
  checkPublicBookingRateLimit,
  resolveSalonWhatsAppDigits,
  signBookingStatusToken,
} from "@/lib/public-booking";

export type PublicBookingReceipt = {
  appointmentId: string;
  protocolCode: string;
  status: "PENDING";
  statusToken: string;
  salonName: string;
  salonSlug: string;
  salonPhone: string | null;
  salonAddress: string | null;
  clientName: string;
  professionalName: string;
  anyProfessional: boolean;
  serviceNames: string[];
  date: string;
  dateLabel: string;
  startTime: string;
  endTime: string;
  totalDurationMin: number;
  totalPriceCents: number;
  whatsappUrl: string | null;
  whatsappMessage: string;
  whatsappQrDataUrl: string | null;
};

export type PublicBookingResult =
  | { ok: true; booking: PublicBookingReceipt }
  | { error: string };

export async function getPublicBookingBusySlots(input: {
  slug: string;
  date: string;
}): Promise<{ date: string; busy: BookingBusyInterval[] } | { error: string }> {
  const slug = String(input.slug ?? "").trim();
  const date = String(input.date ?? "").trim();
  const today = calendarDate();

  if (!slug) return { error: "Salão não encontrado." };
  if (!isDateInBookingWindow(date, today, PUBLIC_BOOKING_MAX_DAYS)) {
    return { error: `Escolha uma data entre hoje e os próximos ${PUBLIC_BOOKING_MAX_DAYS} dias.` };
  }

  const tenant = await prisma.tenant.findUnique({
    where: { slug },
    select: { id: true },
  });
  if (!tenant) return { error: "Salão não encontrado." };

  const dayRange = rangeOfCalendarDate(date);
  const [appointments, blocks] = await withTenantContext(tenant.id, () =>
    Promise.all([
      prisma.appointment.findMany({
        where: {
          tenantId: tenant.id,
          status: { notIn: ["CANCELLED"] },
          startAt: { lt: dayRange.end },
          endAt: { gt: dayRange.start },
        },
        select: { professionalId: true, startAt: true, endAt: true },
      }),
      prisma.scheduleBlock.findMany({
        where: {
          tenantId: tenant.id,
          startAt: { lt: dayRange.end },
          endAt: { gt: dayRange.start },
        },
        select: { professionalId: true, startAt: true, endAt: true },
      }),
    ]),
  );

  return {
    date,
    busy: [...appointments, ...blocks].map((row) => ({
      professionalId: row.professionalId,
      startAt: row.startAt.toISOString(),
      endAt: row.endAt.toISOString(),
    })),
  };
}

function safeRevalidate(pathname: string) {
  try {
    revalidatePath(pathname);
  } catch {
    // Non-fatal outside Next.js request context (e.g. unit tests)
  }
}

export async function submitPublicBooking(formData: FormData): Promise<PublicBookingResult> {
  // Honeypot field for simple bot mitigation
  const honeypot = String(formData.get("website") ?? "").trim();
  if (honeypot) {
    return { error: "Não foi possível processar sua solicitação. Tente novamente." };
  }

  const slug = String(formData.get("slug") ?? "").trim();
  const requestedProfessionalId = String(formData.get("professionalId") ?? "").trim() || ANY_PROFESSIONAL_ID;
  const anyProfessional = requestedProfessionalId === ANY_PROFESSIONAL_ID;

  const rawServiceIds = [
    ...formData.getAll("serviceIds").map((value) => String(value ?? "").trim()),
    String(formData.get("serviceId") ?? "").trim(),
  ].filter(Boolean);
  const serviceIds = Array.from(new Set(rawServiceIds)).slice(0, 8);

  const startAt = new Date(String(formData.get("startAt") ?? ""));
  const name = String(formData.get("name") ?? "").trim().replace(/\s+/g, " ").slice(0, 120);
  const phone = String(formData.get("phone") ?? "").replace(/\D/g, "");
  const rawEmail = String(formData.get("email") ?? "").trim().toLowerCase().slice(0, 120);
  const email = rawEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail) ? rawEmail : null;
  const notes = String(formData.get("notes") ?? "").trim().slice(0, 300) || null;

  const tenant = await prisma.tenant.findUnique({ where: { slug } });
  if (!tenant) return { error: "Salão não encontrado." };
  if (!serviceIds.length) {
    return { error: "Selecione pelo menos um serviço." };
  }
  if (name.length < 2 || phone.length < 10 || phone.length > 15) {
    return { error: "Informe seu nome completo e um WhatsApp válido com DDD." };
  }
  if (Number.isNaN(startAt.getTime())) {
    return { error: "Escolha uma data e um horário válidos." };
  }

  const today = calendarDate();
  const bookingDate = calendarDate(startAt);
  if (!isDateInBookingWindow(bookingDate, today, PUBLIC_BOOKING_MAX_DAYS)) {
    return { error: `O agendamento online aceita datas de hoje até ${PUBLIC_BOOKING_MAX_DAYS} dias à frente.` };
  }
  if (startAt.getTime() < Date.now() - 60_000) {
    return { error: "Esse horário já passou. Escolha um horário futuro." };
  }

  if (!checkPublicBookingRateLimit(`${tenant.id}:${phone}`)) {
    return {
      error: "Muitas solicitações seguidas para este WhatsApp. Aguarde alguns minutos e tente novamente.",
    };
  }

  return withTenantContext(tenant.id, async () => {
    const existingPendingCount = await prisma.appointment.count({
      where: {
        tenantId: tenant.id,
        source: "online",
        status: "PENDING",
        startAt: { gte: new Date() },
        client: { phone },
      },
    });
    if (existingPendingCount >= MAX_PENDING_ONLINE_PER_PHONE) {
      return {
        error:
          "Você já possui solicitações aguardando análise da recepção. Envie uma mensagem no WhatsApp do salão para agilizar a confirmação.",
      };
    }

    const [services, professionals] = await Promise.all([
      prisma.service.findMany({
        where: { id: { in: serviceIds }, tenantId: tenant.id, active: true, onlineBooking: true },
      }),
      prisma.professional.findMany({
        where: {
          tenantId: tenant.id,
          active: true,
          generateAgenda: true,
          ...(anyProfessional ? {} : { id: requestedProfessionalId }),
        },
        include: { serviceLinks: { select: { serviceId: true } } },
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      }),
    ]);

    const serviceById = new Map(services.map((item) => [item.id, item]));
    const orderedServices = serviceIds
      .map((id) => serviceById.get(id))
      .filter((item): item is NonNullable<typeof item> => Boolean(item));

    if (orderedServices.length !== serviceIds.length) {
      return { error: "Um ou mais serviços selecionados estão indisponíveis para agendamento online." };
    }
    if (!professionals.length) {
      return { error: "Profissional indisponível." };
    }

    const eligibleProfessionals = professionals.filter((prof) => {
      if (prof.serviceLinks.length === 0) return true;
      const allowedIds = new Set(prof.serviceLinks.map((link) => link.serviceId));
      return orderedServices.every((svc) => allowedIds.has(svc.id));
    });

    if (!eligibleProfessionals.length) {
      if (!anyProfessional) {
        const prof = professionals[0];
        const allowedIds = new Set(prof.serviceLinks.map((link) => link.serviceId));
        const unsupported = orderedServices.find((svc) => !allowedIds.has(svc.id));
        if (unsupported) {
          return { error: `Esta profissional não realiza o serviço "${unsupported.name}".` };
        }
      }
      return { error: "Nenhuma profissional disponível realiza todos os serviços selecionados juntos." };
    }

    const totalDurationMin = orderedServices.reduce((sum, svc) => sum + Math.max(0, svc.durationMin), 0);
    if (totalDurationMin <= 0) {
      return { error: "Duração total inválida para os serviços selecionados." };
    }

    const startMin = minutesInTz(startAt);
    const endMin = startMin + totalDurationMin;
    const endAt = addMinutes(startAt, totalDurationMin);
    const dayRange = rangeOfCalendarDate(bookingDate);
    const eligibleIds = eligibleProfessionals.map((p) => p.id);

    const [dayAppointments, dayBlocks] = await Promise.all([
      prisma.appointment.findMany({
        where: {
          tenantId: tenant.id,
          professionalId: { in: eligibleIds },
          status: { notIn: ["CANCELLED"] },
          startAt: { lt: dayRange.end },
          endAt: { gt: dayRange.start },
        },
        select: { id: true, professionalId: true, startAt: true, endAt: true },
      }),
      prisma.scheduleBlock.findMany({
        where: {
          tenantId: tenant.id,
          professionalId: { in: eligibleIds },
          startAt: { lt: endAt },
          endAt: { gt: startAt },
        },
        select: { id: true, professionalId: true, startAt: true, endAt: true },
      }),
    ]);

    const salonSchedule = {
      openTime: tenant.openTime,
      closeTime: tenant.closeTime,
      workDays: tenant.workDays,
    };

    if (!isWorkingOnDate(tenant.workDays, bookingDate)) {
      return {
        error: `O salão não funciona neste dia da semana (${formatWorkDaysSummary(tenant.workDays)}). Escolha outra data.`,
      };
    }

    // Filter eligible professionals who work on this weekday, during [startMin, endMin] within salon + professional hours, and have zero conflicts.
    const availableCandidates = eligibleProfessionals
      .filter((prof) => {
        const scheduleCheck = validateWorkingSchedule({
          date: bookingDate,
          startMin,
          endMin,
          salon: salonSchedule,
          professional: prof,
        });
        if (!scheduleCheck.ok) return false;

        const profBusy = dayAppointments
          .filter((a) => a.professionalId === prof.id)
          .map((a) => ({ id: a.id, start: a.startAt, end: a.endAt }));
        const profBlocks = dayBlocks
          .filter((b) => b.professionalId === prof.id)
          .map((b) => ({ id: b.id, start: b.startAt, end: b.endAt }));

        return !hasConflict({ start: startAt, end: endAt }, [...profBusy, ...profBlocks]);
      })
      .sort((a, b) => {
        const loadA = dayAppointments.filter((appt) => appt.professionalId === a.id).length;
        const loadB = dayAppointments.filter((appt) => appt.professionalId === b.id).length;
        return loadA - loadB || a.name.localeCompare(b.name, "pt-BR");
      });

    if (!availableCandidates.length) {
      if (!anyProfessional) {
        const prof = eligibleProfessionals[0];
        const scheduleCheck = validateWorkingSchedule({
          date: bookingDate,
          startMin,
          endMin,
          salon: salonSchedule,
          professional: prof,
        });
        if (!scheduleCheck.ok) {
          return { error: scheduleCheck.error };
        }
      } else if (eligibleProfessionals.every((prof) => !isWorkingOnDate(prof.workDays, bookingDate))) {
        return {
          error: "Nenhuma profissional atende neste dia da semana. Escolha outra data.",
        };
      }
      return {
        error: "Não há bloco contíguo livre para toda a duração dos serviços neste horário. Escolha outro.",
      };
    }

    const chosenProfessional = availableCandidates[0];

    const [client, promoRules] = await Promise.all([
      prisma.client.upsert({
        where: { tenantId_phone: { tenantId: tenant.id, phone } },
        update: { name, ...(email ? { email } : {}) },
        create: { tenantId: tenant.id, name, phone, ...(email ? { email } : {}), source: "online" },
      }),
      loadPromoRules(tenant.id),
    ]);

    let cursor = startAt;
    const itemsToCreate = orderedServices.map((svc) => {
      const itemStart = cursor;
      cursor = addMinutes(cursor, svc.durationMin);
      return {
        serviceId: svc.id,
        professionalId: chosenProfessional.id,
        startAt: itemStart,
        priceCents: applyCatalogPrice(promoRules, bookingDate, "SERVICE", svc.id, svc.priceCents).priceCents,
        durationMin: svc.durationMin,
      };
    });

    const totalPriceCents = itemsToCreate.reduce((sum, item) => sum + item.priceCents, 0);

    // IMPORTANT ANTI-SPAM FLOW:
    // Online requests are created as PENDING (awaiting reception review) with NO cold outbound
    // WhatsApp message sent here. Instead, the client initiates the first WhatsApp message from
    // the confirmation screen, opening the 24h conversation window so reception approval and
    // future reminders follow normally with minimal spam/ban risk.
    const appointment = await prisma.appointment.create({
      data: {
        tenantId: tenant.id,
        professionalId: chosenProfessional.id,
        clientId: client.id,
        startAt,
        endAt,
        status: "PENDING",
        source: "online",
        notes,
        items: {
          create: itemsToCreate,
        },
      },
      include: {
        professional: { select: { name: true } },
        items: { include: { service: { select: { name: true } } } },
      },
    });

    safeRevalidate("/agenda");
    safeRevalidate("/dashboard");

    const protocolCode = appointmentPin(appointment.id);
    const serviceNames = appointment.items.map((item) => item.service.name);
    const dateLabel = formatDayLabel(bookingDate);
    const startTime = formatTime(appointment.startAt);
    const endTime = formatTime(appointment.endAt);

    const whatsappMessage = buildClientInitiatedWhatsAppMessage({
      protocolCode,
      salonName: tenant.name,
      clientName: client.name,
      serviceNames,
      dateLabel,
      startTime,
      professionalName: appointment.professional.name,
      anyProfessional,
    });
    const salonDigits = resolveSalonWhatsAppDigits(tenant);
    const whatsappUrl = buildSafeWhatsAppDeepLink(salonDigits, whatsappMessage);

    let whatsappQrDataUrl: string | null = null;
    if (whatsappUrl) {
      try {
        whatsappQrDataUrl = await QRCode.toDataURL(whatsappUrl, {
          width: 200,
          margin: 1,
          color: { dark: "#0f172a", light: "#ffffff" },
        });
      } catch {
        whatsappQrDataUrl = null;
      }
    }

    const statusToken = signBookingStatusToken(appointment.id, tenant.id);

    return {
      ok: true,
      booking: {
        appointmentId: appointment.id,
        protocolCode,
        status: "PENDING",
        statusToken,
        salonName: tenant.name,
        salonSlug: tenant.slug,
        salonPhone: tenant.phone ?? null,
        salonAddress: [tenant.address, tenant.city].filter(Boolean).join(" · ") || null,
        clientName: client.name,
        professionalName: appointment.professional.name,
        anyProfessional,
        serviceNames,
        date: bookingDate,
        dateLabel,
        startTime,
        endTime,
        totalDurationMin,
        totalPriceCents,
        whatsappUrl,
        whatsappMessage,
        whatsappQrDataUrl,
      },
    };
  });
}

/**
 * Legacy-compatible wrapper returning `{ ok: true }` or `{ error }`.
 */
export async function publicBook(formData: FormData): Promise<{ ok: true } | { error: string }> {
  const result = await submitPublicBooking(formData);
  if ("error" in result) return { error: result.error };
  return { ok: true };
}
