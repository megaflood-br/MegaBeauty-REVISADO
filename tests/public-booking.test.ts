import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { withTenantContext } from "@/lib/tenant-context";
import { calendarDate, shiftCalendarDate, zonedDateTime } from "@/lib/dates";
import {
  groupSlotsByPeriod,
  publicBookingAggregateSlots,
  publicBookingSlotOptions,
  type BookingBusyInterval,
} from "@/lib/booking-availability";
import {
  formatWorkDaysSummary,
  isWorkingOnDate,
  parseStrictWorkDays,
  parseWorkDays,
  serializeWorkDays,
  weekdayOfCalendarDate,
} from "@/lib/work-days";
import {
  ANY_PROFESSIONAL_ID,
  buildClientInitiatedWhatsAppMessage,
  buildSafeWhatsAppDeepLink,
  checkPublicBookingRateLimit,
  extractOnlineBookingCode,
  formatPhoneMaskBR,
  resolveSalonWhatsAppDigits,
  signBookingStatusToken,
  verifyBookingStatusToken,
} from "@/lib/public-booking";
import { submitPublicBooking } from "@/app/actions/booking";

describe("agendamento público: disponibilidade agregada e períodos", () => {
  it("une horários contíguos disponíveis entre múltiplas profissionais e agrupa por período", () => {
    const date = "2026-08-12";
    const busy: BookingBusyInterval[] = [
      {
        professionalId: "pro-1",
        startAt: zonedDateTime(date, "09:00").toISOString(),
        endAt: zonedDateTime(date, "10:00").toISOString(),
      },
      {
        professionalId: "pro-2",
        startAt: zonedDateTime(date, "14:00").toISOString(),
        endAt: zonedDateTime(date, "16:00").toISOString(),
      },
    ];

    const slots = publicBookingAggregateSlots({
      date,
      openTime: "09:00",
      closeTime: "20:00",
      slotMinutes: 60,
      durationMin: 60,
      professionals: [
        { id: "pro-1", workStart: "09:00", workEnd: "15:00" },
        { id: "pro-2", workStart: "09:00", workEnd: "20:00" },
      ],
      busy,
      today: "2026-08-10",
    });

    // At 09:00 only pro-2 is free; at 10:00 both are free; at 18:00 only pro-2 works
    const slot09 = slots.find((s) => s.start === "09:00");
    const slot10 = slots.find((s) => s.start === "10:00");
    const slot14 = slots.find((s) => s.start === "14:00");
    const slot18 = slots.find((s) => s.start === "18:00");

    expect(slot09?.availableProfessionalIds).toEqual(["pro-2"]);
    expect(slot10?.availableProfessionalIds).toEqual(["pro-1", "pro-2"]);
    expect(slot14?.availableProfessionalIds).toEqual(["pro-1"]);
    expect(slot18?.availableProfessionalIds).toEqual(["pro-2"]);

    const grouped = groupSlotsByPeriod(slots);
    expect(grouped.map((g) => g.label)).toEqual(["Manhã", "Tarde", "Noite"]);
    expect(grouped[0].slots.every((s) => s.start < "12:00")).toBe(true);
    expect(grouped[1].slots.every((s) => s.start >= "12:00" && s.start < "18:00")).toBe(true);
    expect(grouped[2].slots.every((s) => s.start >= "18:00")).toBe(true);
  });

  it("respeita dias da semana disponíveis (workDays) no expediente individual e agregado", () => {
    // 2026-08-16 is Sunday (0), 2026-08-17 is Monday (1), 2026-08-18 is Tuesday (2)
    expect(weekdayOfCalendarDate("2026-08-16")).toBe(0);
    expect(weekdayOfCalendarDate("2026-08-17")).toBe(1);
    expect(weekdayOfCalendarDate("2026-08-18")).toBe(2);

    expect(parseWorkDays("2,4,6")).toEqual([2, 4, 6]);
    expect(parseStrictWorkDays("")).toEqual([]);
    expect(serializeWorkDays([5, 1, 3, 1])).toBe("1,3,5");
    expect(formatWorkDaysSummary("1,2,3,4,5")).toBe("Seg a Sex");
    expect(formatWorkDaysSummary("1,2,3,4,5,6")).toBe("Seg a Sáb");
    expect(formatWorkDaysSummary("0,1,2,3,4,5,6")).toBe("Todos os dias");
    expect(formatWorkDaysSummary("2,4,6")).toBe("Ter, Qui, Sáb");

    expect(isWorkingOnDate("1,2,3,4,5,6", "2026-08-16")).toBe(false);
    expect(isWorkingOnDate("1,2,3,4,5,6", "2026-08-17")).toBe(true);
    expect(isWorkingOnDate(undefined, "2026-08-16")).toBe(true);

    const sundaySlots = publicBookingSlotOptions({
      date: "2026-08-16",
      openTime: "09:00",
      closeTime: "18:00",
      slotMinutes: 60,
      durationMin: 60,
      professionalId: "pro-1",
      workDays: "1,2,3,4,5,6",
      busy: [],
      today: "2026-08-10",
    });
    expect(sundaySlots).toEqual([]);

    // Aggregate on Monday: pro-1 works Tue/Thu/Sat (2,4,6), pro-2 works Mon-Fri (1,2,3,4,5)
    const mondayAggregate = publicBookingAggregateSlots({
      date: "2026-08-17",
      openTime: "09:00",
      closeTime: "12:00",
      slotMinutes: 60,
      durationMin: 60,
      professionals: [
        { id: "pro-1", workStart: "09:00", workEnd: "12:00", workDays: "2,4,6" },
        { id: "pro-2", workStart: "09:00", workEnd: "12:00", workDays: "1,2,3,4,5" },
      ],
      busy: [],
      today: "2026-08-10",
    });
    expect(mondayAggregate.length).toBeGreaterThan(0);
    expect(mondayAggregate.every((s) => s.availableProfessionalIds.join(",") === "pro-2")).toBe(true);
  });
});

