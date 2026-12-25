import { prisma } from "@/lib/db";
import { calendarDate, formatTime, rangeOfCalendarDate } from "@/lib/dates";
import { formatBRL } from "@/lib/money";
import { resolvePlatformIntegrations } from "@/lib/integrations";
import { checkPlatformModule } from "@/lib/platform-modules-server";
import {
  hasInboundWhatsAppChat,
  isMarketingWhatsAppConnected,
  sendSalonWhatsApp,
} from "@/lib/whatsapp-send";
import { PROACTIVE_CAMPAIGN_TRIGGERS, spin } from "@/lib/whatsapp-copy";
import {
  appointmentPin,
  bookingLink,
  campaignByTrigger,
  isPromotionalCampaignTrigger,
  normalizeCampaignTrigger,
  normalizeWhatsAppPhone,
  PROMOTIONAL_CAMPAIGN_TRIGGERS,
  renderCampaignTemplate,
  type CampaignTrigger,
} from "@/lib/whatsapp-campaigns";
import {
  computeEffectiveDailyLimit,
  parseMarketingQueueHealth,
  parseMarketingWhatsAppConfig,
  serializeMarketingQueueHealth,
  type WhatsAppLine,
} from "@/lib/whatsapp-marketing-line";

export type CampaignVars = {
  data?: string;
  hora?: string;
  profissional?: string;
  servico?: string;
  status?: string;
  valor?: string;
  link?: string;
  pin?: string;
};

async function alreadySent(tenantId: string, trigger: CampaignTrigger, clientId: string, sentOn: string) {
  const row = await prisma.campaignSend.findUnique({
    where: { tenantId_trigger_clientId_sentOn: { tenantId, trigger, clientId, sentOn } },
    select: { id: true },
  });
  return Boolean(row);
}

async function countPromotionalSendsToday(tenantId: string, now = new Date()): Promise<number> {
  const todayRange = rangeOfCalendarDate(calendarDate(now));
  const [listSends, autoSends] = await Promise.all([
    prisma.marketingRecipient.count({
      where: {
        tenantId,
        status: { in: ["SENT", "REPLIED", "RESOLVED"] },
        sentAt: { gte: todayRange.start, lt: todayRange.end },
      },
    }),
    prisma.campaignSend.count({
      where: {
        tenantId,
        trigger: { in: [...PROMOTIONAL_CAMPAIGN_TRIGGERS] },
        createdAt: { gte: todayRange.start, lt: todayRange.end },
      },
    }),
  ]);
  return listSends + autoSends;
}

