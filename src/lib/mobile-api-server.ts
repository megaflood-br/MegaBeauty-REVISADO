import { getSession, readSessionToken, type SessionUser } from "@/lib/auth";
import { ensureAppointmentComandaColumn, prisma } from "@/lib/db";
import { loadAccess } from "@/lib/access";
import {
  calendarDate,
  calendarMonth,
  monthStartEnd,
  parseDateParam,
  rangeOfCalendarDate,
  zonedDateTime,
  shiftCalendarDate,
} from "@/lib/dates";
import { comandaTotal, resolveLinkedComanda } from "@/lib/comandas";
import {
  buildQuickReplies,
  computeClientChatInsights,
  resolveVipBadge,
  type ClientChatInsights,
  type QuickReplyTemplate,
} from "@/lib/inbox-insights";
import { computeMobileTodayStats, type MobileTodayStats } from "@/lib/mobile-app";
import {
  canAccess,
  canManageCommissions,
  canViewAllAgenda,
  canViewAllCommissions,
  canViewAllGoals,
  resolveDashboardWidgets,
  shouldHidePhones,
  type Access,
  type DashboardWidgetVisibility,
} from "@/lib/permissions";
import { loadEffectiveSalonModules } from "@/lib/platform-modules-server";
import type { PlatformModulesConfig } from "@/lib/platform-modules";
import { loadReceptionistConfig } from "@/lib/receptionist-runtime";
import { readWhatsAppLive } from "@/lib/whatsapp-live";
import { isConversationBotPaused } from "@/lib/whatsapp-copy";
import { redactPhone } from "@/lib/utils";
import { checkSameOriginRequest } from "@/lib/instagram-server";

export type MobileAppointmentItem = {
  id: string;
  startAt: string;
  endAt: string;
  status: string;
  notes: string | null;
  clientId: string;
  clientName: string;
  clientPhone: string;
  professionalId: string;
  professionalName: string;
  professionalColor: string;
  comandaId: string | null;
  services: { id: string; name: string; priceCents: number; durationMin: number }[];
  totalCents: number;
};

export type MobileComandaItem = {
  id: string;
  number: number;
  status: string;
  occurredAt: string;
  closedAt: string | null;
  clientId: string;
  clientName: string;
  professionalId: string | null;
  professionalName: string | null;
  discountCents: number;
  creditCents: number;
  cashbackCents: number;
  totalCents: number;
  paymentMethod: string | null;
  payments: {
    method: string;
    label: string;
    amountCents: number;
  }[];
  items: {
    id: string;
    type: string;
    description: string;
    quantity: number;
    priceCents: number;
    discountCents: number;
    professionalName: string | null;
  }[];
};

export type MobileConversationSummary = {
  id: string;
  phone: string;
  unread: number;
  lastMessageAt: string;
  botPaused: boolean;
  client: {
    id: string;
    name: string;
    imageUrl: string | null;
    locationLabel: string | null;
    isTopClient: boolean;
    vipLabel: string | null;
  } | null;
  lastMessage: {
    body: string;
    direction: string;
    source: string;
    createdAt: string;
  } | null;
};

export type MobileClientSummary = {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  district: string | null;
  city: string | null;
  tags: string;
  notes: string | null;
  imageUrl: string | null;
  creditCents: number;
  cashbackCents: number;
  closedComandasCount: number;
  totalSpentCents: number;
  isTopClient: boolean;
  vipLabel: string | null;
};

