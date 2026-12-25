"use server";

import { revalidatePath } from "next/cache";
import { ensureSeoAndMarketingWhatsAppColumns, prisma } from "@/lib/db";
import { requireTenant } from "@/lib/tenant";
import { canAccess } from "@/lib/permissions";
import { parseBRLToCents } from "@/lib/money";
import { roundStockQty } from "@/lib/stock";
import { parseServiceKnowledge, serializeServiceKnowledge } from "@/lib/service-knowledge";

export async function upsertService(formData: FormData) {
  const { session, access } = await requireTenant();
  await ensureSeoAndMarketingWhatsAppColumns();
  const id = String(formData.get("id") ?? "");
  if (!canAccess(access, "services", id ? "edit" : "create")) {
    return { error: "Você não tem permissão para alterar serviços." };
  }
  const name = String(formData.get("name") ?? "").trim();
  const durationMin = Number(formData.get("durationMin") ?? 15);
  const safeDuration = Number.isFinite(durationMin) && durationMin > 0 ? durationMin : 15;
  const priceCents = parseBRLToCents(String(formData.get("price") ?? "0"));
  const extraCostCents = parseBRLToCents(String(formData.get("extraCost") ?? "0"));
  const categoryId = String(formData.get("categoryId") ?? "") || null;
  const toNullableInt = (raw: FormDataEntryValue | null) => {
    const text = String(raw ?? "")
      .replace("%", "")
      .replace("R$", "")
      .replace(/\s/g, "")
      .replace(",", ".")
      .trim();
    if (!text) return null;
    const value = Number(text);
    return Number.isFinite(value) ? Math.round(value) : null;
  };
  const commissionPct = toNullableInt(formData.get("commissionPct"));
  const cashbackPct = toNullableInt(formData.get("cashbackPct"));
  const returnRaw = Number(formData.get("returnAfterDays") ?? "");
  const returnAfterDays = Number.isFinite(returnRaw) && returnRaw > 0 ? returnRaw : null;
  const description = String(formData.get("description") ?? "").trim() || null;
  const aftercare = String(formData.get("aftercare") ?? "").trim() || null;
  const priceType = String(formData.get("priceType") ?? "fixed") === "from" ? "from" : "fixed";
  const color = String(formData.get("color") ?? "#6366F1");
  const imageUrl = String(formData.get("imageUrl") ?? "").trim() || null;
  const active = String(formData.get("active") ?? "") !== "0";
  const onlineBooking = String(formData.get("onlineBooking") ?? "") !== "0";
  const favorite = String(formData.get("favorite") ?? "") === "1";

  if (!name) return { error: "Nome do serviço é obrigatório." };
  if (imageUrl && imageUrl.length > 400_000) {
    return { error: "Imagem muito grande. Use uma foto menor." };
  }

  const shouldSyncConsumedProducts =
    formData.get("hasConsumedProducts") === "1" || formData.has("consumedProductId");
  const productIds = formData.getAll("consumedProductId").map((v) => String(v).trim());
  const productQtys = formData.getAll("consumedQty").map(String);
  const productQtyById = new Map<string, number>();
  for (let index = 0; index < productIds.length; index++) {
    const productId = productIds[index];
    if (!productId) continue;
    const parsed = Number(String(productQtys[index] ?? "1").replace(",", "."));
    productQtyById.set(productId, Number.isFinite(parsed) && parsed > 0 ? roundStockQty(parsed) : 1);
  }
  const validProductIds = productQtyById.size
    ? new Set(
        (
          await prisma.product.findMany({
            where: { tenantId: session.tenantId, id: { in: [...productQtyById.keys()] } },
            select: { id: true },
          })
        ).map((p) => p.id),
      )
    : new Set<string>();
  const products = [...productQtyById.entries()]
    .filter(([productId]) => validProductIds.has(productId))
    .map(([productId, quantity]) => ({ productId, quantity }));

  const hasAiKnowledge = formData.has("aiKnowledgeJson");
  const aiKnowledgeJson = hasAiKnowledge
    ? serializeServiceKnowledge(parseServiceKnowledge(String(formData.get("aiKnowledgeJson") ?? "")))
    : undefined;

  const data = {
    name,
    durationMin: safeDuration,
    priceCents,
    extraCostCents,
    categoryId,
    commissionPct,
    cashbackPct,
    description,
    aftercare,
    returnAfterDays,
    priceType,
    color,
    imageUrl,
    active,
    onlineBooking,
    favorite,
    ...(aiKnowledgeJson !== undefined ? { aiKnowledgeJson } : {}),
    fiscalCode: String(formData.get("fiscalCode") ?? "").trim() || null,
    issPct: toNullableInt(formData.get("issPct")),
  };

  try {
    if (id) {
      const existing = await prisma.service.findFirst({ where: { id, tenantId: session.tenantId } });
      if (!existing) return { error: "Serviço não encontrado." };
      await prisma.service.update({ where: { id }, data });
      if (shouldSyncConsumedProducts) {
        await prisma.serviceProduct.deleteMany({ where: { serviceId: id } });
        if (products.length) {
          await prisma.serviceProduct.createMany({
            data: products.map((row) => ({ serviceId: id, productId: row.productId, quantity: row.quantity })),
          });
        }
      }
    } else {
      const created = await prisma.service.create({
        data: { tenantId: session.tenantId, ...data },
      });
      if (products.length) {
        await prisma.serviceProduct.createMany({
          data: products.map((row) => ({ serviceId: created.id, productId: row.productId, quantity: row.quantity })),
        });
      }
    }
  } catch (err) {
    console.error("upsertService", err);
    return { error: "Não foi possível salvar o serviço. Confira os campos e tente de novo." };
  }
  revalidatePath("/servicos");
  revalidatePath("/recepcionista");
  revalidatePath("/estoque");
  revalidatePath("/agenda");
  revalidatePath("/comandas");
  revalidatePath("/comissoes");
  return { ok: true };
}

