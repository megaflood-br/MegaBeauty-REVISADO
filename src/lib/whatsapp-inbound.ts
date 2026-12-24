import { prisma } from "@/lib/db";
import { calendarDate, formatDayLabel, formatTime } from "@/lib/dates";
import { markMarketingReplies } from "@/lib/marketing";
import { applyGlobalMarketingOptOut } from "@/lib/marketing-dispatch";
import { extractOnlineBookingCode } from "@/lib/public-booking";
import { maybeReplyAsReceptionist } from "@/lib/receptionist-runtime";
import { appointmentPin, whatsappPhoneCandidates } from "@/lib/whatsapp-campaigns";
import { botPausedUntilFromNow } from "@/lib/whatsapp-copy";
import {
  DEFAULT_OPT_OUT_CONFIRMATION,
  isMarketingOptOutMessage,
  normalizeWhatsAppLine,
  parseMarketingWhatsAppConfig,
  type WhatsAppLine,
} from "@/lib/whatsapp-marketing-line";
import { normalizeWhatsAppProvider, type WhatsAppProvider } from "@/lib/whatsapp-meta";
import { sendSalonWhatsApp } from "@/lib/whatsapp-send";

export function conversationPhoneCandidates(rawPhone: string): string[] {
  const digits = rawPhone.replace(/\D/g, "");
  if (!digits) return [];
  const out = new Set<string>([digits, ...whatsappPhoneCandidates(digits)]);

  // Brazilian mobile 9th-digit compatibility (DDD + 8 digits <-> DDD + 9 + 8 digits)
  const local = digits.startsWith("55") && digits.length >= 12 ? digits.slice(2) : digits;
  if (local.length === 11 && local[2] === "9") {
    const withoutNine = `${local.slice(0, 2)}${local.slice(3)}`;
    out.add(withoutNine);
    out.add(`55${withoutNine}`);
  } else if (local.length === 10) {
    const withNine = `${local.slice(0, 2)}9${local.slice(2)}`;
    out.add(withNine);
    out.add(`55${withNine}`);
  }
  return [...out];
}

async function findMatchingConversation(tenantId: string, phone: string) {
  const candidates = conversationPhoneCandidates(phone);
  if (!candidates.length) return null;
  const rows = await prisma.conversation.findMany({
    where: { tenantId, phone: { in: candidates } },
    orderBy: { lastMessageAt: "desc" },
    take: 5,
    select: { id: true, phone: true, clientId: true },
  });
  return rows.find((row) => row.phone === phone) ?? rows[0] ?? null;
}

async function findMatchingClient(tenantId: string, phone: string) {
  const candidates = conversationPhoneCandidates(phone);
  if (!candidates.length) return null;
  return prisma.client.findFirst({
    where: { tenantId, phone: { in: candidates } },
    select: { id: true },
  });
}

async function duplicateMessage(conversationId: string, waId?: string | null) {
  if (!waId) return null;
  return prisma.message.findFirst({
    where: { conversationId, waId },
    select: { id: true, direction: true, body: true },
  });
}

export async function ingestOutboundFromDevice(input: {
  tenantId: string;
  phone: string;
  body: string;
  waId?: string | null;
  line?: WhatsAppLine;
}) {
  const line = normalizeWhatsAppLine(input.line);
  const phone = input.phone.replace(/\D/g, "");
  const body = input.body.trim();
  if (!phone || !body) return { skipped: "empty" as const };

  const existingConversation = await findMatchingConversation(input.tenantId, phone);

  if (existingConversation) {
    const existing = await duplicateMessage(existingConversation.id, input.waId);
    if (existing) return { skipped: "duplicate" as const, conversationId: existingConversation.id };

    const echo = await prisma.message.findFirst({
      where: {
        conversationId: existingConversation.id,
        direction: "OUT",
        body,
        createdAt: { gte: new Date(Date.now() - 30_000) },
      },
      select: { id: true, waId: true },
    });
    if (echo) {
      if (input.waId && !echo.waId) {
        await prisma.message.update({ where: { id: echo.id }, data: { waId: input.waId } });
      }
      return { skipped: "echo" as const, conversationId: existingConversation.id };
    }
  }

  const client = await findMatchingClient(input.tenantId, phone);
  const pausedUntil = botPausedUntilFromNow();
  const targetPhone = existingConversation?.phone ?? phone;
  const conversation = existingConversation
    ? await prisma.conversation.update({
        where: { id: existingConversation.id },
        data: {
          lastMessageAt: new Date(),
          clientId: client?.id ?? existingConversation.clientId,
          botPausedUntil: pausedUntil,
          whatsappLine: line,
        },
      })
    : await prisma.conversation.upsert({
        where: { tenantId_phone: { tenantId: input.tenantId, phone: targetPhone } },
        update: { lastMessageAt: new Date(), clientId: client?.id, botPausedUntil: pausedUntil, whatsappLine: line },
        create: {
          tenantId: input.tenantId,
          phone: targetPhone,
          clientId: client?.id,
          lastMessageAt: new Date(),
          botPausedUntil: pausedUntil,
          whatsappLine: line,
        },
      });

  await prisma.message.create({
    data: {
      conversationId: conversation.id,
      direction: "OUT",
      body,
      source: "HUMAN",
      waId: input.waId || undefined,
    },
  });
  return { skipped: null, conversationId: conversation.id };
}

