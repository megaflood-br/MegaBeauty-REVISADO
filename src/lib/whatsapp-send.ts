import { prisma } from "@/lib/db";
import {
  isEvolutionConfigured,
  markMessagesAsRead,
  sendPresence,
  sendTextMessage,
  type EvolutionConfig,
} from "@/lib/evolution";
import { resolvePlatformIntegrations } from "@/lib/integrations";
import { checkPlatformModule } from "@/lib/platform-modules-server";
import { evolutionSendFailure, toEvolutionNumber, whatsappPhoneCandidates } from "@/lib/whatsapp-campaigns";
import { HUMAN_TYPING_DELAY_MS, typingDelayMs } from "@/lib/whatsapp-copy";
import { normalizeWhatsAppLine, type WhatsAppLine } from "@/lib/whatsapp-marketing-line";
import {
  isMetaConfigured,
  metaSendFailure,
  normalizeWhatsAppProvider,
  sendMetaText,
  type WhatsAppProvider,
} from "@/lib/whatsapp-meta";

export type SalonWhatsAppTenant = {
  whatsappProvider?: string | null;
  evolutionInstance?: string | null;
  evolutionStatus?: string | null;
  metaPhoneNumberId?: string | null;
  metaAccessToken?: string | null;
  metaStatus?: string | null;
  mktEvolutionInstance?: string | null;
  mktEvolutionStatus?: string | null;
};

export function salonWhatsAppChannel(tenant: SalonWhatsAppTenant | null | undefined): WhatsAppProvider {
  return normalizeWhatsAppProvider(tenant?.whatsappProvider);
}

export async function hasInboundWhatsAppChat(tenantId: string, phone: string) {
  const candidates = whatsappPhoneCandidates(phone);
  if (!candidates.length) return false;
  const found = await prisma.conversation.findFirst({
    where: {
      tenantId,
      phone: { in: candidates },
      messages: { some: { direction: "IN" } },
    },
    select: { id: true },
  });
  return Boolean(found);
}

export function isSalonWhatsAppConnected(tenant: SalonWhatsAppTenant | null | undefined) {
  if (salonWhatsAppChannel(tenant) === "official") {
    return tenant?.metaStatus === "open" && isMetaConfigured(tenant);
  }
  return tenant?.evolutionStatus === "open" && Boolean(tenant?.evolutionInstance);
}

export function isMarketingWhatsAppConnected(tenant: SalonWhatsAppTenant | null | undefined) {
  return tenant?.mktEvolutionStatus === "open" && Boolean(tenant?.mktEvolutionInstance);
}

export async function loadSalonEvolutionConfig(
  tenantId: string,
  line: WhatsAppLine = "primary",
): Promise<EvolutionConfig | null> {
  const [tenant, server] = await Promise.all([
    prisma.tenant.findUnique({
      where: { id: tenantId },
      select: {
        whatsappProvider: true,
        evolutionInstance: true,
        evolutionStatus: true,
        mktEvolutionInstance: true,
        mktEvolutionStatus: true,
      },
    }),
    resolvePlatformIntegrations(),
  ]);
  if (!tenant) return null;

  if (line === "marketing") {
    const config = {
      url: server.evolutionUrl,
      apiKey: server.evolutionApiKey,
      instance: tenant.mktEvolutionInstance ?? "",
    };
    if (!isEvolutionConfigured(config) || tenant.mktEvolutionStatus !== "open") return null;
    return config;
  }

  if (salonWhatsAppChannel(tenant) !== "evolution") return null;
  const config = {
    url: server.evolutionUrl,
    apiKey: server.evolutionApiKey,
    instance: tenant.evolutionInstance ?? "",
  };
  if (!isEvolutionConfigured(config) || tenant.evolutionStatus !== "open") return null;
  return config;
}

export async function sendSalonComposing(tenantId: string, phone: string, line: WhatsAppLine = "primary") {
  const config = await loadSalonEvolutionConfig(tenantId, line);
  if (!config) return { sent: false as const };
  try {
    await sendPresence(config, toEvolutionNumber(phone), HUMAN_TYPING_DELAY_MS, { wait: false });
    return { sent: true as const };
  } catch {
    return { sent: false as const };
  }
}

