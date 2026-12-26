import { notFound } from "next/navigation";
import { Clock, MapPin } from "lucide-react";
import { prisma } from "@/lib/db";
import { BookingWizard } from "@/components/booking-wizard";
import { loadPromoRules } from "@/lib/promo-load";
import { withTenantContext } from "@/lib/tenant-context";
import { PUBLIC_BOOKING_MAX_DAYS, publicBookingRange } from "@/lib/booking-availability";
import { resolveSalonWhatsAppDigits } from "@/lib/public-booking";
import { initials } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function PublicBookingPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const tenant = await prisma.tenant.findUnique({
    where: { slug },
    include: {
      services: {
        where: { active: true, onlineBooking: true },
        orderBy: [{ favorite: "desc" }, { name: "asc" }],
        include: { category: { select: { id: true, name: true, sortOrder: true } } },
      },
      professionals: {
        where: { active: true, generateAgenda: true },
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
        include: { serviceLinks: true },
      },
    },
  });
  if (!tenant) notFound();

  const horizon = publicBookingRange(undefined, PUBLIC_BOOKING_MAX_DAYS);

  const [promotions, busyAppointments, busyBlocks] = await withTenantContext(tenant.id, () =>
    Promise.all([
      loadPromoRules(tenant.id),
      prisma.appointment.findMany({
        where: {
          tenantId: tenant.id,
          status: { notIn: ["CANCELLED"] },
          startAt: { lt: horizon.end },
          endAt: { gt: horizon.start },
        },
        select: { professionalId: true, startAt: true, endAt: true },
      }),
      prisma.scheduleBlock.findMany({
        where: {
          tenantId: tenant.id,
          startAt: { lt: horizon.end },
          endAt: { gt: horizon.start },
        },
        select: { professionalId: true, startAt: true, endAt: true },
      }),
    ]),
  );

  const busy = [...busyAppointments, ...busyBlocks];
  const locationText = [tenant.address, tenant.city].filter(Boolean).join(" · ");
  const hasSalonWhatsApp = Boolean(resolveSalonWhatsAppDigits(tenant));

  return (
    <div className="min-h-screen bg-cream text-ink">
      <header className="border-b border-line bg-paper">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3.5">
            {tenant.logoUrl ? (
              <img
                src={tenant.logoUrl}
                alt={tenant.name}
                referrerPolicy="no-referrer"
                className="h-11 w-11 shrink-0 rounded-xl border border-line object-contain bg-white p-1"
              />
            ) : (
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-wine text-sm font-bold text-white">
                {initials(tenant.name)}
              </div>
            )}
            <div className="min-w-0">
              <h1 className="truncate font-display text-xl font-semibold tracking-tight text-ink sm:text-2xl">
                {tenant.name}
              </h1>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-ink-soft">
                <span>Agendamento online</span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <Clock size={12} />
                  {tenant.openTime} às {tenant.closeTime}
                </span>
                {locationText ? (
                  <>
                    <span aria-hidden="true" className="hidden sm:inline">·</span>
                    <span className="hidden items-center gap-1 sm:inline-flex">
                      <MapPin size={12} />
                      <span className="truncate max-w-[260px]">{locationText}</span>
                    </span>
                  </>
                ) : null}
              </div>
            </div>
          </div>
          <div className="hidden shrink-0 text-right text-xs text-ink-soft sm:block">
            <p className="font-medium text-ink">Confirmação pela recepção</p>
            <p className="mt-0.5">Escolha o serviço e veja os horários livres</p>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 pb-28 pt-6 sm:px-6 lg:pb-14 lg:pt-8">
        <BookingWizard
          slug={tenant.slug}
          salon={tenant.name}
          openTime={tenant.openTime}
          closeTime={tenant.closeTime}
          salonWorkDays={tenant.workDays}
          slotMinutes={tenant.slotMinutes}
          today={horizon.today}
          maxDays={PUBLIC_BOOKING_MAX_DAYS}
          hasSalonWhatsApp={hasSalonWhatsApp}
          promotions={promotions}
          services={tenant.services.map((svc) => ({
            id: svc.id,
            name: svc.name,
            description: svc.description,
            durationMin: svc.durationMin,
            priceCents: svc.priceCents,
            categoryName: svc.category?.name ?? null,
          }))}
          professionals={tenant.professionals.map((p) => ({
            id: p.id,
            name: p.name,
            specialty: p.specialty,
            color: p.color,
            workStart: p.workStart,
            workEnd: p.workEnd,
            workDays: p.workDays,
            serviceIds: p.serviceLinks.map((l) => l.serviceId),
          }))}
          busy={busy.map((b) => ({
            professionalId: b.professionalId,
            startAt: b.startAt.toISOString(),
            endAt: b.endAt.toISOString(),
          }))}
        />
      </main>
    </div>
  );
}
