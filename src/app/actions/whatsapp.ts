"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireTenant } from "@/lib/tenant";
import { canAccess } from "@/lib/permissions";
import { checkPlatformModule } from "@/lib/platform-modules-server";
import { logoutEvolutionInstance } from "@/lib/evolution";
import { draftWhatsAppMessage } from "@/lib/openai";
import { resolvePlatformIntegrations } from "@/lib/integrations";
import {
  diagnoseEvolutionWhatsApp,
  provisionMarketingWhatsAppInstance,
  provisionWhatsAppInstance,
  syncEvolutionWebhookAndState,
  syncMarketingEvolutionWebhookAndState,
} from "@/lib/whatsapp-live";
import { conversationPhoneCandidates } from "@/lib/whatsapp-inbound";
import { markSalonConversationRead, sendSalonComposing, sendSalonWhatsApp } from "@/lib/whatsapp-send";
import {
  normalizeWhatsAppLine,
  serializeMarketingWhatsAppConfig,
  type MarketingAiScopeMode,
} from "@/lib/whatsapp-marketing-line";
import { isWhatsAppProvider, newMetaVerifyToken, readMetaPhone } from "@/lib/whatsapp-meta";
import { HUMAN_TYPING_DELAY_MS, botPausedUntilFromNow } from "@/lib/whatsapp-copy";

function revalidateWhatsApp() {
  revalidatePath("/whatsapp");
  revalidatePath("/atendimento");
  revalidatePath("/marketing");
  revalidatePath("/configuracoes");
  revalidatePath("/recepcionista");
}

function keep(current: string | null | undefined, next: string) {
  const value = next.trim();
  if (!value || value.includes("••••")) return current ?? null;
  return value;
}

export async function sendWhatsApp(formData: FormData) {
  const { session } = await requireTenant();
  const body = String(formData.get("body") ?? "").trim();
  const conversationId = String(formData.get("conversationId") ?? "");
  let phone = String(formData.get("phone") ?? "").replace(/\D/g, "");
  if (!body) return { error: "Mensagem é obrigatória." };

  let existingConversation = conversationId
    ? await prisma.conversation.findFirst({
        where: { id: conversationId, tenantId: session.tenantId },
      })
    : null;
  if (!existingConversation && phone) {
    const candidates = conversationPhoneCandidates(phone);
    if (candidates.length) {
      existingConversation = await prisma.conversation.findFirst({
        where: { tenantId: session.tenantId, phone: { in: candidates } },
        orderBy: { lastMessageAt: "desc" },
      });
    }
  }
  if (existingConversation) phone = existingConversation.phone.replace(/\D/g, "") || existingConversation.phone;
  if (!phone) return { error: "Telefone e mensagem são obrigatórios." };

  const conversation =
    existingConversation ??
    (await prisma.conversation.upsert({
      where: { tenantId_phone: { tenantId: session.tenantId, phone } },
      update: { lastMessageAt: new Date() },
      create: { tenantId: session.tenantId, phone, lastMessageAt: new Date() },
    }));

  const line = normalizeWhatsAppLine(conversation.whatsappLine);
  const sent = await sendSalonWhatsApp({
    tenantId: session.tenantId,
    phone,
    text: body,
    presence: true,
    delayMs: HUMAN_TYPING_DELAY_MS,
    line,
  });
  if (!sent.sent && sent.error && !/Conecte/.test(sent.error)) {
    return { error: sent.error };
  }

  await prisma.message.create({
    data: {
      conversationId: conversation.id,
      direction: "OUT",
      body,
      source: "HUMAN",
    },
  });
  await prisma.conversation.update({
    where: { id: conversation.id },
    data: { lastMessageAt: new Date(), unread: 0, botPausedUntil: botPausedUntilFromNow() },
  });

  revalidateWhatsApp();
  return { ok: true, mocked: !sent.sent };
}

