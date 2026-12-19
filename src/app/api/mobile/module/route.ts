import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { authenticateMobileRequest } from "@/lib/mobile-api-server";
import { parseMobileModule, type MobileNativeModuleId } from "@/lib/mobile-app";
import {
  canAccess,
  canManageCommissions,
  canViewAllCommissions,
  canViewAllGoals,
} from "@/lib/permissions";
import { calendarDate, calendarMonth, monthStartEnd, shiftCalendarDate, zonedDateTime } from "@/lib/dates";
import { comandaTotal } from "@/lib/comandas";
import { loadReceptionistConfig } from "@/lib/receptionist-runtime";
import { serializePlannerPost } from "@/lib/run-due-marketing-posts";
import { ensureAnamnesisForms } from "@/lib/anamnesis";
import { loadChecklistsBoardData } from "@/lib/checklists-server";
import { moduleDisabledMessage, type PlatformModuleKey } from "@/lib/platform-modules";

const MOBILE_MODULE_TO_PLATFORM_KEY: Partial<Record<MobileNativeModuleId, PlatformModuleKey>> = {
  pacotes: "packages",
  metas: "goals",
  marketing: "marketing",
  recepcionista: "virtualReceptionist",
  promocoes: "promotions",
  anamneses: "anamnesis",
  checklists: "checklists",
  notas: "fiscalInvoices",
  fornecedores: "suppliers",
  documentacao: "documentation",
};

export const runtime = "nodejs";