export type MobileBootstrapPayload = {
  date: string;
  today: string;
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
    professionalId: string | null;
  };
  tenant: {
    id: string;
    name: string;
    slug: string;
    phone: string | null;
    address: string | null;
    city: string | null;
    openTime: string;
    closeTime: string;
    workDays: string;
    instagramUsername: string | null;
  };
  hidePhones: boolean;
  whatsappConnected: boolean;
  receptionist: {
    enabled: boolean;
    name: string;
  };
  modules: PlatformModulesConfig;
  permissions: {
    agenda: boolean;
    agendaCreate: boolean;
    agendaEdit: boolean;
    agendaViewAll: boolean;
    comandas: boolean;
    comandasCreate: boolean;
    comandasEdit: boolean;
    comandasRemove: boolean;
    clients: boolean;
    clientsCreate: boolean;
    whatsapp: boolean;
    finance: boolean;
    inventory: boolean;
    services: boolean;
    packages: boolean;
    marketing: boolean;
    receptionist: boolean;
    commissions: boolean;
    commissionsManage: boolean;
    goals: boolean;
    settings: boolean;
    team: boolean;
    promotions: boolean;
    anamnesis: boolean;
    invoices: boolean;
    suppliers: boolean;
    docs: boolean;
    checklists: boolean;
    support: boolean;
  };
  dashboardWidgets: DashboardWidgetVisibility;
  stats: MobileTodayStats;
  professionals: {
    id: string;
    name: string;
    nickname: string | null;
    color: string;
    specialty: string | null;
    workStart: string;
    workEnd: string;
    workDays: string;
    serviceIds: string[];
  }[];
  services: {
    id: string;
    name: string;
    priceCents: number;
    durationMin: number;
    categoryName: string | null;
  }[];
  products: {
    id: string;
    name: string;
    saleCents: number;
    stock: number;
    minStock: number;
    unit: string;
  }[];
  paymentMethods: {
    id: string;
    name: string;
    code: string;
  }[];
  appointments: MobileAppointmentItem[];
  comandas: MobileComandaItem[];
  conversations: MobileConversationSummary[];
  clients: MobileClientSummary[];
  quickReplies: QuickReplyTemplate[];
  more: {
    financeTodayInCents: number;
    financeTodayOutCents: number;
    financeMonthInCents: number;
    financeMonthOutCents: number;
    lowStockProducts: { id: string; name: string; stock: number; minStock: number; unit: string }[];
    activePackagesCount: number;
    scheduledPostsCount: number;
    pendingCommissionsCents: number;
  };
};

export async function authenticateMobileRequest(request: Request) {
  const authHeader = request.headers.get("authorization") || "";
  const bearerMatch = /^Bearer\s+(.+)$/i.exec(authHeader.trim());

  let session: SessionUser | null = null;
  let usedBearer = false;

  if (bearerMatch) {
    usedBearer = true;
    try {
      session = await readSessionToken(bearerMatch[1].trim());
    } catch {
      return { ok: false as const, status: 401, error: "Token de acesso inválido ou expirado." };
    }
  } else {
    if (request.method !== "GET" && request.method !== "HEAD" && !checkSameOriginRequest(request)) {
      return { ok: false as const, status: 403, error: "Origem da requisição não permitida." };
    }
    session = await getSession();
  }

  if (!session) {
    return { ok: false as const, status: 401, error: "Faça login para acessar o aplicativo." };
  }

  const [tenant, user] = await Promise.all([
    prisma.tenant.findUnique({ where: { id: session.tenantId } }),
    prisma.user.findUnique({
      where: { id: session.userId },
      select: { id: true, tenantId: true, active: true, role: true, name: true, email: true },
    }),
  ]);

  if (!user || !user.active || user.tenantId !== session.tenantId) {
    return { ok: false as const, status: 401, error: "Sessão inválida." };
  }
  if (!tenant || tenant.isPlatform || tenant.kind !== "SALON") {
    return { ok: false as const, status: 403, error: "Aplicativo disponível para contas de salão." };
  }
  if (tenant.status === "SUSPENDED" && !session.impersonatorId) {
    return { ok: false as const, status: 403, error: "Conta suspensa." };
  }

  const modules = await loadEffectiveSalonModules(tenant.plan);

  if (!modules.mobileApp) {
    return {
      ok: false as const,
      status: 403,
      error: "Aplicativo Celular está desativado para esta conta.",
    };
  }

  const access = await loadAccess(session);
  return { ok: true as const, session, tenant, access, modules, usedBearer };
}

