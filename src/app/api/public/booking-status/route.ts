import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { STATUS_LABEL, type AppointmentStatus } from "@/lib/constants";
import { verifyBookingStatusToken } from "@/lib/public-booking";
import { withTenantContext } from "@/lib/tenant-context";
import { hasInboundWhatsAppChat } from "@/lib/whatsapp-send";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const slug = String(searchParams.get("slug") ?? "").trim();
  const appointmentId = String(searchParams.get("id") ?? "").trim();
  const token = String(searchParams.get("token") ?? "").trim();

  if (!slug || !appointmentId || !token) {
    return NextResponse.json({ error: "Parâmetros inválidos." }, { status: 400 });
  }

  const tenant = await prisma.tenant.findUnique({
    where: { slug },
    select: { id: true },
  });
  if (!tenant) {
    return NextResponse.json({ error: "Solicitação não encontrada." }, { status: 404 });
  }

  if (!verifyBookingStatusToken(appointmentId, tenant.id, token)) {
    return NextResponse.json({ error: "Token inválido." }, { status: 403 });
  }

  const result = await withTenantContext(tenant.id, async () => {
    const appointment = await prisma.appointment.findFirst({
      where: { id: appointmentId, tenantId: tenant.id },
      select: {
        id: true,
        status: true,
        updatedAt: true,
        client: { select: { phone: true } },
      },
    });
    if (!appointment) return null;

    const whatsappInitiated = appointment.client?.phone
      ? await hasInboundWhatsAppChat(tenant.id, appointment.client.phone)
      : false;

    return {
      status: appointment.status,
      statusLabel: STATUS_LABEL[appointment.status as AppointmentStatus] ?? appointment.status,
      whatsappInitiated,
      updatedAt: appointment.updatedAt.toISOString(),
    };
  });

  if (!result) {
    return NextResponse.json({ error: "Solicitação não encontrada." }, { status: 404 });
  }

  return NextResponse.json({ ok: true, ...result }, { headers: { "Cache-Control": "no-store" } });
}
