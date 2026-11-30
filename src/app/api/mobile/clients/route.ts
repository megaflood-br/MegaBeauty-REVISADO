import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import {
  authenticateMobileRequest,
  loadMobileClientInsights,
} from "@/lib/mobile-api-server";
import { canAccess, shouldHidePhones } from "@/lib/permissions";
import { normalizePhone, redactPhone } from "@/lib/utils";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const auth = await authenticateMobileRequest(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  if (!canAccess(auth.access, "clients")) {
    return NextResponse.json({ error: "Sem permissão para acessar clientes." }, { status: 403 });
  }

  const url = new URL(request.url);
  const clientId = url.searchParams.get("id")?.trim() || "";
  if (!clientId) {
    return NextResponse.json({ error: "Informe o ID da cliente." }, { status: 400 });
  }

  const hidePhones = shouldHidePhones(auth.access);
  const client = await prisma.client.findFirst({
    where: { id: clientId, tenantId: auth.tenant.id },
  });
  if (!client) {
    return NextResponse.json({ error: "Cliente não encontrada." }, { status: 404 });
  }

  const insights = await loadMobileClientInsights(auth.tenant.id, client.id);

  return NextResponse.json({
    ok: true,
    client: {
      id: client.id,
      name: client.name,
      phone: redactPhone(client.phone, hidePhones),
      email: client.email,
      instagram: client.instagram,
      district: client.district,
      city: client.city,
      tags: client.tags,
      notes: client.notes,
      creditCents: client.creditCents,
      cashbackCents: client.cashbackCents,
    },
    insights,
  });
}

export async function POST(request: Request) {
  const auth = await authenticateMobileRequest(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  if (!canAccess(auth.access, "clients", "create")) {
    return NextResponse.json({ error: "Sem permissão para cadastrar cliente." }, { status: 403 });
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Corpo da requisição inválido." }, { status: 400 });
  }

  const body = (rawBody ?? {}) as Record<string, unknown>;
  const name = String(body.name ?? "").trim();
  const phone = normalizePhone(String(body.phone ?? ""));
  const email = String(body.email ?? "").trim() || null;
  const district = String(body.district ?? "").trim() || null;
  const notes = String(body.notes ?? "").trim() || null;

  if (!name || !phone) {
    return NextResponse.json({ error: "Nome e telefone são obrigatórios." }, { status: 400 });
  }

  const existing = await prisma.client.findFirst({
    where: { tenantId: auth.tenant.id, phone },
    select: { id: true },
  });
  if (existing) {
    return NextResponse.json({ error: "Já existe uma cliente cadastrada com este telefone." }, { status: 409 });
  }

  const created = await prisma.client.create({
    data: {
      tenantId: auth.tenant.id,
      name,
      phone,
      email,
      district,
      notes,
      source: "app-celular",
    },
  });

  revalidatePath("/clientes");
  revalidatePath("/app");

  return NextResponse.json(
    {
      ok: true,
      client: {
        id: created.id,
        name: created.name,
        phone: redactPhone(created.phone, shouldHidePhones(auth.access)),
        email: created.email,
        district: created.district,
        city: created.city,
        tags: created.tags,
        notes: created.notes,
        imageUrl: created.imageUrl,
        creditCents: created.creditCents,
        cashbackCents: created.cashbackCents,
        closedComandasCount: 0,
        totalSpentCents: 0,
        isTopClient: false,
        vipLabel: null,
      },
    },
    { status: 201 },
  );
}
