import { prisma } from "@/lib/db";
import { requireTenant } from "@/lib/tenant";
import { calendarDate, shiftCalendarDate } from "@/lib/dates";
import {
  averageTicket,
  buildDashboardMetrics,
  buildLast7DaysRevenue,
  buildProfessionalOfTheDay,
  buildTodayOverview,
  defaultDashboardRange,
  movementEventParts,
  previousPeriod,
  rangeBounds,
} from "@/lib/dashboard";
import { DashboardBoard, type DashboardQuickLink } from "@/components/painel/dashboard-board";
import { LowStockAlert, SalonCityHint, SupplierDealStrip } from "@/components/avisos/salon-alerts";
import { DashboardSetupBanner } from "@/components/onboarding/dashboard-setup-banner";
import { loadSalonNotices } from "@/lib/salon-notices";
import { loadEffectiveSalonModules } from "@/lib/platform-modules-server";
import {
  canAccess,
  canViewAllAgenda,
  canViewAllCommissions,
  PERMISSION_MODULES,
  resolveDashboardWidgets,
} from "@/lib/permissions";

function parseRange(fromRaw?: string, toRaw?: string) {
  const fallback = defaultDashboardRange();
  const from = fromRaw && /^\d{4}-\d{2}-\d{2}$/.test(fromRaw) ? fromRaw : fallback.from;
  const to = toRaw && /^\d{4}-\d{2}-\d{2}$/.test(toRaw) ? toRaw : fallback.to;
  return from <= to ? { from, to } : { from: to, to: from };
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  const { session, tenant, access } = await requireTenant();
  const widgets = resolveDashboardWidgets(access);
  const canViewAllPros = canViewAllAgenda(access);
  const canViewAllComms = canViewAllCommissions(access);
  const ownProfFilter = !canViewAllPros && access.professionalId ? { professionalId: access.professionalId } : {};

  const params = await searchParams;
  const { from, to } = parseRange(params.from, params.to);
  const now = new Date();
  const last24hStart = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const today = calendarDate(now);
  const current = rangeBounds(from, to);
  const previous = previousPeriod(from, to);
  const prevRange = rangeBounds(previous.from, previous.to);
  const todayRange = rangeBounds(today, today);
  const last7Range = rangeBounds(shiftCalendarDate(today, -6), today);
  const prev7Range = rangeBounds(shiftCalendarDate(today, -13), shiftCalendarDate(today, -7));

  const modules = await loadEffectiveSalonModules(tenant.plan);

  const [
    income,
    prevIncome,
    todayIncome,
    last7Income,
    prev7Income,
    appointments,
    prevAppointments,
    comandas,
    prevComandas,
    todayAppointments,
    todayOpenComandas,
    last24hAppointments,
    last24hCommissions,
    unreadChatsCount,
  ] = await Promise.all([
    widgets.revenue
      ? prisma.transaction.findMany({
          where: { tenantId: session.tenantId, type: "INCOME", occurredAt: { gte: current.start, lt: current.end } },
          select: { amountCents: true, occurredAt: true },
        })
      : Promise.resolve([]),
    widgets.revenue
      ? prisma.transaction.aggregate({
          where: { tenantId: session.tenantId, type: "INCOME", occurredAt: { gte: prevRange.start, lt: prevRange.end } },
          _sum: { amountCents: true },
        })
      : Promise.resolve({ _sum: { amountCents: 0 } }),
    widgets.revenue
      ? prisma.transaction.aggregate({
          where: { tenantId: session.tenantId, type: "INCOME", occurredAt: { gte: todayRange.start, lt: todayRange.end } },
          _sum: { amountCents: true },
        })
      : Promise.resolve({ _sum: { amountCents: 0 } }),
    widgets.revenue
      ? prisma.transaction.findMany({
          where: { tenantId: session.tenantId, type: "INCOME", occurredAt: { gte: last7Range.start, lt: last7Range.end } },
          select: { amountCents: true, occurredAt: true },
        })
      : Promise.resolve([]),
    widgets.revenue
      ? prisma.transaction.aggregate({
          where: { tenantId: session.tenantId, type: "INCOME", occurredAt: { gte: prev7Range.start, lt: prev7Range.end } },
          _sum: { amountCents: true },
        })
      : Promise.resolve({ _sum: { amountCents: 0 } }),
    widgets.attendances
      ? prisma.appointment.findMany({
          where: { tenantId: session.tenantId, startAt: { gte: current.start, lt: current.end }, ...ownProfFilter },
          include: { professional: true, items: true },
        })
      : Promise.resolve([]),
    widgets.attendances
      ? prisma.appointment.count({
          where: { tenantId: session.tenantId, startAt: { gte: prevRange.start, lt: prevRange.end }, ...ownProfFilter },
        })
      : Promise.resolve(0),
    widgets.openComandas || widgets.revenue
      ? prisma.comanda.findMany({
          where: { tenantId: session.tenantId, occurredAt: { gte: current.start, lt: current.end } },
          select: { status: true, occurredAt: true, appointmentId: true },
        })
      : Promise.resolve([]),
    widgets.openComandas || widgets.revenue
      ? prisma.comanda.findMany({
          where: { tenantId: session.tenantId, occurredAt: { gte: prevRange.start, lt: prevRange.end } },
          select: { status: true },
        })
      : Promise.resolve([]),
    widgets.attendances || widgets.revenue
      ? prisma.appointment.findMany({
          where: {
            tenantId: session.tenantId,
            startAt: { gte: todayRange.start, lt: todayRange.end },
            ...(widgets.revenue ? {} : ownProfFilter),
          },
          select: {
            status: true,
            comanda: { select: { id: true } },
            items: { select: { priceCents: true } },
          },
        })
      : Promise.resolve([]),
    widgets.openComandas || widgets.revenue
      ? prisma.comanda.findMany({
          where: {
            tenantId: session.tenantId,
            status: "OPEN",
            occurredAt: { gte: todayRange.start, lt: todayRange.end },
          },
          select: {
            discountCents: true,
            creditCents: true,
            cashbackCents: true,
            items: { select: { quantity: true, priceCents: true, discountCents: true } },
          },
        })
      : Promise.resolve([]),
    widgets.attendances && canViewAllPros
      ? prisma.appointment.findMany({
          where: {
            tenantId: session.tenantId,
            startAt: { gte: last24hStart, lte: now },
            status: { notIn: ["CANCELLED", "NO_SHOW"] },
          },
          select: {
            professional: { select: { id: true, name: true, specialty: true, color: true } },
            items: {
              select: {
                priceCents: true,
                professional: { select: { id: true, name: true, specialty: true, color: true } },
              },
            },
          },
        })
      : Promise.resolve([]),
    widgets.attendances && canViewAllPros && (widgets.revenue || canViewAllComms)
      ? prisma.commission.findMany({
          where: {
            tenantId: session.tenantId,
            createdAt: { gte: last24hStart, lte: now },
          },
          select: {
            amountCents: true,
            professional: { select: { id: true, name: true, specialty: true, color: true } },
          },
        })
      : Promise.resolve([]),
    widgets.unreadChats && modules.atendimento
      ? prisma.conversation.count({
          where: { tenantId: session.tenantId, unread: { gt: 0 } },
        })
      : Promise.resolve(0),
  ]);

  const showSuppliers = modules.suppliers && canAccess(access, "suppliers");
  const notices = widgets.stockAlerts
    ? await loadSalonNotices(session.tenantId, tenant.city, {
        includeSuppliers: showSuppliers,
      })
    : { city: "", restock: [], deals: [] };

  const worked = (status: string) => !["CANCELLED", "NO_SHOW", "PENDING", "AI_BOOKED"].includes(status);
  const attendances = appointments.filter((a) => worked(a.status)).flatMap((a) =>
    a.items.map((item) => ({
      date: calendarDate(a.startAt),
      professionalId: a.professionalId,
      professionalName: a.professional.name,
      priceCents: item.priceCents,
    })),
  );
  const prevWorked = widgets.attendances
    ? await prisma.appointment.findMany({
        where: {
          tenantId: session.tenantId,
          startAt: { gte: prevRange.start, lt: prevRange.end },
          status: { notIn: ["CANCELLED", "NO_SHOW", "PENDING", "AI_BOOKED"] },
          ...ownProfFilter,
        },
        include: { items: true },
      })
    : [];
  const prevAttendances = prevWorked.flatMap((a) => a.items);
  const prevIncomeCents = prevIncome._sum.amountCents ?? 0;
  const prevClosed = prevComandas.filter((c) => c.status === "CLOSED").length;
  const todayIncomeCents = todayIncome._sum.amountCents ?? 0;

  const movement = [
    ...appointments
      .filter((row) => !["CANCELLED", "NO_SHOW"].includes(row.status))
      .map((row) => movementEventParts(row.startAt)),
    ...(widgets.openComandas
      ? comandas
          .filter((row) => row.status !== "CANCELLED" && !row.appointmentId)
          .map((row) => movementEventParts(row.occurredAt))
      : []),
  ];

  const metrics = buildDashboardMetrics({
    from,
    to,
    today,
    income: income.map((row) => ({ date: calendarDate(row.occurredAt), amountCents: row.amountCents })),
    prevIncomeCents,
    todayIncomeCents,
    appointments: appointments.map((row) => ({ date: calendarDate(row.startAt), status: row.status })),
    prevAppointmentCount: prevAppointments,
    comandas: comandas.map((row) => ({ date: calendarDate(row.occurredAt), status: row.status })),
    prevComandaCount: prevComandas.length,
    attendances,
    prevAttendanceCount: prevAttendances.length,
    prevTicketCents: averageTicket(prevIncomeCents, prevClosed || prevAttendances.length),
    movement,
    openTime: tenant.openTime,
    closeTime: tenant.closeTime,
  });

  const todayOverview = buildTodayOverview({
    today,
    todayIncomeCents,
    appointments: todayAppointments.map((appt) => ({
      status: appt.status,
      hasComanda: Boolean(appt.comanda),
      items: appt.items,
    })),
    openComandas: todayOpenComandas,
  });

  const last7DaysRevenue = buildLast7DaysRevenue({
    today,
    income: last7Income.map((row) => ({ date: calendarDate(row.occurredAt), amountCents: row.amountCents })),
    prevTotalCents: prev7Income._sum.amountCents ?? 0,
  });

  const last24hAttendanceRows = last24hAppointments.flatMap((appt) => {
    if (appt.items.length === 0) {
      return [
        {
          professionalId: appt.professional.id,
          name: appt.professional.name,
          specialty: appt.professional.specialty,
          color: appt.professional.color,
          priceCents: 0,
        },
      ];
    }
    return appt.items.map((item) => {
      const prof = item.professional ?? appt.professional;
      return {
        professionalId: prof.id,
        name: prof.name,
        specialty: prof.specialty,
        color: prof.color,
        priceCents: item.priceCents,
      };
    });
  });

  const professionalOfTheDay = buildProfessionalOfTheDay({
    attendances: last24hAttendanceRows,
    commissions: last24hCommissions.map((row) => ({
      professionalId: row.professional.id,
      name: row.professional.name,
      specialty: row.professional.specialty,
      color: row.professional.color,
      amountCents: row.amountCents,
    })),
  });

  const quickLinks: DashboardQuickLink[] = PERMISSION_MODULES.filter((mod) => {
    if (mod.id === "dashboard") return false;
    if (!canAccess(access, mod.id)) return false;
    if (mod.id === "atendimento" && !modules.atendimento) return false;
    if (mod.id === "receptionist" && !modules.virtualReceptionist) return false;
    if (mod.id === "anamnesis" && !modules.anamnesis) return false;
    if (mod.id === "docs" && !modules.documentation) return false;
    if (mod.id === "checklists" && !modules.checklists) return false;
    if (mod.id === "goals" && !modules.goals) return false;
    if (mod.id === "invoices" && !modules.fiscalInvoices) return false;
    if (mod.id === "promotions" && !modules.promotions) return false;
    if (mod.id === "suppliers" && !modules.suppliers) return false;
    if (mod.id === "marketing" && !modules.marketing) return false;
    return true;
  })
    .slice(0, 6)
    .map((mod) => ({
      href: mod.href,
      label: mod.label,
      description: mod.description,
    }));

  const showSetupBanner = access.isAdmin || canAccess(access, "settings");
  const hasAlerts = showSetupBanner || widgets.stockAlerts;

  return (
    <DashboardBoard
      userName={session.name}
      metrics={metrics}
      todayOverview={todayOverview}
      last7DaysRevenue={last7DaysRevenue}
      professionalOfTheDay={professionalOfTheDay}
      widgets={widgets}
      unreadChatsCount={unreadChatsCount}
      canViewAgenda={canAccess(access, "agenda")}
      canViewComandas={canAccess(access, "comandas")}
      canViewFinance={canAccess(access, "finance")}
      canViewChat={canAccess(access, "atendimento") && modules.atendimento}
      canViewAllProfessionals={canViewAllPros}
      canViewAllCommissions={canViewAllComms}
      quickLinks={quickLinks}
      alerts={
        hasAlerts ? (
          <div className="space-y-4">
            {showSetupBanner ? <DashboardSetupBanner /> : null}
            {widgets.stockAlerts && showSuppliers ? <SalonCityHint city={notices.city} /> : null}
            {widgets.stockAlerts ? (
              <LowStockAlert items={notices.restock} always showSuppliers={showSuppliers} />
            ) : null}
            {widgets.stockAlerts && showSuppliers ? (
              <SupplierDealStrip deals={notices.deals} always salonCity={notices.city} />
            ) : null}
          </div>
        ) : null
      }
    />
  );
}