export async function ingestInboundWhatsApp(input: {
  tenantId: string;
  phone: string;
  body: string;
  waId?: string | null;
  channel: WhatsAppProvider;
  line?: WhatsAppLine;
}) {
  const line = normalizeWhatsAppLine(input.line);
  const phone = input.phone.replace(/\D/g, "");
  const body = input.body.trim();
  if (!phone || !body) return { skipped: "empty" as const, botStatus: "skipped:empty" };

  const [tenant, client, existingConversation] = await Promise.all([
    prisma.tenant.findUnique({
      where: { id: input.tenantId },
      select: { whatsappProvider: true, marketingWhatsappJson: true },
    }),
    findMatchingClient(input.tenantId, phone),
    findMatchingConversation(input.tenantId, phone),
  ]);

  if (existingConversation) {
    const existing = await duplicateMessage(existingConversation.id, input.waId);
    if (existing) {
      return { skipped: "duplicate" as const, conversationId: existingConversation.id, botStatus: "duplicate" };
    }
  }

  const conversation = existingConversation
    ? await prisma.conversation.update({
        where: { id: existingConversation.id },
        data: {
          lastMessageAt: new Date(),
          unread: { increment: 1 },
          clientId: client?.id ?? existingConversation.clientId,
          whatsappLine: line,
        },
      })
    : await prisma.conversation.upsert({
        where: { tenantId_phone: { tenantId: input.tenantId, phone } },
        update: { lastMessageAt: new Date(), unread: { increment: 1 }, clientId: client?.id, whatsappLine: line },
        create: {
          tenantId: input.tenantId,
          phone,
          clientId: client?.id,
          lastMessageAt: new Date(),
          unread: 1,
          whatsappLine: line,
        },
      });

  await prisma.message.create({
    data: {
      conversationId: conversation.id,
      direction: "IN",
      body,
      waId: input.waId || undefined,
    },
  });

  await markMarketingReplies({
    tenantId: input.tenantId,
    phone,
    body,
    conversationId: conversation.id,
  }).catch(() => 0);

  const active = normalizeWhatsAppProvider(tenant?.whatsappProvider);
  if (line === "primary" && active !== input.channel) {
    return {
      skipped: "other-channel" as const,
      conversationId: conversation.id,
      botStatus: `other-channel:${active}`,
    };
  }

  const mktConfig = parseMarketingWhatsAppConfig(tenant?.marketingWhatsappJson);
  if (mktConfig.autoOptOutEnabled && isMarketingOptOutMessage(body)) {
    await applyGlobalMarketingOptOut(input.tenantId, phone).catch(() => null);
    await prisma.conversation.update({
      where: { id: conversation.id },
      data: { botPausedUntil: botPausedUntilFromNow(24) },
    });
    const confirmText = mktConfig.optOutConfirmationText.trim() || DEFAULT_OPT_OUT_CONFIRMATION;
    const sent = await sendSalonWhatsApp({
      tenantId: input.tenantId,
      phone: conversation.phone,
      text: confirmText,
      presence: true,
      line,
    }).catch(() => ({ sent: false as const }));
    if (sent.sent) {
      await prisma.message.create({
        data: {
          conversationId: conversation.id,
          direction: "OUT",
          body: confirmText,
          source: "BOT",
        },
      });
    }
    return { skipped: null, conversationId: conversation.id, botStatus: "opt-out-global" };
  }

  const bookingCode = extractOnlineBookingCode(body);
  if (bookingCode && client?.id) {
    const pendingOnline = await prisma.appointment.findMany({
      where: {
        tenantId: input.tenantId,
        source: "online",
        status: "PENDING",
        clientId: client.id,
        createdAt: { gte: new Date(Date.now() - 1000 * 60 * 60 * 48) },
      },
      include: {
        client: { select: { name: true } },
        items: { include: { service: { select: { name: true } } }, orderBy: { startAt: "asc" } },
      },
      orderBy: { createdAt: "desc" },
      take: 10,
    });

    const matched = pendingOnline.find((appt) => appointmentPin(appt.id) === bookingCode);
    if (matched) {
      const firstName = matched.client.name.trim().split(/\s+/)[0] || "cliente";
      const serviceNames = matched.items.map((item) => item.service.name).filter(Boolean).join(" + ") || "seu atendimento";
      const dayLabel = formatDayLabel(calendarDate(matched.startAt));
      const timeLabel = formatTime(matched.startAt);
      const ackText = `Oi ${firstName}! Recebemos sua solicitação de agendamento (#${bookingCode}) para ${serviceNames} em ${dayLabel} às ${timeLabel}. Nossa recepção já está analisando e te confirma por aqui em instantes!`;

      await prisma.conversation.update({
        where: { id: conversation.id },
        data: { botPausedUntil: botPausedUntilFromNow() },
      });

      const sent = await sendSalonWhatsApp({
        tenantId: input.tenantId,
        phone: conversation.phone,
        text: ackText,
        presence: true,
        line,
      }).catch(() => ({ sent: false as const }));

      if (sent.sent) {
        await prisma.message.create({
          data: {
            conversationId: conversation.id,
            direction: "OUT",
            body: ackText,
            source: "BOT",
          },
        });
      }

      return { skipped: null, conversationId: conversation.id, botStatus: "online-booking-ack" };
    }
  }

  const reply = await maybeReplyAsReceptionist({
    tenantId: input.tenantId,
    conversationId: conversation.id,
    phone,
    incoming: body,
    line,
  }).catch((error) => {
    console.error("[receptionist] auto-reply failed:", error);
    return { skipped: "error" as const };
  });

  const botStatus = reply && "skipped" in reply && reply.skipped ? `bot-skipped:${reply.skipped}` : "bot-replied";
  return { skipped: null, conversationId: conversation.id, botStatus };
}
