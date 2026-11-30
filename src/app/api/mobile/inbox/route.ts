import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import {
  authenticateMobileRequest,
  loadMobileClientInsights,
} from "@/lib/mobile-api-server";
import { canAccess, shouldHidePhones } from "@/lib/permissions";
import { redactPhone } from "@/lib/utils";
import { botPausedUntilFromNow, HUMAN_TYPING_DELAY_MS, isConversationBotPaused } from "@/lib/whatsapp-copy";
import { sendSalonWhatsApp } from "@/lib/whatsapp-send";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const auth = await authenticateMobileRequest(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  if (!canAccess(auth.access, "atendimento")) {
    return NextResponse.json({ error: "Sem permissão para acessar atendimento." }, { status: 403 });
  }

  const url = new URL(request.url);
  const conversationId = url.searchParams.get("id")?.trim() || "";
  if (!conversationId) {
    return NextResponse.json({ error: "Informe o ID da conversa." }, { status: 400 });
  }

  const hidePhones = shouldHidePhones(auth.access);
  const conversation = await prisma.conversation.findFirst({
    where: { id: conversationId, tenantId: auth.tenant.id },
    include: {
      client: true,
      messages: { orderBy: { createdAt: "asc" }, take: 120 },
    },
  });

  if (!conversation) {
    return NextResponse.json({ error: "Conversa não encontrada." }, { status: 404 });
  }

  if (conversation.unread > 0) {
    await prisma.conversation.update({
      where: { id: conversation.id },
      data: { unread: 0 },
    });
  }

  const insights = conversation.client
    ? await loadMobileClientInsights(auth.tenant.id, conversation.client.id)
    : null;

  return NextResponse.json({
    ok: true,
    conversation: {
      id: conversation.id,
      phone: redactPhone(conversation.phone, hidePhones),
      botPaused: isConversationBotPaused(conversation),
      client: conversation.client
        ? {
            id: conversation.client.id,
            name: conversation.client.name,
            phone: redactPhone(conversation.client.phone, hidePhones),
            email: conversation.client.email,
            district: conversation.client.district,
            city: conversation.client.city,
            notes: conversation.client.notes,
            creditCents: conversation.client.creditCents,
            cashbackCents: conversation.client.cashbackCents,
          }
        : null,
      insights,
      messages: conversation.messages.map((m) => ({
        id: m.id,
        direction: m.direction,
        body: m.body,
        source: m.source,
        createdAt: m.createdAt.toISOString(),
      })),
    },
  });
}

export async function POST(request: Request) {
  const auth = await authenticateMobileRequest(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  if (!canAccess(auth.access, "atendimento")) {
    return NextResponse.json({ error: "Sem permissão para enviar mensagens." }, { status: 403 });
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Corpo da requisição inválido." }, { status: 400 });
  }

  const body = (rawBody ?? {}) as Record<string, unknown>;
  const conversationId = String(body.conversationId ?? "").trim();
  const text = String(body.body ?? "").trim();

  if (!conversationId || !text) {
    return NextResponse.json({ error: "Conversa e mensagem são obrigatórios." }, { status: 400 });
  }

  const conversation = await prisma.conversation.findFirst({
    where: { id: conversationId, tenantId: auth.tenant.id },
  });
  if (!conversation) {
    return NextResponse.json({ error: "Conversa não encontrada." }, { status: 404 });
  }

  const phone = conversation.phone.replace(/\D/g, "") || conversation.phone;
  const sent = await sendSalonWhatsApp({
    tenantId: auth.tenant.id,
    phone,
    text,
    presence: true,
    delayMs: HUMAN_TYPING_DELAY_MS,
  });
  if (!sent.sent && sent.error && !/Conecte/.test(sent.error)) {
    return NextResponse.json({ error: sent.error }, { status: 422 });
  }

  const created = await prisma.message.create({
    data: {
      conversationId: conversation.id,
      direction: "OUT",
      body: text,
      source: "HUMAN",
    },
  });

  await prisma.conversation.update({
    where: { id: conversation.id },
    data: { lastMessageAt: new Date(), unread: 0, botPausedUntil: botPausedUntilFromNow() },
  });

  revalidatePath("/atendimento");
  revalidatePath("/app");

  return NextResponse.json({
    ok: true,
    message: {
      id: created.id,
      direction: created.direction,
      body: created.body,
      source: created.source,
      createdAt: created.createdAt.toISOString(),
    },
  });
}