export async function saveServiceKnowledge(formData: FormData) {
  const { session, access } = await requireTenant();
  if (!canAccess(access, "services", "edit") && !canAccess(access, "receptionist", "edit")) {
    return { error: "Sem permissão para editar a base de conhecimento dos serviços." };
  }
  await ensureSeoAndMarketingWhatsAppColumns();

  const serviceId = String(formData.get("serviceId") ?? "").trim();
  if (!serviceId) return { error: "Serviço inválido." };

  const existing = await prisma.service.findFirst({
    where: { id: serviceId, tenantId: session.tenantId },
    select: { id: true },
  });
  if (!existing) return { error: "Serviço não encontrado." };

  const rawKnowledge = String(formData.get("aiKnowledgeJson") ?? "{}");
  const normalizedJson = serializeServiceKnowledge(parseServiceKnowledge(rawKnowledge));
  const aftercare = String(formData.get("aftercare") ?? "").trim().slice(0, 700) || null;

  try {
    await prisma.service.update({
      where: { id: existing.id },
      data: {
        aiKnowledgeJson: normalizedJson,
        aftercare,
      },
    });
  } catch (err) {
    console.error("saveServiceKnowledge", err);
    return { error: "Não foi possível salvar a ficha técnica do serviço." };
  }

  revalidatePath("/servicos");
  revalidatePath("/recepcionista");
  revalidatePath("/atendimento");
  return { ok: true as const };
}

export async function toggleService(id: string, active: boolean) {
  const { session } = await requireTenant();
  await prisma.service.updateMany({
    where: { id, tenantId: session.tenantId },
    data: { active },
  });
  revalidatePath("/servicos");
  return { ok: true };
}

export async function toggleServiceFavorite(id: string) {
  const { session } = await requireTenant();
  const service = await prisma.service.findFirst({
    where: { id, tenantId: session.tenantId },
    select: { favorite: true },
  });
  if (!service) return { error: "Serviço não encontrado." };
  await prisma.service.update({ where: { id }, data: { favorite: !service.favorite } });
  revalidatePath("/servicos");
  return { ok: true };
}

export async function deleteService(id: string) {
  const { session, access } = await requireTenant();
  if (!canAccess(access, "services", "remove")) {
    return { error: "Você não tem permissão para excluir serviços." };
  }

  const service = await prisma.service.findFirst({
    where: { id, tenantId: session.tenantId },
    select: { id: true, name: true },
  });
  if (!service) return { error: "Serviço não encontrado." };

  const appointmentCount = await prisma.appointmentItem.count({
    where: {
      serviceId: service.id,
      appointment: { tenantId: session.tenantId },
    },
  });
  if (appointmentCount > 0) {
    return {
      error: `Este serviço possui ${appointmentCount} agendamento${appointmentCount === 1 ? "" : "s"} no histórico e não pode ser excluído. Para ocultá-lo da agenda, desative o serviço na aba Configurações.`,
    };
  }

  try {
    await prisma.$transaction(async (tx) => {
      await tx.comandaItem.updateMany({
        where: { serviceId: service.id, comanda: { tenantId: session.tenantId } },
        data: { serviceId: null },
      });
      await tx.package.updateMany({
        where: { tenantId: session.tenantId, serviceId: service.id },
        data: { serviceId: null },
      });
      await tx.marketingCampaign.updateMany({
        where: { tenantId: session.tenantId, serviceId: service.id },
        data: { serviceId: null },
      });
      await tx.salonMarketingPost.updateMany({
        where: { tenantId: session.tenantId, serviceId: service.id },
        data: { serviceId: null },
      });
      await tx.service.delete({ where: { id: service.id } });
    });
  } catch (err) {
    console.error("deleteService", err);
    return { error: "Não foi possível excluir o serviço. Tente desativá-lo ou tente novamente." };
  }

  revalidatePath("/servicos");
  revalidatePath("/agenda");
  revalidatePath("/comandas");
  revalidatePath("/estoque");
  revalidatePath("/app");
  return { ok: true as const };
}