export async function dispatchCampaign(input: {
  tenantId: string;
  trigger: CampaignTrigger | string;
  client: { id: string; name: string; phone: string | null };
  sentOn: string;
  vars?: CampaignVars;
  force?: boolean;
  templateOverride?: string;
}) {
  const trigger = normalizeCampaignTrigger(String(input.trigger));
  if (!trigger) return { skipped: true as const, reason: "Campanha desconhecida." };
  const phone = normalizeWhatsAppPhone(input.client.phone ?? "");
  if (phone.length < 10) return { skipped: true as const, reason: "Informe um celular com DDD." };

  const promotional = isPromotionalCampaignTrigger(trigger);

  if (!input.force && promotional) {
    const clientOpt = await prisma.client.findFirst({
      where: { id: input.client.id, tenantId: input.tenantId },
      select: { notifications: true, marketingOptOutAt: true },
    });
    if (clientOpt && (clientOpt.notifications === false || Boolean(clientOpt.marketingOptOutAt))) {
      return { skipped: true as const, reason: "Cliente solicitou não receber campanhas (opt-out global)." };
    }
  }

  const [tenant, automation, server] = await Promise.all([
    prisma.tenant.findUnique({
      where: { id: input.tenantId },
      select: {
        name: true,
        slug: true,
        plan: true,
        mktEvolutionInstance: true,
        mktEvolutionStatus: true,
        marketingWhatsappJson: true,
        mktHealthJson: true,
      },
    }),
    prisma.automation.findFirst({ where: { tenantId: input.tenantId, trigger } }),
    resolvePlatformIntegrations(),
  ]);
  if (!tenant) return { skipped: true as const, reason: "Salão não encontrado." };

  const catalog = campaignByTrigger(trigger);
  const isActive = automation ? automation.active : (catalog?.defaultActive ?? false);
  if (!input.force && !isActive) return { skipped: true as const, reason: "Envio automático desligado." };
  if (!input.force && (await alreadySent(input.tenantId, trigger, input.client.id, input.sentOn))) {
    return { skipped: true as const, reason: "Já enviada." };
  }
  if (
    !input.force &&
    (PROACTIVE_CAMPAIGN_TRIGGERS as readonly string[]).includes(trigger) &&
    !(await hasInboundWhatsAppChat(input.tenantId, phone))
  ) {
    return { skipped: true as const, reason: "Lembrete só vai para quem já conversou neste WhatsApp." };
  }

  // Channel separation:
  // - Transactional triggers (agendamento, confirmação, remarcação, cancelamento, lembrete, cobrança, cashback, avaliação) -> ALWAYS Official A ("primary")
  // - Promotional / reactivation triggers (WINBACK, RETURN, BIRTHDAY, NURTURE, PACKAGE_EXPIRING, BOOK_ONLINE) -> Marketing B ("marketing") with anti-ban guardrails
  const now = new Date();
  const mktConfig = parseMarketingWhatsAppConfig(tenant.marketingWhatsappJson);
  const mktHealth = parseMarketingQueueHealth(tenant.mktHealthJson, now);
  const mktLineAllowed = promotional ? (await checkPlatformModule("marketingWhatsappLine", tenant.plan)).ok : false;
  const mktEnabled = mktLineAllowed && mktConfig.enabled;
  const mktConnected = mktLineAllowed && isMarketingWhatsAppConnected(tenant);

  let line: WhatsAppLine = "primary";
  if (promotional) {
    if (mktEnabled && mktConnected) {
      line = "marketing";
    } else if (mktEnabled && !mktConnected && !mktConfig.fallbackToPrimary) {
      if (!input.force) {
        return {
          skipped: true as const,
          reason:
            "WhatsApp de Marketing (Número B) desconectado. Por segurança, campanhas promocionais não vazam para o Número Oficial (A).",
        };
      }
      line = "marketing";
    } else {
      line = "primary";
    }

    if (line === "marketing" && !input.force) {
      if (mktHealth.paused) {
        return {
          skipped: true as const,
          reason: mktHealth.pauseReason || "Fila do WhatsApp de Marketing (Número B) pausada.",
        };
      }
      const sentToday = await countPromotionalSendsToday(input.tenantId, now);
      const { limit: dailyLimit } = computeEffectiveDailyLimit(mktConfig, mktHealth.warmupStartedAt, now);
      if (sentToday >= dailyLimit) {
        return {
          skipped: true as const,
          reason: `Limite diário conservador do Número B atingido (${sentToday}/${dailyLimit}).`,
        };
      }
    }
  }

  const body = spin(
    renderCampaignTemplate(input.templateOverride || automation?.template || catalog?.template || "", {
      nome: input.client.name,
      salao: tenant.name,
      data: input.vars?.data,
      hora: input.vars?.hora,
      profissional: input.vars?.profissional,
      servico: input.vars?.servico,
      status: input.vars?.status,
      valor: input.vars?.valor,
      link: input.vars?.link || bookingLink(server.publicAppUrl, tenant.slug),
      pin: input.vars?.pin,
    }),
  );
  if (!body) return { skipped: true as const, reason: "Mensagem vazia." };

  const conversation = await prisma.conversation.upsert({
    where: { tenantId_phone: { tenantId: input.tenantId, phone } },
    update: { lastMessageAt: new Date(), clientId: input.client.id, ...(promotional ? { whatsappLine: line } : {}) },
    create: {
      tenantId: input.tenantId,
      phone,
      clientId: input.client.id,
      lastMessageAt: new Date(),
      whatsappLine: line,
    },
  });

  const sent = await sendSalonWhatsApp({ tenantId: input.tenantId, phone, text: body, presence: true, line });
  if (!sent.sent && sent.error && !/Conecte/.test(sent.error)) {
    if (promotional && line === "marketing" && !input.force) {
      mktHealth.consecutiveErrors += 1;
      mktHealth.lastErrorAt = now.toISOString();
      mktHealth.lastErrorMessage = sent.error;
      if (mktHealth.consecutiveErrors >= mktConfig.maxConsecutiveErrors) {
        mktHealth.paused = true;
        mktHealth.pausedAt = now.toISOString();
        mktHealth.pauseReason = `Fila de marketing pausada após ${mktHealth.consecutiveErrors} falhas seguidas (${sent.error}).`;
      }
      await prisma.tenant
        .update({
          where: { id: input.tenantId },
          data: { mktHealthJson: serializeMarketingQueueHealth(mktHealth, now) },
        })
        .catch(() => null);
    }
    return { skipped: true as const, reason: sent.error };
  }
  const mocked = !sent.sent;

  if (promotional && line === "marketing" && !mocked && !input.force) {
    mktHealth.consecutiveErrors = 0;
    mktHealth.lastSentAt = now.toISOString();
    if (!mktHealth.warmupStartedAt) mktHealth.warmupStartedAt = now.toISOString();
    await prisma.tenant
      .update({
        where: { id: input.tenantId },
        data: { mktHealthJson: serializeMarketingQueueHealth(mktHealth, now) },
      })
      .catch(() => null);
  }

  await prisma.message.create({
    data: { conversationId: conversation.id, direction: "OUT", body, source: "BOT" },
  });
  await prisma.campaignSend.upsert({
    where: {
      tenantId_trigger_clientId_sentOn: {
        tenantId: input.tenantId,
        trigger,
        clientId: input.client.id,
        sentOn: input.sentOn,
      },
    },
    update: {},
    create: { tenantId: input.tenantId, trigger, clientId: input.client.id, sentOn: input.sentOn },
  });
  return { ok: true as const, mocked, line };
}

export function safeDispatch(input: Parameters<typeof dispatchCampaign>[0]) {
  void dispatchCampaign(input).catch((error) => {
    console.error("[whatsapp-campaign] dispatch failed:", error);
  });
}

export function appointmentCampaignVars(appointment: {
  id: string;
  startAt: Date;
  professional?: { name: string } | null;
  items?: { service?: { name: string } | null }[];
}): CampaignVars {
  return {
    data: calendarDate(appointment.startAt),
    hora: formatTime(appointment.startAt),
    profissional: appointment.professional?.name ?? "",
    servico: appointment.items?.map((item) => item.service?.name).filter(Boolean).join(", ") ?? "",
    pin: appointmentPin(appointment.id),
  };
}

export function moneyVar(cents: number) {
  return formatBRL(cents);
}