export async function loadMobileBootstrapData(input: {
  session: SessionUser;
  tenant: {
    id: string;
    name: string;
    tradeName: string | null;
    slug: string;
    phone: string | null;
    address: string | null;
    city: string | null;
    openTime: string;
    closeTime: string;
    workDays: string;
    publicAppUrl: string | null;
    instagramUsername: string | null;
  };
  access: Access;
  modules: PlatformModulesConfig;
  dateParam?: string | null;
}): Promise<MobileBootstrapPayload> {
  await ensureAppointmentComandaColumn();
  const { session, tenant, access, modules } = input;
  const tenantId = tenant.id;
  const hidePhones = shouldHidePhones(access);
  const today = calendarDate();
  const date = parseDateParam(input.dateParam);
  const selectedDayRange = rangeOfCalendarDate(date);
  const todayRange = rangeOfCalendarDate(today);
  const month = calendarMonth(today);
  const { from: monthFrom, to: monthTo } = monthStartEnd(month);
  const monthStart = zonedDateTime(monthFrom, "00:00");
  const monthEnd = zonedDateTime(shiftCalendarDate(monthTo, 1), "00:00");

  const agendaViewAll = canViewAllAgenda(access);
  const commissionsViewAll = canViewAllCommissions(access);
  const ownProfOnly = !agendaViewAll ? (access.professionalId ?? "__none__") : null;
  const ownCommissionProfOnly = !commissionsViewAll ? (access.professionalId ?? "__none__") : null;
  const canSeeAllProfessionalsCatalog =
    agendaViewAll ||
    canAccess(access, "comandas") ||
    canAccess(access, "team") ||
    canViewAllGoals(access);
  const dashboardWidgets = resolveDashboardWidgets(access);
  const canSeeAgenda = canAccess(access, "agenda") || dashboardWidgets.attendances;
  const canSeeComandas = canAccess(access, "comandas") || dashboardWidgets.openComandas;
  const canSeeChat =
    (canAccess(access, "atendimento") || dashboardWidgets.unreadChats) && modules.atendimento;
  const canSeeFinance = canAccess(access, "finance") || dashboardWidgets.revenue;
  const canSeeStock = canAccess(access, "stock") || dashboardWidgets.stockAlerts;
  const canSeeClients =
    canAccess(access, "clients") ||
    canAccess(access, "agenda") ||
    canAccess(access, "comandas") ||
    canSeeChat;
  const canSeeReceptionist = canAccess(access, "receptionist") && modules.virtualReceptionist;
  const canSeePackages = canAccess(access, "comandas") && modules.packages;
  const canSeeMarketing =
    canAccess(access, "marketing") && modules.marketing && modules.marketingPlanner;
  const canSeeCommissions = canAccess(access, "commissions");
  const canSeeClosedComandas = canSeeFinance || canAccess(access, "clients") || canSeeChat;

  const [
    whatsappLive,
    receptionist,
    professionals,
    services,
    products,
    paymentMethods,
    selectedAppointments,
    todayAppointments,
    recentComandas,
    conversations,
    clients,
    closedComandasByClient,
    todayTransactions,
    monthTransactions,
    activePackagesCount,
    scheduledPostsCount,
    pendingCommissionsAgg,
  ] = await Promise.all([
    canSeeChat || canSeeReceptionist
      ? readWhatsAppLive(tenantId).catch(() => ({ connected: false }))
      : Promise.resolve({ connected: false }),
    canSeeReceptionist
      ? loadReceptionistConfig(tenantId)
      : Promise.resolve({ enabled: false, name: "Recepcionista" }),
    prisma.professional.findMany({
      where: {
        tenantId,
        active: true,
        ...(!canSeeAllProfessionalsCatalog ? { id: access.professionalId ?? "__none__" } : {}),
      },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: {
        id: true,
        name: true,
        nickname: true,
        color: true,
        specialty: true,
        workStart: true,
        workEnd: true,
        workDays: true,
        serviceLinks: { select: { serviceId: true } },
      },
    }),
    prisma.service.findMany({
      where: { tenantId, active: true },
      include: { category: { select: { name: true } } },
      orderBy: { name: "asc" },
    }),
    canSeeStock || canAccess(access, "comandas")
      ? prisma.product.findMany({
          where: { tenantId, active: true },
          orderBy: { name: "asc" },
          select: { id: true, name: true, saleCents: true, stock: true, minStock: true, unit: true },
        })
      : Promise.resolve([]),
    prisma.paymentMethodConfig.findMany({
      where: { tenantId, active: true },
      orderBy: [{ favorite: "desc" }, { sortOrder: "asc" }, { name: "asc" }],
      select: { id: true, name: true, code: true },
    }),
    canSeeAgenda
      ? prisma.appointment.findMany({
          where: {
            tenantId,
            startAt: { gte: selectedDayRange.start, lt: selectedDayRange.end },
            ...(ownProfOnly ? { professionalId: ownProfOnly } : {}),
          },
          include: {
            client: { select: { id: true, name: true, phone: true } },
            professional: { select: { id: true, name: true, nickname: true, color: true } },
            comanda: { select: { id: true, status: true } },
            groupedComanda: { select: { id: true, status: true } },
            items: { include: { service: { select: { id: true, name: true } } } },
          },
          orderBy: { startAt: "asc" },
        })
      : Promise.resolve([]),
    !canSeeAgenda || date === today
      ? Promise.resolve(null)
      : prisma.appointment.findMany({
          where: {
            tenantId,
            startAt: { gte: todayRange.start, lt: todayRange.end },
            ...(ownProfOnly ? { professionalId: ownProfOnly } : {}),
          },
          select: { status: true },
        }),
    canSeeComandas
      ? prisma.comanda.findMany({
          where: { tenantId, status: { not: "CANCELLED" } },
          include: {
            client: { select: { id: true, name: true } },
            professional: { select: { id: true, name: true, nickname: true } },
            items: {
              include: {
                professional: { select: { name: true, nickname: true } },
              },
            },
            transactions: {
              where: { type: "INCOME" },
              orderBy: { createdAt: "asc" },
              select: {
                method: true,
                amountCents: true,
                paymentMethodConfig: { select: { name: true } },
              },
            },
          },
          orderBy: [{ status: "asc" }, { createdAt: "desc" }],
          take: 45,
        })
      : Promise.resolve([]),
    canSeeChat
      ? prisma.conversation.findMany({
          where: { tenantId },
          include: {
            client: {
              select: { id: true, name: true, imageUrl: true, district: true, city: true, tags: true },
            },
            messages: {
              orderBy: { createdAt: "desc" },
              take: 1,
            },
          },
          orderBy: { lastMessageAt: "desc" },
          take: 40,
        })
      : Promise.resolve([]),
    canSeeClients
      ? prisma.client.findMany({
          where: { tenantId, active: true },
          orderBy: { name: "asc" },
          take: 120,
          select: {
            id: true,
            name: true,
            phone: true,
            email: true,
            district: true,
            city: true,
            tags: true,
            notes: true,
            imageUrl: true,
            creditCents: true,
            cashbackCents: true,
          },
        })
      : Promise.resolve([]),
    canSeeClosedComandas
      ? prisma.comanda.findMany({
          where: { tenantId, status: "CLOSED" },
          select: {
            clientId: true,
            discountCents: true,
            creditCents: true,
            cashbackCents: true,
            closedAt: true,
            occurredAt: true,
            items: { select: { quantity: true, priceCents: true, discountCents: true } },
          },
        })
      : Promise.resolve([]),
    canAccess(access, "finance")
      ? prisma.transaction.findMany({
          where: { tenantId, occurredAt: { gte: todayRange.start, lt: todayRange.end } },
          select: { type: true, amountCents: true },
        })
      : Promise.resolve([]),
    canAccess(access, "finance")
      ? prisma.transaction.findMany({
          where: { tenantId, occurredAt: { gte: monthStart, lt: monthEnd } },
          select: { type: true, amountCents: true },
        })
      : Promise.resolve([]),
    canSeePackages
      ? prisma.clientPackage.count({ where: { tenantId, status: "ACTIVE", remaining: { gt: 0 } } })
      : Promise.resolve(0),
    canSeeMarketing
      ? prisma.salonMarketingPost.count({ where: { tenantId, status: "SCHEDULED" } })
      : Promise.resolve(0),
    canSeeCommissions
      ? prisma.commission.aggregate({
          where: {
            tenantId,
            status: "PENDING",
            ...(ownCommissionProfOnly ? { professionalId: ownCommissionProfOnly } : {}),
          },
          _sum: { amountCents: true },
        })
      : Promise.resolve({ _sum: { amountCents: 0 } }),
  ]);

  const spendMap = new Map<string, { closedCount: number; totalSpentCents: number }>();
  const closedTodayComandas: { totalCents: number }[] = [];

  for (const c of closedComandasByClient) {
    const total = Math.max(0, comandaTotal(c));
    const curr = spendMap.get(c.clientId) ?? { closedCount: 0, totalSpentCents: 0 };
    curr.closedCount += 1;
    curr.totalSpentCents += total;
    spendMap.set(c.clientId, curr);

    const refDate = c.closedAt ?? c.occurredAt;
    if (refDate >= todayRange.start && refDate < todayRange.end) {
      closedTodayComandas.push({ totalCents: total });
    }
  }

  const serializedComandas: MobileComandaItem[] = recentComandas.map((row) => ({
    id: row.id,
    number: row.number,
    status: row.status,
    occurredAt: row.occurredAt.toISOString(),
    closedAt: row.closedAt?.toISOString() ?? null,
    clientId: row.clientId,
    clientName: row.client.name,
    professionalId: row.professionalId,
    professionalName: row.professional ? row.professional.nickname || row.professional.name : null,
    discountCents: row.discountCents,
    creditCents: row.creditCents,
    cashbackCents: row.cashbackCents,
    totalCents: Math.max(0, comandaTotal(row)),
    paymentMethod: row.paymentMethod,
    payments: row.transactions.map((tx) => ({
      method: tx.method,
      label: tx.paymentMethodConfig?.name || tx.method,
      amountCents: tx.amountCents,
    })),
    items: row.items.map((item) => ({
      id: item.id,
      type: item.type,
      description: item.description,
      quantity: item.quantity,
      priceCents: item.priceCents,
      discountCents: item.discountCents,
      professionalName: item.professional ? item.professional.nickname || item.professional.name : null,
    })),
  }));

  const serializedAppointments: MobileAppointmentItem[] = selectedAppointments.map((row) => ({
    id: row.id,
    startAt: row.startAt.toISOString(),
    endAt: row.endAt.toISOString(),
    status: row.status,
    notes: row.notes,
    clientId: row.clientId,
    clientName: row.client.name,
    clientPhone: redactPhone(row.client.phone, hidePhones),
    professionalId: row.professionalId,
    professionalName: row.professional.nickname || row.professional.name,
    professionalColor: row.professional.color,
    comandaId: resolveLinkedComanda(row)?.id ?? null,
    services: row.items.map((item) => ({
      id: item.service.id,
      name: item.service.name,
      priceCents: item.priceCents,
      durationMin: item.durationMin,
    })),
    totalCents: row.items.reduce((sum, item) => sum + item.priceCents, 0),
  }));

  const serializedConversations: MobileConversationSummary[] = conversations.map((conv) => {
    const stats = conv.client ? spendMap.get(conv.client.id) : undefined;
    const vip = conv.client
      ? resolveVipBadge(conv.client.tags, stats?.closedCount ?? 0, stats?.totalSpentCents ?? 0)
      : { isTopClient: false, vipLabel: null };
    const lastMsg = conv.messages[0] ?? null;

    return {
      id: conv.id,
      phone: redactPhone(conv.phone, hidePhones),
      unread: conv.unread,
      lastMessageAt: conv.lastMessageAt.toISOString(),
      botPaused: isConversationBotPaused(conv),
      client: conv.client
        ? {
            id: conv.client.id,
            name: conv.client.name,
            imageUrl: conv.client.imageUrl,
            locationLabel: conv.client.district?.trim() || conv.client.city?.trim() || null,
            isTopClient: vip.isTopClient,
            vipLabel: vip.vipLabel,
          }
        : null,
      lastMessage: lastMsg
        ? {
            body: lastMsg.body,
            direction: lastMsg.direction,
            source: lastMsg.source,
            createdAt: lastMsg.createdAt.toISOString(),
          }
        : null,
    };
  });

  const serializedClients: MobileClientSummary[] = clients.map((c) => {
    const stats = spendMap.get(c.id);
    const vip = resolveVipBadge(c.tags, stats?.closedCount ?? 0, stats?.totalSpentCents ?? 0);
    return {
      ...c,
      phone: redactPhone(c.phone, hidePhones),
      closedComandasCount: stats?.closedCount ?? 0,
      totalSpentCents: stats?.totalSpentCents ?? 0,
      isTopClient: vip.isTopClient,
      vipLabel: vip.vipLabel,
    };
  });

  const lowStockProducts = canSeeStock ? products.filter((p) => p.stock <= p.minStock) : [];
  const openComandas = canSeeComandas ? serializedComandas.filter((c) => c.status === "OPEN") : [];
  const unreadChatsCount = canSeeChat ? serializedConversations.filter((c) => c.unread > 0).length : 0;

  const stats = computeMobileTodayStats({
    appointments: canSeeAgenda ? (todayAppointments ?? selectedAppointments) : [],
    openComandas,
    closedTodayComandas: dashboardWidgets.revenue ? closedTodayComandas : [],
    unreadChatsCount,
    lowStockCount: lowStockProducts.length,
  });

  const sumTx = (list: { type: string; amountCents: number }[], kind: "INCOME" | "EXPENSE") =>
    list.filter((tx) => tx.type === kind).reduce((sum, tx) => sum + tx.amountCents, 0);

  const baseAppUrl = tenant.publicAppUrl?.trim().replace(/\/+$/, "");
  const bookingUrl = baseAppUrl ? `${baseAppUrl}/agendar/${tenant.slug}` : null;

  return {
    date,
    today,
    user: {
      id: session.userId,
      name: session.name,
      email: session.email,
      role: session.role,
      professionalId: access.professionalId ?? null,
    },
    tenant: {
      id: tenant.id,
      name: tenant.tradeName?.trim() || tenant.name,
      slug: tenant.slug,
      phone: tenant.phone,
      address: tenant.address,
      city: tenant.city,
      openTime: tenant.openTime,
      closeTime: tenant.closeTime,
      workDays: tenant.workDays,
      instagramUsername: tenant.instagramUsername,
    },
    hidePhones,
    whatsappConnected: canSeeChat || canSeeReceptionist ? Boolean(whatsappLive?.connected) : false,
    receptionist: {
      enabled: canSeeReceptionist && receptionist.enabled,
      name: receptionist.name,
    },
    modules,
    permissions: {
      agenda: canAccess(access, "agenda"),
      agendaCreate: canAccess(access, "agenda", "create"),
      agendaEdit: canAccess(access, "agenda", "edit"),
      agendaViewAll,
      comandas: canAccess(access, "comandas"),
      comandasCreate: canAccess(access, "comandas", "create"),
      comandasEdit: canAccess(access, "comandas", "edit"),
      comandasRemove: canAccess(access, "comandas", "remove"),
      clients: canAccess(access, "clients"),
      clientsCreate: canAccess(access, "clients", "create"),
      whatsapp: canAccess(access, "atendimento") && modules.atendimento,
      finance: canAccess(access, "finance"),
      inventory: canAccess(access, "stock"),
      services: canAccess(access, "services"),
      packages: canAccess(access, "comandas") && modules.packages,
      marketing: canAccess(access, "marketing") && modules.marketing,
      receptionist: canAccess(access, "receptionist") && modules.virtualReceptionist,
      commissions: canAccess(access, "commissions"),
      commissionsManage: canManageCommissions(access),
      goals: canAccess(access, "goals") && modules.goals,
      settings: canAccess(access, "settings"),
      team: canAccess(access, "team"),
      promotions: canAccess(access, "promotions") && modules.promotions,
      anamnesis: canAccess(access, "anamnesis") && modules.anamnesis,
      invoices: canAccess(access, "invoices") && modules.fiscalInvoices,
      suppliers: canAccess(access, "suppliers") && modules.suppliers,
      docs: canAccess(access, "docs") && modules.documentation,
      checklists: canAccess(access, "checklists") && modules.checklists,
      support: canAccess(access, "support"),
    },
    dashboardWidgets,
    stats,
    professionals: professionals.map((p) => ({
      id: p.id,
      name: p.name,
      nickname: p.nickname,
      color: p.color,
      specialty: p.specialty,
      workStart: p.workStart,
      workEnd: p.workEnd,
      workDays: p.workDays,
      serviceIds: p.serviceLinks.map((link) => link.serviceId),
    })),
    services: services.map((s) => ({
      id: s.id,
      name: s.name,
      priceCents: s.priceCents,
      durationMin: s.durationMin,
      categoryName: s.category?.name ?? null,
    })),
    products,
    paymentMethods,
    appointments: serializedAppointments,
    comandas: serializedComandas,
    conversations: serializedConversations,
    clients: serializedClients,
    quickReplies: buildQuickReplies({
      salonName: tenant.tradeName?.trim() || tenant.name,
      salonAddress: [tenant.address, tenant.city].filter(Boolean).join(" — "),
      openTime: tenant.openTime,
      closeTime: tenant.closeTime,
      bookingUrl,
    }),
    more: {
      financeTodayInCents: sumTx(todayTransactions, "INCOME"),
      financeTodayOutCents: sumTx(todayTransactions, "EXPENSE"),
      financeMonthInCents: sumTx(monthTransactions, "INCOME"),
      financeMonthOutCents: sumTx(monthTransactions, "EXPENSE"),
      lowStockProducts: canAccess(access, "stock") ? lowStockProducts.slice(0, 8) : [],
      activePackagesCount,
      scheduledPostsCount,
      pendingCommissionsCents: pendingCommissionsAgg._sum.amountCents ?? 0,
    },
  };
}

export async function loadMobileClientInsights(
  tenantId: string,
  clientId: string,
): Promise<ClientChatInsights | null> {
  const client = await prisma.client.findFirst({
    where: { id: clientId, tenantId },
    select: { id: true, tags: true, district: true, city: true },
  });
  if (!client) return null;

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
    }),
  ]);

  return computeClientChatInsights({
    client,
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
}