export async function GET(request: Request) {
  const auth = await authenticateMobileRequest(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const url = new URL(request.url);
  const modName = parseMobileModule(url.searchParams.get("name"));
  if (!modName) {
    return NextResponse.json({ error: "Módulo inválido." }, { status: 400 });
  }

  const tenantId = auth.tenant.id;
  const { access, modules } = auth;

  const requiredModule = MOBILE_MODULE_TO_PLATFORM_KEY[modName];
  if (requiredModule && !modules[requiredModule]) {
    return NextResponse.json({ error: moduleDisabledMessage(requiredModule) }, { status: 403 });
  }

  const deny = () =>
    NextResponse.json({ error: "Sem permissão para acessar este módulo." }, { status: 403 });

  const loaders: Record<MobileNativeModuleId, () => Promise<NextResponse>> = {
    financeiro: async () => {
      if (!canAccess(access, "finance")) return deny();
      const today = calendarDate();
      const month = calendarMonth(today);
      const { from, to } = monthStartEnd(month);
      const monthStart = zonedDateTime(from, "00:00");
      const monthEnd = zonedDateTime(shiftCalendarDate(to, 1), "00:00");

      const [transactions, accounts, monthRows] = await Promise.all([
        prisma.transaction.findMany({
          where: { tenantId },
          orderBy: { occurredAt: "desc" },
          take: 50,
          include: {
            financeAccount: { select: { name: true } },
            paymentMethodConfig: { select: { name: true } },
          },
        }),
        prisma.financeAccount.findMany({
          where: { tenantId, active: true },
          orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
          select: { id: true, name: true, isDefault: true },
        }),
        prisma.transaction.findMany({
          where: { tenantId, occurredAt: { gte: monthStart, lt: monthEnd } },
          select: { type: true, amountCents: true },
        }),
      ]);

      const monthInCents = monthRows
        .filter((r) => r.type === "INCOME")
        .reduce((s, r) => s + r.amountCents, 0);
      const monthOutCents = monthRows
        .filter((r) => r.type === "EXPENSE")
        .reduce((s, r) => s + r.amountCents, 0);

      return NextResponse.json({
        ok: true,
        module: "financeiro",
        month,
        monthInCents,
        monthOutCents,
        accounts,
        transactions: transactions.map((t) => ({
          id: t.id,
          type: t.type,
          category: t.category,
          amountCents: t.amountCents,
          method: t.paymentMethodConfig?.name || t.method,
          accountName: t.financeAccount?.name || t.account,
          description: t.description,
          occurredAt: t.occurredAt.toISOString(),
        })),
      });
    },

    estoque: async () => {
      if (!canAccess(access, "stock")) return deny();
      const [products, categories, movements] = await Promise.all([
        prisma.product.findMany({
          where: { tenantId },
          include: { category: { select: { id: true, name: true } } },
          orderBy: [{ active: "desc" }, { name: "asc" }],
        }),
        prisma.productCategory.findMany({
          where: { tenantId },
          orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
          select: { id: true, name: true },
        }),
        prisma.stockMovement.findMany({
          where: { tenantId },
          include: { product: { select: { name: true, unit: true } } },
          orderBy: { createdAt: "desc" },
          take: 25,
        }),
      ]);

      return NextResponse.json({
        ok: true,
        module: "estoque",
        canRemove: canAccess(access, "stock", "remove"),
        categories,
        products: products.map((p) => ({
          id: p.id,
          name: p.name,
          brand: p.brand,
          unit: p.unit,
          stock: p.stock,
          minStock: p.minStock,
          costCents: p.costCents,
          saleCents: p.saleCents,
          active: p.active,
          categoryId: p.categoryId,
          categoryName: p.category?.name ?? null,
        })),
        movements: movements.map((m) => ({
          id: m.id,
          type: m.type,
          quantity: m.quantity,
          reason: m.reason,
          productName: m.product.name,
          unit: m.product.unit,
          createdAt: m.createdAt.toISOString(),
        })),
      });
    },

    servicos: async () => {
      if (!canAccess(access, "services")) return deny();
      const [services, categories] = await Promise.all([
        prisma.service.findMany({
          where: { tenantId },
          include: { category: { select: { id: true, name: true } } },
          orderBy: [{ favorite: "desc" }, { active: "desc" }, { name: "asc" }],
        }),
        prisma.serviceCategory.findMany({
          where: { tenantId },
          orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
          select: { id: true, name: true },
        }),
      ]);

      return NextResponse.json({
        ok: true,
        module: "servicos",
        canRemove: canAccess(access, "services", "remove"),
        categories,
        services: services.map((s) => ({
          id: s.id,
          name: s.name,
          durationMin: s.durationMin,
          priceCents: s.priceCents,
          commissionPct: s.commissionPct,
          active: s.active,
          favorite: s.favorite,
          onlineBooking: s.onlineBooking,
          categoryId: s.categoryId,
          categoryName: s.category?.name ?? null,
        })),
      });
    },

    pacotes: async () => {
      if (!canAccess(access, "comandas") || !modules.packages) return deny();
      const [clientPackages, templates] = await Promise.all([
        prisma.clientPackage.findMany({
          where: { tenantId },
          include: {
            client: { select: { id: true, name: true } },
            items: true,
          },
          orderBy: [{ status: "asc" }, { purchasedAt: "desc" }],
          take: 50,
        }),
        prisma.package.findMany({
          where: { tenantId, active: true },
          include: { items: true },
          orderBy: { name: "asc" },
        }),
      ]);

      return NextResponse.json({
        ok: true,
        module: "pacotes",
        templates: templates.map((t) => ({
          id: t.id,
          name: t.name,
          priceCents: t.priceCents,
          sessions: t.sessions,
          validityDays: t.validityDays,
          items: t.items.map((i) => ({
            type: i.type,
            serviceId: i.serviceId,
            productId: i.productId,
            description: i.description,
            quantity: i.quantity,
            unitPriceCents: i.unitPriceCents,
          })),
        })),
        clientPackages: clientPackages.map((cp) => ({
          id: cp.id,
          number: cp.number,
          name: cp.name,
          status: cp.status,
          remaining: cp.remaining,
          totalCents: cp.totalCents,
          clientId: cp.clientId,
          clientName: cp.client.name,
          purchasedAt: cp.purchasedAt.toISOString(),
          expiresAt: cp.expiresAt?.toISOString() ?? null,
          items: cp.items.map((i) => ({
            id: i.id,
            description: i.description,
            totalQty: i.totalQty,
            remainingQty: i.remainingQty,
          })),
        })),
      });
    },

    comissoes: async () => {
      if (!canAccess(access, "commissions")) return deny();
      const ownOnly = !canViewAllCommissions(access) && access.professionalId ? access.professionalId : null;
      const rows = await prisma.commission.findMany({
        where: {
          tenantId,
          ...(ownOnly ? { professionalId: ownOnly } : {}),
        },
        include: {
          professional: { select: { id: true, name: true, nickname: true, color: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 150,
      });

      const byProf = new Map<
        string,
        {
          professionalId: string;
          name: string;
          color: string;
          pendingCents: number;
          pendingCount: number;
          paidCents: number;
        }
      >();

      for (const row of rows) {
        const current = byProf.get(row.professionalId) ?? {
          professionalId: row.professionalId,
          name: row.professional.nickname || row.professional.name,
          color: row.professional.color,
          pendingCents: 0,
          pendingCount: 0,
          paidCents: 0,
        };
        if (row.status === "PENDING") {
          current.pendingCents += row.amountCents;
          current.pendingCount += 1;
        } else if (row.status === "PAID") {
          current.paidCents += row.amountCents;
        }
        byProf.set(row.professionalId, current);
      }

      return NextResponse.json({
        ok: true,
        module: "comissoes",
        canPay: canManageCommissions(access),
        summary: Array.from(byProf.values()).sort((a, b) => b.pendingCents - a.pendingCents),
        recent: rows.slice(0, 30).map((r) => ({
          id: r.id,
          professionalName: r.professional.nickname || r.professional.name,
          amountCents: r.amountCents,
          percent: r.percent,
          status: r.status,
          createdAt: r.createdAt.toISOString(),
          paidAt: r.paidAt?.toISOString() ?? null,
        })),
      });
    },

    metas: async () => {
      if (!canAccess(access, "goals")) return deny();
      const ownOnly = !canViewAllGoals(access) && access.professionalId ? access.professionalId : null;
      const month = calendarMonth(calendarDate());
      const { from, to } = monthStartEnd(month);
      const start = zonedDateTime(from, "00:00");
      const end = zonedDateTime(shiftCalendarDate(to, 1), "00:00");

      const [goals, closedComandas, appointments] = await Promise.all([
        prisma.professionalGoal.findMany({
          where: {
            tenantId,
            startDate: { lte: to },
            endDate: { gte: from },
            ...(ownOnly ? { professionalId: ownOnly } : {}),
          },
          include: { professional: { select: { id: true, name: true, nickname: true, color: true } } },
          orderBy: { createdAt: "desc" },
        }),
        prisma.comanda.findMany({
          where: { tenantId, status: "CLOSED", occurredAt: { gte: start, lt: end } },
          include: { items: true },
        }),
        prisma.appointment.findMany({
          where: {
            tenantId,
            status: "COMPLETED",
            startAt: { gte: start, lt: end },
          },
          select: { professionalId: true },
        }),
      ]);

      const revByProf = new Map<string, number>();
      const countByProf = new Map<string, number>();
      for (const c of closedComandas) {
        if (c.professionalId) {
          revByProf.set(c.professionalId, (revByProf.get(c.professionalId) ?? 0) + Math.max(0, comandaTotal(c)));
        }
      }
      for (const a of appointments) {
        countByProf.set(a.professionalId, (countByProf.get(a.professionalId) ?? 0) + 1);
      }

      return NextResponse.json({
        ok: true,
        module: "metas",
        month,
        from,
        to,
        canEdit: canAccess(access, "goals", "edit"),
        goals: goals.map((g) => {
          const achieved =
            g.metric === "APPOINTMENTS"
              ? countByProf.get(g.professionalId) ?? 0
              : revByProf.get(g.professionalId) ?? 0;
          const pct = g.targetValue > 0 ? Math.min(100, Math.round((achieved / g.targetValue) * 100)) : 0;
          return {
            id: g.id,
            professionalId: g.professionalId,
            professionalName: g.professional.nickname || g.professional.name,
            professionalColor: g.professional.color,
            metric: g.metric,
            targetValue: g.targetValue,
            achievedValue: achieved,
            pct,
            startDate: g.startDate,
            endDate: g.endDate,
            notes: g.notes,
          };
        }),
      });
    },

    marketing: async () => {
      if (!canAccess(access, "marketing")) return deny();
      const [posts, tenant] = await Promise.all([
        prisma.salonMarketingPost.findMany({
          where: { tenantId },
          orderBy: [{ scheduledFor: "asc" }, { createdAt: "desc" }],
          take: 50,
        }),
        prisma.tenant.findUnique({
          where: { id: tenantId },
          select: { instagramUsername: true, instagramUserId: true, instagramAccessToken: true },
        }),
      ]);

      return NextResponse.json({
        ok: true,
        module: "marketing",
        instagramConnected: Boolean(tenant?.instagramUserId && tenant?.instagramAccessToken),
        instagramUsername: tenant?.instagramUsername ?? null,
        plannerEnabled: modules.marketingPlanner,
        posts: posts.map(serializePlannerPost),
      });
    },

    recepcionista: async () => {
      if (!canAccess(access, "receptionist")) return deny();
      const config = await loadReceptionistConfig(tenantId);
      return NextResponse.json({
        ok: true,
        module: "recepcionista",
        canEdit: canAccess(access, "receptionist", "edit"),
        config,
      });
    },

    promocoes: async () => {
      if (!canAccess(access, "promotions")) return deny();
      const rows = await prisma.promotion.findMany({
        where: { tenantId },
        include: {
          items: {
            include: {
              service: { select: { name: true } },
              product: { select: { name: true } },
            },
          },
        },
        orderBy: [{ active: "desc" }, { endsOn: "desc" }],
        take: 40,
      });

      return NextResponse.json({
        ok: true,
        module: "promocoes",
        canEdit: canAccess(access, "promotions", "edit"),
        promotions: rows.map((p) => ({
          id: p.id,
          name: p.name,
          startsOn: p.startsOn.toISOString().slice(0, 10),
          endsOn: p.endsOn.toISOString().slice(0, 10),
          discountType: p.discountType,
          discountValue: p.discountValue,
          active: p.active,
          items: p.items.map((i) => i.service?.name || i.product?.name || "Item"),
        })),
      });
    },

    equipe: async () => {
      if (!canAccess(access, "team")) return deny();
      const rows = await prisma.professional.findMany({
        where: { tenantId },
        orderBy: [{ active: "desc" }, { sortOrder: "asc" }, { name: "asc" }],
      });

      return NextResponse.json({
        ok: true,
        module: "equipe",
        canEdit: canAccess(access, "team", "edit"),
        professionals: rows.map((p) => ({
          id: p.id,
          name: p.name,
          nickname: p.nickname,
          specialty: p.specialty,
          phone: p.phone,
          color: p.color,
          workStart: p.workStart,
          workEnd: p.workEnd,
          workDays: p.workDays,
          commissionPct: p.commissionPct,
          active: p.active,
          onlineBooking: p.onlineBooking,
        })),
      });
    },

    anamneses: async () => {
      if (!canAccess(access, "anamnesis")) return deny();
      await ensureAnamnesisForms(tenantId);
      const [forms, records] = await Promise.all([
        prisma.anamnesisForm.findMany({
          where: { tenantId, active: true },
          orderBy: { sortOrder: "asc" },
          select: { id: true, name: true, area: true, description: true },
        }),
        prisma.anamnesis.findMany({
          where: { tenantId },
          include: {
            client: { select: { id: true, name: true } },
            form: { select: { name: true, area: true } },
          },
          orderBy: { updatedAt: "desc" },
          take: 40,
        }),
      ]);

      return NextResponse.json({
        ok: true,
        module: "anamneses",
        canCreate: canAccess(access, "anamnesis", "create"),
        forms,
        records: records.map((r) => ({
          id: r.id,
          clientName: r.client.name,
          formName: r.form.name,
          area: r.form.area,
          status: r.status,
          signedName: r.signedName,
          occurredAt: r.occurredAt.toISOString(),
        })),
      });
    },

    checklists: async () => {
      if (!canAccess(access, "checklists") || !modules.checklists) return deny();
      const board = await loadChecklistsBoardData({
        tenantId,
        access,
        dateParam: url.searchParams.get("date"),
      });
      return NextResponse.json({
        ok: true,
        module: "checklists",
        ...board,
      });
    },

    notas: async () => {
      if (!canAccess(access, "invoices")) return deny();
      const rows = await prisma.fiscalInvoice.findMany({
        where: { tenantId },
        include: { client: { select: { name: true } } },
        orderBy: { createdAt: "desc" },
        take: 40,
      });

      return NextResponse.json({
        ok: true,
        module: "notas",
        invoices: rows.map((inv) => ({
          id: inv.id,
          kind: inv.kind,
          status: inv.status,
          number: inv.number,
          amountCents: inv.amountCents,
          clientName: inv.client?.name ?? "Consumidor",
          issuedAt: (inv.issuedAt ?? inv.createdAt).toISOString(),
          errorMessage: inv.errorMessage,
        })),
      });
    },

    fornecedores: async () => {
      if (!canAccess(access, "suppliers")) return deny();
      const orders = await prisma.supplierOrder.findMany({
        where: { salonTenantId: tenantId },
        include: {
          supplierTenant: { select: { name: true, tradeName: true } },
          items: { select: { name: true, quantity: true, unit: true, lineCents: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 30,
      });

      return NextResponse.json({
        ok: true,
        module: "fornecedores",
        orders: orders.map((o) => ({
          id: o.id,
          supplierName: o.supplierTenant.tradeName || o.supplierTenant.name,
          status: o.status,
          totalCents: o.totalCents,
          fulfillment: o.fulfillment,
          pickupCode: o.pickupCode,
          createdAt: o.createdAt.toISOString(),
          itemsCount: o.items.length,
        })),
      });
    },

    documentacao: async () => {
      if (!canAccess(access, "docs")) return deny();
      const [pops, docs] = await Promise.all([
        prisma.salonPop.findMany({
          where: { tenantId, active: true },
          orderBy: { title: "asc" },
          take: 40,
        }),
        prisma.salonDocument.findMany({
          where: { tenantId },
          orderBy: { updatedAt: "desc" },
          take: 40,
        }),
      ]);

      return NextResponse.json({
        ok: true,
        module: "documentacao",
        pops: pops.map((p) => ({
          id: p.id,
          title: p.title,
          slug: p.slug,
          responsible: p.responsible,
          frequency: p.frequency,
          products: p.products,
          notes: p.notes,
        })),
        documents: docs.map((d) => ({
          id: d.id,
          title: d.title,
          kind: d.kind,
          issuer: d.issuer,
          expiresAt: d.expiresAt?.toISOString() ?? null,
          fileName: d.fileName,
        })),
      });
    },

    suporte: async () => {
      if (!canAccess(access, "support")) return deny();
      const tickets = await prisma.supportTicket.findMany({
        where: { tenantId },
        include: {
          messages: { orderBy: { createdAt: "asc" }, take: 30 },
        },
        orderBy: { lastMessageAt: "desc" },
        take: 25,
      });

      return NextResponse.json({
        ok: true,
        module: "suporte",
        tickets: tickets.map((t) => ({
          id: t.id,
          number: t.number,
          subject: t.subject,
          category: t.category,
          priority: t.priority,
          status: t.status,
          unreadSalon: t.unreadSalon,
          lastMessageAt: t.lastMessageAt.toISOString(),
          messages: t.messages.map((m) => ({
            id: m.id,
            side: m.side,
            body: m.body,
            createdAt: m.createdAt.toISOString(),
          })),
        })),
      });
    },

    configuracoes: async () => {
      if (!canAccess(access, "settings")) return deny();
      const t = await prisma.tenant.findUnique({ where: { id: tenantId } });
      if (!t) return NextResponse.json({ error: "Salão não encontrado." }, { status: 404 });
      return NextResponse.json({
        ok: true,
        module: "configuracoes",
        canEdit: canAccess(access, "settings", "edit"),
        settings: {
          name: t.name,
          tradeName: t.tradeName || "",
          phone: t.phone || "",
          email: t.email || "",
          address: t.address || "",
          city: t.city || "",
          openTime: t.openTime,
          closeTime: t.closeTime,
          reminderHours: t.reminderHours,
          cashbackEnabled: t.cashbackEnabled,
          cashbackEarnPct: t.cashbackEarnPct,
          cashbackMaxRedeemPct: t.cashbackMaxRedeemPct,
          cashbackExpireDays: t.cashbackExpireDays,
        },
      });
    },
  };

  return loaders[modName]();
}
