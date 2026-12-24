import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireTenant } from "@/lib/tenant";
import { readWhatsAppLive } from "@/lib/whatsapp-live";
import { InboxBoard, type InboxConversationItem } from "@/components/whatsapp/inbox-board";
import { InboxClientPanel, type InboxClientProfile } from "@/components/whatsapp/inbox-client-panel";
import { comandaTotal } from "@/lib/comandas";
import { settingsPath } from "@/lib/settings";
import { whatsappPhoneCandidates } from "@/lib/whatsapp-campaigns";
import { canAccess, shouldHidePhones } from "@/lib/permissions";
import { redactPhone } from "@/lib/utils";
import { loadReceptionistConfig } from "@/lib/receptionist-runtime";
import { isConversationBotPaused } from "@/lib/whatsapp-copy";
import {
  buildQuickReplies,
  computeClientChatInsights,
  resolveVipBadge,
} from "@/lib/inbox-insights";

export default async function AtendimentoPage({
  searchParams,
}: {
  searchParams: Promise<{ c?: string }>;
}) {
  const { session, tenant, access } = await requireTenant();
  const hidePhones = shouldHidePhones(access);
  const params = await searchParams;
  const selectedId = typeof params.c === "string" ? params.c : null;

  const [live, conversations, receptionist] = await Promise.all([
    readWhatsAppLive(session.tenantId),
    prisma.conversation.findMany({
      where: { tenantId: session.tenantId },
      include: {
        client: {
          select: {
            id: true,
            name: true,
            imageUrl: true,
            district: true,
            city: true,
            tags: true,
          },
        },
        messages: { orderBy: { createdAt: "asc" } },
      },
      orderBy: { lastMessageAt: "desc" },
    }),
    loadReceptionistConfig(session.tenantId),
  ]);

  const selected = conversations.find((row) => row.id === selectedId) ?? conversations[0] ?? null;
  if (selected && selected.unread > 0) {
    await prisma.conversation.update({ where: { id: selected.id }, data: { unread: 0 } });
    selected.unread = 0;
  }

  const clientIds = Array.from(
    new Set(conversations.map((row) => row.client?.id).filter((id): id is string => Boolean(id))),
  );

  const [profile, closedComandasForList] = await Promise.all([
    selected ? loadInboxProfile(session.tenantId, selected) : Promise.resolve(null),
    clientIds.length
      ? prisma.comanda.findMany({
          where: { tenantId: session.tenantId, clientId: { in: clientIds }, status: "CLOSED" },
          include: { items: true },
        })
      : Promise.resolve([]),
  ]);

  const clientStatsMap = new Map<string, { closedCount: number; totalSpentCents: number }>();
  for (const comanda of closedComandasForList) {
    const current = clientStatsMap.get(comanda.clientId) ?? { closedCount: 0, totalSpentCents: 0 };
    current.closedCount += 1;
    current.totalSpentCents += Math.max(0, comandaTotal(comanda));
    clientStatsMap.set(comanda.clientId, current);
  }

  const conversationItems: InboxConversationItem[] = conversations.map((conversation) => {
    const linkedClient =
      conversation.client ??
      (profile?.client && conversation.id === selected?.id
        ? {
            id: profile.client.id,
            name: profile.client.name,
            imageUrl: profile.client.imageUrl,
            district: profile.client.district,
            city: profile.client.city,
            tags: profile.client.tags,
          }
        : null);

    const stats = linkedClient ? clientStatsMap.get(linkedClient.id) : undefined;
    const vip =
      conversation.id === selected?.id && profile?.insights
        ? { isTopClient: profile.insights.isTopClient, vipLabel: profile.insights.vipLabel }
        : linkedClient
          ? resolveVipBadge(
              linkedClient.tags,
              stats?.closedCount ?? 0,
              stats?.totalSpentCents ?? 0,
            )
          : { isTopClient: false, vipLabel: null };

    const locationLabel = linkedClient?.district?.trim() || linkedClient?.city?.trim() || null;

    return {
      id: conversation.id,
      phone: redactPhone(conversation.phone, hidePhones),
      unread: conversation.unread,
      lastMessageAt: conversation.lastMessageAt.toISOString(),
      botPaused: isConversationBotPaused(conversation),
      whatsappLine: conversation.whatsappLine === "marketing" ? ("marketing" as const) : ("primary" as const),
      client: linkedClient
        ? {
            id: linkedClient.id,
            name: linkedClient.name,
            imageUrl: linkedClient.imageUrl,
            locationLabel,
            isTopClient: vip.isTopClient,
            vipLabel: vip.vipLabel,
          }
        : null,
      messages: conversation.messages.map((message) => ({
        id: message.id,
        direction: message.direction,
        body: message.body,
        source: message.source,
        createdAt: message.createdAt.toISOString(),
      })),
    };
  });

  const redactedProfile: InboxClientProfile | null = profile
    ? {
        ...profile,
        phone: redactPhone(profile.phone, hidePhones),
        client: profile.client
          ? { ...profile.client, phone: redactPhone(profile.client.phone, hidePhones) }
          : null,
      }
    : null;

  const baseAppUrl = tenant.publicAppUrl?.trim().replace(/\/+$/, "");
  const bookingUrl = baseAppUrl ? `${baseAppUrl}/agendar/${tenant.slug}` : null;
  const quickReplies = buildQuickReplies({
    salonName: tenant.tradeName?.trim() || tenant.name,
    salonAddress: [tenant.address, tenant.city].filter(Boolean).join(" — "),
    openTime: tenant.openTime,
    closeTime: tenant.closeTime,
    bookingUrl,
    clientName: profile?.client?.name ?? null,
  });

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h1 className="font-display text-2xl sm:text-3xl">Atendimento</h1>
          <p className="text-sm text-ink-soft">
            Conversas do WhatsApp do salão.
            {receptionist.enabled ? (
              <>
                {" "}
                {canAccess(access, "receptionist") ? (
                  <Link href="/recepcionista" className="font-medium text-wine hover:underline">
                    {receptionist.name} está atendendo
                  </Link>
                ) : (
                  <span>{receptionist.name} está atendendo</span>
                )}
                .
              </>
            ) : null}
            {!live.connected && !live.marketing.connected ? (
              <>
                {" "}
                <Link href={settingsPath("whatsapp")} className="font-medium text-wine hover:underline">
                  Conectar em Configurações
                </Link>
              </>
            ) : null}
          </p>
        </div>
      </div>

      <InboxBoard
        selectedId={selected?.id ?? null}
        hidePhones={hidePhones}
        receptionistEnabled={receptionist.enabled}
        receptionistName={receptionist.name}
        conversations={conversationItems}
        quickReplies={quickReplies}
        clientPanel={<InboxClientPanel profile={redactedProfile} hidePhones={hidePhones} />}
      />
    </div>
  );
}

