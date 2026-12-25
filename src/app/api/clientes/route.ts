import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { loadAccess } from "@/lib/access";
import { canAccess, shouldHidePhones } from "@/lib/permissions";
import { prisma } from "@/lib/db";
import {
  listTenantClientTags,
  parseClientListParams,
  queryTenantClientsPage,
} from "@/lib/clients-list";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Faça login para continuar." }, { status: 401 });
  }
  const access = await loadAccess(session);
  if (!canAccess(access, "clients")) {
    return NextResponse.json({ error: "Sem permissão para visualizar clientes." }, { status: 403 });
  }
  const tenant = await prisma.tenant.findUnique({
    where: { id: session.tenantId },
    select: { id: true, status: true },
  });
  if (!tenant) {
    return NextResponse.json({ error: "Salão não encontrado." }, { status: 401 });
  }
  if (tenant.status === "SUSPENDED" && !session.impersonatorId) {
    return NextResponse.json({ error: "Este salão está suspenso." }, { status: 403 });
  }

  const url = new URL(request.url);
  const filters = parseClientListParams(url.searchParams);
  const includeTags = url.searchParams.get("includeTags") === "1";
  const hidePhones = shouldHidePhones(access);

  const [result, tags] = await Promise.all([
    queryTenantClientsPage({
      tenantId: session.tenantId,
      hidePhones,
      filters,
    }),
    includeTags ? listTenantClientTags(session.tenantId) : Promise.resolve(undefined),
  ]);

  return NextResponse.json(tags ? { ...result, tags } : result, {
    headers: { "cache-control": "no-store" },
  });
}
