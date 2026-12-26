import crypto from "node:crypto";
import { ensureReviewsTables, prisma } from "@/lib/db";
import { resolvePlatformIntegrations } from "@/lib/integrations";
import {
  extractComandaReviewProfessionals,
  parseInviteProfessionals,
  parseReviewSettings,
  renderReviewWhatsAppMessage,
} from "@/lib/reviews";
import { publicAppOrigin } from "@/lib/public-url";
import { normalizeWhatsAppPhone } from "@/lib/whatsapp-campaigns";
import { sendSalonWhatsApp } from "@/lib/whatsapp-send";

export function buildReviewPublicUrl(publicAppUrl: string | null | undefined, token: string): string {
  const origin = publicAppOrigin(publicAppUrl);
  return `${origin}/avaliar/${token}`;
}

export async function createOrDispatchComandaReviewInvite(input: {
  tenantId: string;
  comandaId: string;
  forceSend?: boolean;
}) {
  await ensureReviewsTables();

  const [comanda, tenant, server] = await Promise.all([
    prisma.comanda.findFirst({
      where: { id: input.comandaId, tenantId: input.tenantId },
      include: {
        client: { select: { id: true, name: true, phone: true, notifications: true } },
        professional: {
          select: { id: true, name: true, nickname: true, specialty: true, imageUrl: true },
        },
        items: {
          include: {
            professional: {
              select: { id: true, name: true, nickname: true, specialty: true, imageUrl: true },
            },
          },
        },
        reviewInvite: true,
      },
    }),
    prisma.tenant.findUnique({
      where: { id: input.tenantId },
      select: { id: true, name: true, tradeName: true, reviewSettingsJson: true },
    }),
    resolvePlatformIntegrations(),
  ]);

  if (!comanda || !tenant || !comanda.client) {
    return { skipped: true as const, reason: "Comanda ou cliente não encontrado." };
  }

  const settings = parseReviewSettings(tenant.reviewSettingsJson);
  const professionals = extractComandaReviewProfessionals({
    professional: comanda.professional,
    items: comanda.items,
  });

  if (professionals.length === 0) {
    return { skipped: true as const, reason: "Comanda sem profissional vinculado para avaliação." };
  }

  let invite = comanda.reviewInvite;
  if (!invite) {
    const token = crypto.randomBytes(24).toString("base64url");
    invite = await prisma.reviewInvite.create({
      data: {
        tenantId: input.tenantId,
        comandaId: comanda.id,
        clientId: comanda.client.id,
        token,
        status: "PENDING",
        channel: "WHATSAPP",
        professionalsJson: JSON.stringify(professionals),
      },
    });
  } else if (invite.status === "SUBMITTED") {
    return {
      ok: true as const,
      alreadySubmitted: true,
      inviteId: invite.id,
      token: invite.token,
      link: buildReviewPublicUrl(server.publicAppUrl, invite.token),
      sent: false,
    };
  }

  const link = buildReviewPublicUrl(server.publicAppUrl, invite.token);

  if (!input.forceSend && !settings.autoSendOnClose) {
    return {
      ok: true as const,
      inviteId: invite.id,
      token: invite.token,
      link,
      sent: false,
      reason: "Envio automático desligado em Personalização.",
    };
  }

  if (!input.forceSend && invite.sentAt) {
    return {
      ok: true as const,
      inviteId: invite.id,
      token: invite.token,
      link,
      sent: false,
      reason: "Convite já enviado anteriormente.",
    };
  }

  const phone = normalizeWhatsAppPhone(comanda.client.phone ?? "");
  if (phone.length < 10) {
    await prisma.reviewInvite.update({
      where: { id: invite.id },
      data: { lastError: "Cliente sem celular com DDD cadastrado." },
    });
    return {
      ok: true as const,
      inviteId: invite.id,
      token: invite.token,
      link,
      sent: false,
      reason: "Cliente sem celular com DDD cadastrado.",
    };
  }

  const storedProfessionals = parseInviteProfessionals(invite.professionalsJson);
  const profList = storedProfessionals.length > 0 ? storedProfessionals : professionals;
  const profNames = profList.map((p) => p.nickname || p.name.split(/\s+/)[0]).join(" e ");
  const serviceNames = [...new Set(profList.flatMap((p) => p.services))].slice(0, 3).join(", ");
  const salonName = tenant.tradeName || tenant.name;

  const messageText = renderReviewWhatsAppMessage(settings.whatsappTemplate, {
    nome: comanda.client.name,
    salao: salonName,
    profissional: profNames,
    servico: serviceNames,
    link,
  });

  const conversation = await prisma.conversation.upsert({
    where: { tenantId_phone: { tenantId: input.tenantId, phone } },
    update: { lastMessageAt: new Date(), clientId: comanda.client.id },
    create: {
      tenantId: input.tenantId,
      phone,
      clientId: comanda.client.id,
      lastMessageAt: new Date(),
      whatsappLine: "primary",
    },
  });

  const sentResult = await sendSalonWhatsApp({
    tenantId: input.tenantId,
    phone,
    text: messageText,
    presence: true,
    line: "primary",
  });

  await prisma.message.create({
    data: {
      conversationId: conversation.id,
      direction: "OUT",
      body: messageText,
      source: "BOT",
    },
  });

  await prisma.reviewInvite.update({
    where: { id: invite.id },
    data: {
      status: invite.status === "SUBMITTED" ? "SUBMITTED" : "SENT",
      sentAt: new Date(),
      lastError: sentResult.sent ? null : sentResult.error ?? "WhatsApp desconectado (registrado no atendimento).",
    },
  });

  return {
    ok: true as const,
    inviteId: invite.id,
    token: invite.token,
    link,
    sent: sentResult.sent,
    warning: sentResult.sent ? undefined : sentResult.error,
  };
}

export function safeDispatchComandaReview(tenantId: string, comandaId: string) {
  void createOrDispatchComandaReviewInvite({ tenantId, comandaId }).catch((err) => {
    console.error("[reviews] Failed to dispatch comanda review invite:", err);
  });
}
