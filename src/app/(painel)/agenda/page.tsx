import { ensureAppointmentComandaColumn, prisma } from "@/lib/db";
import { requireTenant } from "@/lib/tenant";
import { calendarDate, parseDateParam, rangeOfCalendarDate } from "@/lib/dates";
import { resolveLinkedComanda } from "@/lib/comandas";
import { AgendaBoard } from "@/components/agenda/board";
import type {
  AgendaAppointment,
  AgendaClient,
  AgendaScheduleBlock,
  PendingOnlineRequest,
} from "@/components/agenda/types";
import type { AppointmentStatus } from "@/lib/constants";
import { canAccess, canBlockAgendaSlots, canViewAllAgenda, shouldHidePhones } from "@/lib/permissions";
import { redactPhone } from "@/lib/utils";
import { isClientPackageExpired } from "@/lib/packages-shared";
import { loadEffectiveSalonModules } from "@/lib/platform-modules-server";
import { appointmentPin, whatsappPhoneCandidates } from "@/lib/whatsapp-campaigns";
import { parseAgendaColorsConfig } from "@/lib/agenda-colors";

export default async function AgendaPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  await ensureAppointmentComandaColumn();
  const { session, tenant, access } = await requireTenant();
  const params = await searchParams;
  const date = parseDateParam(typeof params.date === "string" ? params.date : null);
  const { start, end } = rangeOfCalendarDate(date);
  const todayStart = rangeOfCalendarDate(calendarDate()).start;
  const hidePhones = shouldHidePhones(access);
  const ownOnly = !canViewAllAgenda(access);
  const scopedProfessionalId = ownOnly ? access.professionalId ?? "__none__" : null;
  const professionalFilter = scopedProfessionalId ? { professionalId: scopedProfessionalId } : {};

  const [modules, professionals, appointments, scheduleBlocks, clients, services, pendingOnlineRows] = await Promise.all([
    loadEffectiveSalonModules(tenant.plan),
    prisma.professional.findMany({
      where: {
        tenantId: session.tenantId,
        active: true,
        generateAgenda: true,
        ...(scopedProfessionalId ? { id: scopedProfessionalId } : {}),
      },
      include: {
        serviceLinks: { select: { serviceId: true } },
      },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    }),
    prisma.appointment.findMany({
      where: {
        tenantId: session.tenantId,
        startAt: { gte: start, lt: end },
        ...(scopedProfessionalId
          ? {
              OR: [
                { professionalId: scopedProfessionalId },
                { items: { some: { professionalId: scopedProfessionalId } } },
              ],
            }
          : {}),
      },
      include: {
        client: true,
        items: { include: { service: true } },
        comanda: { select: { id: true, status: true } },
        groupedComanda: { select: { id: true, status: true } },
      },
      orderBy: { startAt: "asc" },
    }),
    prisma.scheduleBlock.findMany({
      where: { tenantId: session.tenantId, startAt: { lt: end }, endAt: { gt: start }, ...professionalFilter },
      orderBy: { startAt: "asc" },
    }),
    prisma.client.findMany({
      where: { tenantId: session.tenantId },
      orderBy: { name: "asc" },
      include: {
        packages: {
          where: { status: "ACTIVE", remaining: { gt: 0 } },
          include: {
            package: true,
            items: { where: { remainingQty: { gt: 0 } } },
          },
        },
        comandas: { where: { status: "OPEN" }, select: { id: true } },
      },
    }),
    prisma.service.findMany({
      where: { tenantId: session.tenantId, active: true },
      include: { category: { select: { id: true, name: true, sortOrder: true } } },
      orderBy: { name: "asc" },
    }),
    prisma.appointment.findMany({
      where: {
        tenantId: session.tenantId,
        source: "online",
        status: "PENDING",
        startAt: { gte: todayStart },
        ...professionalFilter,
      },
      include: {
        client: { select: { id: true, name: true, phone: true } },
        professional: { select: { name: true } },
        items: { include: { service: { select: { name: true } } }, orderBy: { startAt: "asc" } },
      },
      orderBy: { startAt: "asc" },
      take: 25,
    }),
  ]);

  const pendingPhoneCandidates = Array.from(
    new Set(pendingOnlineRows.flatMap((row) => whatsappPhoneCandidates(row.client.phone))),
  );
  const inboundConversations = pendingPhoneCandidates.length
    ? await prisma.conversation.findMany({
        where: {
          tenantId: session.tenantId,
          phone: { in: pendingPhoneCandidates },
          messages: { some: { direction: "IN" } },
        },
        select: { phone: true },
      })
    : [];
  const inboundPhoneSet = new Set(inboundConversations.map((c) => c.phone));

  const pendingOnlineRequests: PendingOnlineRequest[] = pendingOnlineRows.map((row) => {
    const candidates = whatsappPhoneCandidates(row.client.phone);
    return {
      id: row.id,
      protocolCode: appointmentPin(row.id),
      date: calendarDate(row.startAt),
      startAt: row.startAt.toISOString(),
      endAt: row.endAt.toISOString(),
      clientName: row.client.name,
      clientPhone: redactPhone(row.client.phone, hidePhones),
      professionalName: row.professional.name,
      serviceNames: row.items.map((item) => item.service.name),
      notes: row.notes,
      whatsappInitiated: candidates.some((phone) => inboundPhoneSet.has(phone)),
    };
  });

  const mappedClients: AgendaClient[] = clients.map((c) => ({
    id: c.id,
    name: c.name,
    phone: redactPhone(c.phone, hidePhones),
    birthDate: c.birthDate?.toISOString() ?? null,
    creditCents: c.creditCents,
    cashbackCents: c.cashbackCents,
    openComandas: c.comandas.length,
    packages: c.packages
      .filter((p) => !isClientPackageExpired(p.expiresAt))
      .flatMap((p) => {
        if (p.items.length > 0) {
          return p.items.map((item) => ({
            name: `${item.description}${p.number ? ` (#${p.number})` : ""}`,
            remaining: item.remainingQty,
            priceCents: item.unitPriceCents,
          }));
        }
        return [
          {
            name: p.name || p.package?.name || `Pacote${p.number ? ` #${p.number}` : ""}`,
            remaining: p.remaining,
            priceCents: p.totalCents || p.package?.priceCents || 0,
          },
        ];
      }),
  }));

  const mapped: AgendaAppointment[] = appointments.map((a) => {
    const linkedComanda = resolveLinkedComanda(a);
    return {
      id: a.id,
      startAt: a.startAt.toISOString(),
      endAt: a.endAt.toISOString(),
      status: a.status as AppointmentStatus,
      colorId: a.colorId ?? null,
      source: a.source,
      notes: a.notes,
      professionalId: a.professionalId,
      comandaId: linkedComanda?.id ?? null,
      comandaStatus: linkedComanda?.status ?? null,
      client: { id: a.client.id, name: a.client.name, phone: redactPhone(a.client.phone, hidePhones) },
      items: a.items.map((item) => ({
        serviceId: item.serviceId,
        professionalId: item.professionalId,
        startAt: item.startAt?.toISOString() ?? null,
        durationMin: item.durationMin,
        priceCents: item.priceCents,
        service: { name: item.service.name, color: item.service.color },
      })),
    };
  });

  const mappedBlocks: AgendaScheduleBlock[] = scheduleBlocks.map((b) => ({
    id: b.id,
    professionalId: b.professionalId,
    startAt: b.startAt.toISOString(),
    endAt: b.endAt.toISOString(),
    reason: b.reason,
  }));

  return (
    <AgendaBoard
      date={date}
      bookingSlug={tenant.slug}
      openTime={tenant.openTime}
      closeTime={tenant.closeTime}
      salonWorkDays={tenant.workDays}
      slotMinutes={tenant.slotMinutes}
      professionals={professionals.map((p) => ({
        id: p.id,
        name: p.name,
        color: p.color,
        specialty: p.specialty,
        workStart: p.workStart,
        workEnd: p.workEnd,
        workDays: p.workDays,
        serviceIds: p.serviceLinks.map((link) => link.serviceId),
      }))}
      appointments={mapped}
      pendingOnlineRequests={pendingOnlineRequests}
      blocks={modules.agendaBlocks ? mappedBlocks : []}
      clients={mappedClients}
      services={services.map((s) => ({
        id: s.id,
        name: s.name,
        durationMin: s.durationMin,
        priceCents: s.priceCents,
        categoryId: s.category?.id ?? null,
        categoryName: s.category?.name ?? null,
        categorySortOrder: s.category?.sortOrder ?? null,
      }))}
      canCreate={canAccess(access, "agenda", "create")}
      canEdit={canAccess(access, "agenda", "edit")}
      canRemove={canAccess(access, "agenda", "remove")}
      canBlockSlots={canBlockAgendaSlots(access) && modules.agendaBlocks}
      canManageColors={canAccess(access, "settings", "edit") || canAccess(access, "agenda", "edit")}
      canManageTeam={canAccess(access, "team")}
      canManageServices={canAccess(access, "services")}
      canViewAll={canViewAllAgenda(access)}
      canCreateComanda={canAccess(access, "comandas", "create")}
      canViewComanda={canAccess(access, "comandas")}
      hidePhones={hidePhones}
      agendaColors={parseAgendaColorsConfig(tenant.agendaColorsJson)}
    />
  );
}