export async function markConversationOpened(conversationId: string) {
  const { session } = await requireTenant();
  const conversation = await prisma.conversation.findFirst({
    where: { id: conversationId, tenantId: session.tenantId },
    include: {
      messages: {
        where: { direction: "IN", waId: { not: null } },
        orderBy: { createdAt: "desc" },
        take: 20,
        select: { waId: true },
      },
    },
  });
  if (!conversation) return { error: "Conversa não encontrada." };
  if (conversation.unread > 0) {
    await prisma.conversation.update({
      where: { id: conversation.id },
      data: { unread: 0 },
    });
    revalidatePath("/atendimento");
  }
  const waIds = conversation.messages.map((row) => row.waId).filter((id): id is string => Boolean(id));
  if (waIds.length) {
    void markSalonConversationRead({
      tenantId: session.tenantId,
      phone: conversation.phone,
      waIds,
      line: normalizeWhatsAppLine(conversation.whatsappLine),
    });
  }
  return { ok: true as const };
}

export async function sendInboxComposing(conversationId: string) {
  const { session } = await requireTenant();
  const conversation = await prisma.conversation.findFirst({
    where: { id: conversationId, tenantId: session.tenantId },
    select: { phone: true, whatsappLine: true },
  });
  if (!conversation) return { error: "Conversa não encontrada." };
  await sendSalonComposing(session.tenantId, conversation.phone, normalizeWhatsAppLine(conversation.whatsappLine));
  return { ok: true as const };
}

export async function generateWhatsAppDraft(goal: string, clientName: string) {
  const { tenant } = await requireTenant();
  const integrations = await resolvePlatformIntegrations();
  const text = await draftWhatsAppMessage({
    apiKey: integrations.openaiApiKey,
    goal,
    clientName,
    salonName: tenant.name,
  });
  return { text };
}

export async function connectWhatsAppInstance() {
  const { session, access } = await requireTenant();
  if (!canAccess(access, "settings", "edit")) return { error: "Sem permissão para alterar conexões." };
  try {
    const result = await provisionWhatsAppInstance(session.tenantId);
    await prisma.tenant.update({
      where: { id: session.tenantId },
      data: { whatsappProvider: "evolution" },
    });
    revalidateWhatsApp();
    return {
      ok: true as const,
      qr: result.qr,
      state: result.state,
      number: "number" in result ? result.number ?? null : null,
      webhookUrl: result.webhookUrl,
      warning: result.webhookWarning,
    };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Não foi possível gerar o QR Code." };
  }
}

export async function syncWhatsAppInstance() {
  const { session, access } = await requireTenant();
  if (!canAccess(access, "settings", "edit")) return { error: "Sem permissão para alterar conexões." };
  try {
    const result = await syncEvolutionWebhookAndState(session.tenantId);
    revalidateWhatsApp();
    return { ok: true as const, ...result };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Não foi possível sincronizar o webhook na Evolution." };
  }
}

export async function diagnoseWhatsAppInstance() {
  const { session, access } = await requireTenant();
  if (!canAccess(access, "settings", "edit")) return { error: "Sem permissão para diagnosticar conexões." };
  try {
    const diagnostic = await diagnoseEvolutionWhatsApp(session.tenantId);
    return { ok: true as const, diagnostic };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Não foi possível diagnosticar o webhook na Evolution." };
  }
}

export async function disconnectWhatsAppInstance() {
  const { session, tenant, access } = await requireTenant();
  if (!canAccess(access, "settings", "edit")) return { error: "Sem permissão para alterar conexões." };
  const server = await resolvePlatformIntegrations();
  if (server.hasEvolution && tenant.evolutionInstance) {
    try {
      await logoutEvolutionInstance({
        url: server.evolutionUrl,
        apiKey: server.evolutionApiKey,
        instance: tenant.evolutionInstance,
      });
    } catch {
      // still clear local status
    }
  }
  await prisma.tenant.update({
    where: { id: session.tenantId },
    data: { evolutionStatus: "close", evolutionNumber: null, evolutionQr: null },
  });
  revalidateWhatsApp();
  return { ok: true as const };
}