export async function markSalonConversationRead(input: {
  tenantId: string;
  phone: string;
  waIds: string[];
  line?: WhatsAppLine;
}) {
  const config = await loadSalonEvolutionConfig(input.tenantId, normalizeWhatsAppLine(input.line));
  if (!config || !input.waIds.length) return { sent: false as const };
  try {
    await markMessagesAsRead(
      config,
      input.waIds.map((id) => ({ phone: input.phone, id })),
    );
    return { sent: true as const };
  } catch {
    return { sent: false as const };
  }
}

export async function sendSalonWhatsApp(input: {
  tenantId: string;
  phone: string;
  text: string;
  presence?: boolean;
  delayMs?: number;
  line?: WhatsAppLine;
}) {
  const line = normalizeWhatsAppLine(input.line);
  const [tenant, server] = await Promise.all([
    prisma.tenant.findUnique({
      where: { id: input.tenantId },
      select: {
        plan: true,
        whatsappProvider: true,
        evolutionInstance: true,
        evolutionStatus: true,
        metaPhoneNumberId: true,
        metaAccessToken: true,
        metaStatus: true,
        mktEvolutionInstance: true,
        mktEvolutionStatus: true,
      },
    }),
    resolvePlatformIntegrations(),
  ]);
  if (!tenant) return { sent: false as const, channel: "none" as const, line, error: "Salão não encontrado." };

  if (line === "marketing") {
    const mod = await checkPlatformModule("marketingWhatsappLine", tenant.plan);
    if (!mod.ok) {
      return {
        sent: false as const,
        channel: "evolution" as const,
        line,
        error: mod.error,
      };
    }
    const config = {
      url: server.evolutionUrl,
      apiKey: server.evolutionApiKey,
      instance: tenant.mktEvolutionInstance ?? "",
    };
    if (!isEvolutionConfigured(config) || tenant.mktEvolutionStatus !== "open") {
      return {
        sent: false as const,
        channel: "evolution" as const,
        line,
        error: "Conecte o WhatsApp de Marketing (Número B) em Configurações → WhatsApp.",
      };
    }
    try {
      const delayMs = input.delayMs ?? (input.presence ? typingDelayMs(input.text) : 0);
      await sendTextMessage(config, toEvolutionNumber(input.phone), input.text, {
        presence: input.presence === true || delayMs > 0,
        delayMs,
      });
      return { sent: true as const, channel: "evolution" as const, line };
    } catch (error) {
      return { sent: false as const, channel: "evolution" as const, line, error: evolutionSendFailure(error) };
    }
  }

  const channel = salonWhatsAppChannel(tenant);
  if (channel === "official") {
    if (!isMetaConfigured(tenant) || tenant.metaStatus !== "open") {
      return { sent: false as const, channel, line, error: "Conecte a API oficial em Configurações → WhatsApp." };
    }
    try {
      await sendMetaText(
        {
          phoneNumberId: tenant.metaPhoneNumberId!,
          accessToken: tenant.metaAccessToken!,
          graphVersion: server.metaGraphVersion,
        },
        input.phone,
        input.text,
      );
      return { sent: true as const, channel, line };
    } catch (error) {
      return { sent: false as const, channel, line, error: metaSendFailure(error) };
    }
  }

  const config = {
    url: server.evolutionUrl,
    apiKey: server.evolutionApiKey,
    instance: tenant.evolutionInstance ?? "",
  };
  if (!isEvolutionConfigured(config) || tenant.evolutionStatus !== "open") {
    return { sent: false as const, channel, line, error: "Conecte o WhatsApp em Configurações para enviar." };
  }
  try {
    const delayMs = input.delayMs ?? (input.presence ? typingDelayMs(input.text) : 0);
    await sendTextMessage(config, toEvolutionNumber(input.phone), input.text, {
      presence: input.presence === true || delayMs > 0,
      delayMs,
    });
    return { sent: true as const, channel, line };
  } catch (error) {
    return { sent: false as const, channel, line, error: evolutionSendFailure(error) };
  }
}