async function loadInboxProfile(
  tenantId: string,
  conversation: { id: string; phone: string; clientId: string | null },
): Promise<InboxClientProfile> {
  const candidates = whatsappPhoneCandidates(conversation.phone);
  let client = conversation.clientId
    ? await prisma.client.findFirst({ where: { id: conversation.clientId, tenantId } })
    : null;

  if (!client && candidates.length) {
    client = await prisma.client.findFirst({
      where: { tenantId, phone: { in: candidates } },
    });
    if (client && conversation.clientId !== client.id) {
      await prisma.conversation.update({
        where: { id: conversation.id },
        data: { clientId: client.id },
      });
    }
  }

  if (!client) {
    return {
      conversationId: conversation.id,
      phone: conversation.phone,
      client: null,
      insights: null,
    };
  }

  const [packages, comandas, appointments] = await Promise.all([
    prisma.clientPackage.findMany({
      where: { tenantId, clientId: client.id },
      include: { items: { select: { remainingQty: true } } },
    }),
    prisma.comanda.findMany({
      where: { tenantId, clientId: client.id },
      include: {
        professional: { select: { id: true, name: true, nickname: true } },
        items: {
          include: {
            service: { select: { id: true, name: true } },
            professional: { select: { id: true, name: true, nickname: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.appointment.findMany({
      where: { tenantId, clientId: client.id },
      include: {
        professional: { select: { id: true, name: true, nickname: true } },
        items: {
          include: {
            service: { select: { id: true, name: true } },
            professional: { select: { id: true, name: true, nickname: true } },
          },
        },
      },
      orderBy: { startAt: "desc" },
    }),
  ]);

  const insights = computeClientChatInsights({
    client: {
      tags: client.tags,
      district: client.district,
      city: client.city,
    },
    packages,
    comandas: comandas.map((row) => ({
      id: row.id,
      status: row.status,
      appointmentId: row.appointmentId,
      occurredAt: row.occurredAt,
      closedAt: row.closedAt,
      createdAt: row.createdAt,
      totalCents: comandaTotal(row),
      professional: row.professional,
      items: row.items.map((item) => ({
        type: item.type,
        description: item.description,
        quantity: item.quantity,
        service: item.service,
        professional: item.professional,
      })),
    })),
    appointments: appointments.map((row) => ({
      id: row.id,
      startAt: row.startAt,
      status: row.status,
      professional: row.professional,
      items: row.items.map((item) => ({
        service: item.service,
        professional: item.professional,
      })),
    })),
  });

  return {
    conversationId: conversation.id,
    phone: conversation.phone,
    client: {
      id: client.id,
      name: client.name,
      phone: client.phone,
      email: client.email,
      instagram: client.instagram,
      district: client.district,
      city: client.city,
      tags: client.tags,
      notes: client.notes,
      imageUrl: client.imageUrl,
      creditCents: client.creditCents,
      cashbackCents: client.cashbackCents,
    },
    insights,
  };
}
