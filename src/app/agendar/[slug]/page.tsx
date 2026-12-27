import { notFound } from "next/navigation";
import { getTenantBookingCover, prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { loadAccess } from "@/lib/access";
import { canAccess } from "@/lib/permissions";
import { BookingCoverHeader } from "@/components/booking-cover-header";
import { BookingWizard } from "@/components/booking-wizard";
import { loadPromoRules } from "@/lib/promo-load";
import { withTenantContext } from "@/lib/tenant-context";
import { PUBLIC_BOOKING_MAX_DAYS, publicBookingRange } from "@/lib/booking-availability";
import { resolveSalonWhatsAppDigits } from "@/lib/public-booking";
import { isSafeImageSrc } from "@/lib/product-photo";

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

  const [bookingCoverUrl, promotions, busyAppointments, busyBlocks, canEditCover] = await Promise.all([
    getTenantBookingCover(tenant.id),
    ...([
      withTenantContext(tenant.id, () => loadPromoRules(tenant.id)),
      withTenantContext(tenant.id, () =>
        prisma.appointment.findMany({
          where: {
            tenantId: tenant.id,
            status: { notIn: ["CANCELLED"] },
            startAt: { lt: horizon.end },
            endAt: { gt: horizon.start },
          },
          select: { professionalId: true, startAt: true, endAt: true },
        }),
      ),
      withTenantContext(tenant.id, () =>
        prisma.scheduleBlock.findMany({
          where: {
            tenantId: tenant.id,
            startAt: { lt: horizon.end },
            endAt: { gt: horizon.start },
          },
          select: { professionalId: true, startAt: true, endAt: true },
        }),
      ),
      (async () => {
        try {
          const session = await getSession();
          if (!session || session.tenantId !== tenant.id) return false;
          const access = await loadAccess(session);
          return canAccess(access, "settings", "edit");
        } catch {
          return false;
        }
      })(),
    ] as const),
  ]);

  const busy = [...busyAppointments, ...busyBlocks];
  const locationText = [tenant.address, tenant.city].filter(Boolean).join(" · ");
  const hasSalonWhatsApp = Boolean(resolveSalonWhatsAppDigits(tenant));

  return (
    <div className="min-h-screen bg-cream text-ink">
      <BookingCoverHeader
        salonName={tenant.name}
        logoUrl={isSafeImageSrc(tenant.logoUrl) ? tenant.logoUrl : null}
        initialCoverUrl={isSafeImageSrc(bookingCoverUrl) ? bookingCoverUrl : null}
        openTime={tenant.openTime}
        closeTime={tenant.closeTime}
        locationText={locationText}
        canEditCover={canEditCover}
      />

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
            imageUrl: isSafeImageSrc(svc.imageUrl) ? svc.imageUrl : null,
            color: svc.color,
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