describe("agendamento público: helpers WhatsApp anti-spam e segurança", () => {
  it("resolve o número de WhatsApp priorizando o provedor ativo do salão", () => {
    expect(
      resolveSalonWhatsAppDigits({
        whatsappProvider: "official",
        metaNumber: "(11) 98888-1111",
        evolutionNumber: "(11) 97777-2222",
        phone: "(11) 3333-4444",
      }),
    ).toBe("5511988881111");

    expect(
      resolveSalonWhatsAppDigits({
        whatsappProvider: "evolution",
        metaNumber: "(11) 98888-1111",
        evolutionNumber: "(11) 97777-2222",
        phone: "(11) 3333-4444",
      }),
    ).toBe("5511977772222");

    expect(
      resolveSalonWhatsAppDigits({
        whatsappProvider: "evolution",
        evolutionNumber: "",
        metaNumber: "",
        phone: "(21) 99999-0000",
      }),
    ).toBe("5521999990000");
  });

  it("gera mensagem iniciada pela cliente e link seguro wa.me rejeitando números inválidos", () => {
    const msg = buildClientInitiatedWhatsAppMessage({
      protocolCode: "a4f2",
      salonName: "Studio Aurora",
      clientName: "Marina Costa",
      serviceNames: ["Escova", "Hidratação"],
      dateLabel: "qua., 12 ago.",
      startTime: "14:30",
      anyProfessional: true,
    });

    expect(msg).toContain("#A4F2");
    expect(msg).toContain("Escova + Hidratação");
    expect(msg).toContain("primeira disponível");
    expect(msg).toContain("Marina Costa");

    const url = buildSafeWhatsAppDeepLink("5511999998888", msg);
    expect(url).toMatch(/^https:\/\/wa\.me\/5511999998888\?text=/);

    expect(buildSafeWhatsAppDeepLink("javascript:alert(1)", msg)).toBeNull();
    expect(buildSafeWhatsAppDeepLink("123", msg)).toBeNull();
  });

  it("extrai código de protocolo #XXXX da mensagem inbound e valida token assinado de status", () => {
    expect(extractOnlineBookingCode("Olá! Solicitei pelo site (código #a9f0):")).toBe("A9F0");
    expect(extractOnlineBookingCode("Confirmando #7B2C para amanhã")).toBe("7B2C");
    expect(extractOnlineBookingCode("Oi, quero cortar cabelo")).toBeNull();

    const token = signBookingStatusToken("appt_123", "tenant_abc");
    expect(token).toHaveLength(32);
    expect(verifyBookingStatusToken("appt_123", "tenant_abc", token)).toBe(true);
    expect(verifyBookingStatusToken("appt_123", "tenant_other", token)).toBe(false);
    expect(verifyBookingStatusToken("appt_999", "tenant_abc", token)).toBe(false);
    expect(verifyBookingStatusToken("appt_123", "tenant_abc", "0".repeat(32))).toBe(false);
  });

  it("aplica rate limit por janela deslizante e máscara brasileira de telefone", () => {
    const key = `test-rl-${Date.now()}`;
    const base = 1_700_000_000_000;
    for (let i = 0; i < 6; i += 1) {
      expect(checkPublicBookingRateLimit(key, base + i * 1000)).toBe(true);
    }
    expect(checkPublicBookingRateLimit(key, base + 7000)).toBe(false);
    // After 10-minute window expires, allowed again
    expect(checkPublicBookingRateLimit(key, base + 11 * 60 * 1000)).toBe(true);

    expect(formatPhoneMaskBR("11987654321")).toBe("(11) 98765-4321");
    expect(formatPhoneMaskBR("1133445566")).toBe("(11) 3344-5566");
  });
});