export async function setWhatsAppProvider(formData: FormData) {
  const { session, access } = await requireTenant();
  if (!canAccess(access, "settings", "edit")) return { error: "Sem permissão para alterar conexões." };
  const provider = String(formData.get("provider") ?? "");
  if (!isWhatsAppProvider(provider)) return { error: "Método de conexão inválido." };
  await prisma.tenant.update({
    where: { id: session.tenantId },
    data: { whatsappProvider: provider },
  });
  revalidateWhatsApp();
  return { ok: true as const };
}

export async function saveOfficialWhatsApp(formData: FormData) {
  const { session, tenant, access } = await requireTenant();
  if (!canAccess(access, "settings", "edit")) return { error: "Sem permissão para alterar conexões." };
  const phoneNumberId = String(formData.get("metaPhoneNumberId") ?? "").trim();
  const wabaId = String(formData.get("metaWabaId") ?? "").trim();
  const accessToken = keep(tenant.metaAccessToken, String(formData.get("metaAccessToken") ?? ""));
  if (!phoneNumberId) return { error: "Informe o Phone Number ID da Meta." };
  if (!accessToken) return { error: "Informe o token permanente da Cloud API." };

  const server = await resolvePlatformIntegrations();
  try {
    const live = await readMetaPhone({
      phoneNumberId,
      accessToken,
      graphVersion: server.metaGraphVersion,
    });
    await prisma.tenant.update({
      where: { id: session.tenantId },
      data: {
        whatsappProvider: "official",
        metaPhoneNumberId: phoneNumberId,
        metaAccessToken: accessToken,
        metaWabaId: wabaId || tenant.metaWabaId,
        metaVerifyToken: tenant.metaVerifyToken || newMetaVerifyToken(),
        metaNumber: live.number,
        metaStatus: "open",
      },
    });
    revalidateWhatsApp();
    return { ok: true as const, number: live.number };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Não foi possível validar a API oficial." };
  }
}

export async function disconnectOfficialWhatsApp() {
  const { session, access } = await requireTenant();
  if (!canAccess(access, "settings", "edit")) return { error: "Sem permissão para alterar conexões." };
  await prisma.tenant.update({
    where: { id: session.tenantId },
    data: { metaStatus: "close" },
  });
  revalidateWhatsApp();
  return { ok: true as const };
}

export async function connectMarketingWhatsAppInstance() {
  const { session, tenant, access } = await requireTenant();
  if (!canAccess(access, "settings", "edit")) return { error: "Sem permissão para alterar conexões." };
  const mod = await checkPlatformModule("marketingWhatsappLine", tenant.plan);
  if (!mod.ok) return { error: mod.error };
  try {
    const result = await provisionMarketingWhatsAppInstance(session.tenantId);
    revalidateWhatsApp();
    return {
      ok: true as const,
      qr: result.qr,
      state: result.state,
      number: "number" in result ? result.number ?? null : null,
      webhookUrl: result.webhookUrl,
      warning: result.webhookWarning,
    };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Não foi possível gerar o QR Code do WhatsApp de Marketing." };
  }
}

export async function syncMarketingWhatsAppInstance() {
  const { session, tenant, access } = await requireTenant();
  if (!canAccess(access, "settings", "edit")) return { error: "Sem permissão para alterar conexões." };
  const mod = await checkPlatformModule("marketingWhatsappLine", tenant.plan);
  if (!mod.ok) return { error: mod.error };
  try {
    const result = await syncMarketingEvolutionWebhookAndState(session.tenantId);
    revalidateWhatsApp();
    return { ok: true as const, ...result };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Não foi possível sincronizar o webhook de marketing." };
  }
}

