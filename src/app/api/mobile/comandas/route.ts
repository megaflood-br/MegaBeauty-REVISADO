import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { authenticateMobileRequest } from "@/lib/mobile-api-server";
import { canAccess } from "@/lib/permissions";
import { comandaTotal } from "@/lib/comandas";
import { calendarDate } from "@/lib/dates";
import { loadPromoRules } from "@/lib/promo-load";
import { applyCatalogPrice } from "@/lib/promotions";
import { parseBRLToCents } from "@/lib/money";
import { loadClientActivePackageBalances } from "@/lib/packages";
import { matchAvailablePackageItem } from "@/lib/packages-shared";
import { deleteComandaForTenant } from "@/lib/comanda-reversal";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const auth = await authenticateMobileRequest(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  if (!canAccess(auth.access, "comandas", "create")) {
    return NextResponse.json({ error: "Sem permissão para abrir comanda." }, { status: 403 });
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Corpo da requisição inválido." }, { status: 400 });
  }

  const body = (rawBody ?? {}) as Record<string, unknown>;
  const clientId = String(body.clientId ?? "").trim();
  const professionalId = String(body.professionalId ?? "").trim() || null;
  const serviceId = String(body.serviceId ?? "").trim() || null;
  const rawServicePrice = body.servicePrice !== undefined && body.servicePrice !== null ? String(body.servicePrice).trim() : "";
  const submittedServicePriceCents = rawServicePrice !== "" ? parseBRLToCents(rawServicePrice) : undefined;

  if (!clientId) {
    return NextResponse.json({ error: "Selecione uma cliente." }, { status: 400 });
  }

  const client = await prisma.client.findFirst({
    where: { id: clientId, tenantId: auth.tenant.id },
    select: { id: true, name: true },
  });
  if (!client) {
    return NextResponse.json({ error: "Cliente não encontrada." }, { status: 404 });
  }

  const last = await prisma.comanda.findFirst({
    where: { tenantId: auth.tenant.id },
    orderBy: { number: "desc" },
    select: { number: true },
  });
  const nextNum = (last?.number ?? 0) + 1;

  const initialItems: {
    type: string;
    serviceId: string;
    professionalId: string | null;
    clientPackageItemId: string | null;
    description: string;
    quantity: number;
    priceCents: number;
    durationMin: number;
  }[] = [];

  if (serviceId) {
    const [service, promos, balancesMap] = await Promise.all([
      prisma.service.findFirst({ where: { id: serviceId, tenantId: auth.tenant.id } }),
      loadPromoRules(auth.tenant.id),
      loadClientActivePackageBalances(auth.tenant.id, client.id),
    ]);
    if (service) {
      const balances = balancesMap[client.id] ?? [];
      const matched = matchAvailablePackageItem(balances, "SERVICE", service.id, 1, {});
      const priced = applyCatalogPrice(
        promos,
        calendarDate(),
        "SERVICE",
        service.id,
        service.priceCents,
        submittedServicePriceCents,
      );
      initialItems.push({
        type: "SERVICE",
        serviceId: service.id,
        professionalId,
        clientPackageItemId: matched?.id ?? null,
        description: matched ? service.name : priced.promoName ? `${service.name} (${priced.promoName})` : service.name,
        quantity: 1,
        priceCents: matched ? 0 : priced.priceCents,
        durationMin: service.durationMin,
      });
    }
  }

  const created = await prisma.comanda.create({
    data: {
      tenantId: auth.tenant.id,
      number: nextNum,
      clientId: client.id,
      professionalId,
      status: "OPEN",
      ...(initialItems.length ? { items: { create: initialItems } } : {}),
    },
    include: {
      client: { select: { id: true, name: true } },
      professional: { select: { id: true, name: true, nickname: true } },
      items: {
        include: { professional: { select: { name: true, nickname: true } } },
      },
    },
  });

  revalidatePath("/comandas");
  revalidatePath("/app");

  return NextResponse.json(
    {
      ok: true,
      comanda: {
        id: created.id,
        number: created.number,
        status: created.status,
        occurredAt: created.occurredAt.toISOString(),
        closedAt: null,
        clientId: created.clientId,
        clientName: created.client.name,
        professionalId: created.professionalId,
        professionalName: created.professional
          ? created.professional.nickname || created.professional.name
          : null,
        discountCents: created.discountCents,
        creditCents: created.creditCents,
        cashbackCents: created.cashbackCents,
        totalCents: Math.max(0, comandaTotal(created)),
        paymentMethod: created.paymentMethod,
        items: created.items.map((item) => ({
          id: item.id,
          type: item.type,
          description: item.description,
          quantity: item.quantity,
          priceCents: item.priceCents,
          discountCents: item.discountCents,
          professionalName: item.professional
            ? item.professional.nickname || item.professional.name
            : null,
        })),
      },
    },
    { status: 201 },
  );
}

export async function DELETE(request: Request) {
  const auth = await authenticateMobileRequest(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  if (!canAccess(auth.access, "comandas", "remove")) {
    return NextResponse.json({ error: "Sem permissão para excluir comandas." }, { status: 403 });
  }

  const url = new URL(request.url);
  let comandaId = String(url.searchParams.get("id") ?? "").trim();
  if (!comandaId) {
    try {
      const rawBody = (await request.json()) as Record<string, unknown> | null;
      comandaId = String(rawBody?.comandaId ?? rawBody?.id ?? "").trim();
    } catch {
      // ignore empty body
    }
  }
  if (!comandaId) {
    return NextResponse.json({ error: "Comanda inválida." }, { status: 400 });
  }

  const result = await deleteComandaForTenant(auth.tenant.id, comandaId);
  if ("error" in result) {
    const status = result.error === "Comanda não encontrada." ? 404 : 400;
    return NextResponse.json({ error: result.error }, { status });
  }

  revalidatePath("/comandas");
  revalidatePath(`/comandas/${result.id}`);
  revalidatePath(`/clientes/${result.clientId}`);
  revalidatePath("/app");
  revalidatePath("/agenda");
  revalidatePath("/dashboard");
  revalidatePath("/financeiro");
  revalidatePath("/comissoes");
  revalidatePath("/estoque");
  revalidatePath("/pacotes");
  revalidatePath("/notas");

  return NextResponse.json({ ok: true, id: result.id });
}