describe("submitPublicBooking: fluxo online em análise sem disparo frio de WhatsApp", () => {
  it("cria solicitação PENDING com auto-alocação de profissional, link wa.me e zero mensagens OUT", async () => {
    const tenant = await prisma.tenant.findUnique({ where: { slug: "studio-aurora" } });
    expect(tenant).toBeTruthy();
    if (!tenant) return;

    const service = await withTenantContext(tenant.id, () =>
      prisma.service.findFirst({
        where: { tenantId: tenant.id, active: true, onlineBooking: true },
        orderBy: { durationMin: "asc" },
      }),
    );
    expect(service).toBeTruthy();
    if (!service) return;

    // Honeypot must block bot submission
    const botForm = new FormData();
    botForm.set("slug", tenant.slug);
    botForm.set("website", "https://spam.example");
    const botRes = await submitPublicBooking(botForm);
    expect("error" in botRes).toBe(true);

    const uniqueSuffix = String(Math.floor(1000 + Math.random() * 9000));
    const testPhone = `1197766${uniqueSuffix}`;
    const candidateDate = shiftCalendarDate(calendarDate(), 6);
    const targetDate = weekdayOfCalendarDate(candidateDate) === 0 ? shiftCalendarDate(candidateDate, 1) : candidateDate;
    const startAt = zonedDateTime(targetDate, "10:00");

    const form = new FormData();
    form.set("slug", tenant.slug);
    form.set("professionalId", ANY_PROFESSIONAL_ID);
    form.append("serviceIds", service.id);
    form.set("startAt", startAt.toISOString());
    form.set("name", "Teste Agendamento Online");
    form.set("phone", testPhone);
    form.set("notes", "Preferência por secagem natural");

    let createdAppointmentId: string | null = null;
    try {
      const res = await submitPublicBooking(form);
      expect("ok" in res && res.ok).toBe(true);
      if (!("ok" in res)) return;

      createdAppointmentId = res.booking.appointmentId;
      expect(res.booking.status).toBe("PENDING");
      expect(res.booking.anyProfessional).toBe(true);
      expect(res.booking.protocolCode).toMatch(/^[A-Z0-9]{4}$/);
      expect(res.booking.whatsappMessage).toContain(`#${res.booking.protocolCode}`);
      expect(verifyBookingStatusToken(res.booking.appointmentId, tenant.id, res.booking.statusToken)).toBe(true);
      if (res.booking.whatsappUrl) {
        expect(res.booking.whatsappUrl).toMatch(/^https:\/\/wa\.me\/\d{10,15}\?text=/);
      }

      await withTenantContext(tenant.id, async () => {
        const saved = await prisma.appointment.findUnique({
          where: { id: res.booking.appointmentId },
          select: { status: true, source: true, clientId: true },
        });
        expect(saved?.status).toBe("PENDING");
        expect(saved?.source).toBe("online");

        // Anti-spam guarantee: NO outbound WhatsApp messages or campaign sends on submit
        const outboundMessages = await prisma.message.count({
          where: {
            direction: "OUT",
            conversation: { tenantId: tenant.id, phone: { contains: testPhone.slice(-8) } },
          },
        });
        const campaignSends = await prisma.campaignSend.count({
          where: { clientId: saved?.clientId ?? "" },
        });
        expect(outboundMessages).toBe(0);
        expect(campaignSends).toBe(0);
      });
    } finally {
      await withTenantContext(tenant.id, async () => {
        if (createdAppointmentId) {
          await prisma.appointment.deleteMany({ where: { id: createdAppointmentId, tenantId: tenant.id } });
        }
        await prisma.client.deleteMany({ where: { tenantId: tenant.id, phone: testPhone } });
      });
    }
  });
});