export async function disconnectMarketingWhatsAppInstance() {
  const { session, tenant, access } = await requireTenant();
  if (!canAccess(access, "settings", "edit")) return { error: "Sem permissão para alterar conexões." };
  const server = await resolvePlatformIntegrations();
  if (server.hasEvolution && tenant.mktEvolutionInstance) {
    try {
      await logoutEvolutionInstance({
        url: server.evolutionUrl,
        apiKey: server.evolutionApiKey,
        instance: tenant.mktEvolutionInstance,
      });
    } catch {
      // still clear local status
    }
  }
  await prisma.tenant.update({
    where: { id: session.tenantId },
    data: { mktEvolutionStatus: "close", mktEvolutionNumber: null, mktEvolutionQr: null },
  });
  revalidateWhatsApp();
  return { ok: true as const };
}

export async function saveMarketingWhatsAppSettings(formData: FormData) {
  const { session, tenant, access } = await requireTenant();
  if (!canAccess(access, "settings", "edit") && !canAccess(access, "receptionist", "edit")) {
    return { error: "Sem permissão para configurar o WhatsApp de Marketing." };
  }
  const mod = await checkPlatformModule("marketingWhatsappLine", tenant.plan);
  if (!mod.ok) return { error: mod.error };
  let campaignServiceIds: string[] = [];
  const rawServiceIds = String(formData.get("campaignServiceIds") ?? "").trim();
  if (rawServiceIds) {
    try {
      const parsed = JSON.parse(rawServiceIds);
      if (Array.isArray(parsed)) {
        campaignServiceIds = parsed.map((id) => String(id ?? "").trim()).filter(Boolean);
      }
    } catch {
      campaignServiceIds = rawServiceIds
        .split(",")
        .map((id) => id.trim())
        .filter(Boolean);
    }
  }

  // Ensure selected service IDs belong to this tenant
  if (campaignServiceIds.length) {
    const valid = await prisma.service.findMany({
      where: { tenantId: session.tenantId, id: { in: campaignServiceIds } },
      select: { id: true },
    });
    campaignServiceIds = valid.map((row) => row.id);
  }

  const aiScopeMode: MarketingAiScopeMode =
    String(formData.get("aiScopeMode") ?? "") === "all_services" ? "all_services" : "campaign_only";

  const marketingWhatsappJson = serializeMarketingWhatsAppConfig({
    enabled: String(formData.get("enabled") ?? "1") === "1",
    fallbackToPrimary: String(formData.get("fallbackToPrimary") ?? "0") === "1",
    aiEnabled: String(formData.get("aiEnabled") ?? "1") === "1",
    aiScopeMode,
    campaignServiceIds,
    campaignKeywords: String(formData.get("campaignKeywords") ?? "").trim(),
    campaignInstructions: String(formData.get("campaignInstructions") ?? "").trim(),
    officialPhoneOverride: String(formData.get("officialPhoneOverride") ?? "").trim(),
    handoffMessageTemplate: String(formData.get("handoffMessageTemplate") ?? "").trim(),
    dailyLimit: Number(formData.get("dailyLimit") ?? 30),
    warmupEnabled: String(formData.get("warmupEnabled") ?? "1") === "1",
    minDelaySec: Number(formData.get("minDelaySec") ?? 25),
    maxDelaySec: Number(formData.get("maxDelaySec") ?? 75),
    maxConsecutiveErrors: Number(formData.get("maxConsecutiveErrors") ?? 3),
    maxDisconnects24h: Number(formData.get("maxDisconnects24h") ?? 3),
    autoOptOutEnabled: String(formData.get("autoOptOutEnabled") ?? "1") === "1",
    optOutConfirmationText: String(formData.get("optOutConfirmationText") ?? "").trim(),
  });

  await prisma.tenant.update({
    where: { id: session.tenantId },
    data: { marketingWhatsappJson },
  });

  revalidateWhatsApp();
  return { ok: true as const };
}
