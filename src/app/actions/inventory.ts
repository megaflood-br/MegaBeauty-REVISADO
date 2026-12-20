"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireTenant } from "@/lib/tenant";
import { canAccess } from "@/lib/permissions";
import { formatStockNumber, nextStock, roundStockQty, stockUnitLabel, unitsToStockQty } from "@/lib/stock";
import { parseBRLToCents } from "@/lib/money";
import { zonedDateTime } from "@/lib/dates";

function toNullableInt(raw: FormDataEntryValue | null) {
  const text = String(raw ?? "")
    .replace("%", "")
    .replace("R$", "")
    .replace(/\s/g, "")
    .replace(",", ".")
    .trim();
  if (!text) return null;
  const value = Number(text);
  return Number.isFinite(value) ? Math.round(value) : null;
}

function toNumber(raw: FormDataEntryValue | null, fallback = 0) {
  const value = Number(String(raw ?? "").replace(",", "."));
  return Number.isFinite(value) ? value : fallback;
}

export async function upsertProduct(formData: FormData) {
  const { session } = await requireTenant();
  const id = String(formData.get("id") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  const sku = String(formData.get("sku") ?? "").trim() || null;
  const barcode = String(formData.get("barcode") ?? "").trim() || null;
  const brand = String(formData.get("brand") ?? "").trim() || null;
  const categoryId = String(formData.get("categoryId") ?? "") || null;
  const unit = ["ml", "g", "app"].includes(String(formData.get("unit") ?? "")) ? String(formData.get("unit")) : "un";
  const unitEquals = roundStockQty(Math.max(toNumber(formData.get("unitEquals"), 1), 0.01));
  const costCents = parseBRLToCents(String(formData.get("cost") ?? "0"));
  const saleCents = parseBRLToCents(String(formData.get("sale") ?? "0"));
  const professionalPriceCents = parseBRLToCents(String(formData.get("professionalPrice") ?? "0"));
  const extraCostCents = parseBRLToCents(String(formData.get("extraCost") ?? "0"));
  const commissionPct = toNullableInt(formData.get("commissionPct"));
  const cashbackPct = toNullableInt(formData.get("cashbackPct"));
  const returnRaw = Number(formData.get("returnAfterDays") ?? "");
  const returnAfterDays = Number.isFinite(returnRaw) && returnRaw > 0 ? returnRaw : null;
  const minStockRaw = toNumber(formData.get("minStock"), 2);
  const minStock = roundStockQty(minStockRaw > 0 ? minStockRaw : 2);
  const stockField = formData.get("stock");
  const hasStockField = stockField !== null && String(stockField).trim() !== "";
  const stockInputMode = String(formData.get("stockInputMode") ?? "output") === "units" ? "units" : "output";
  const rawStockInput = Math.max(toNumber(stockField, 0), 0);
  const parsedStock =
    stockInputMode === "units" && unitEquals !== 1
      ? unitsToStockQty(rawStockInput, unitEquals)
      : roundStockQty(rawStockInput);
  const imageUrl = String(formData.get("imageUrl") ?? "").trim() || null;
  const notes = String(formData.get("notes") ?? "").trim() || null;
  const requestAvailable = String(formData.get("requestAvailable") ?? "") !== "0";
  const active = String(formData.get("active") ?? "") !== "0";

  if (!name) return { error: "Nome do produto é obrigatório." };
  if (!categoryId) return { error: "Selecione ou cadastre uma categoria." };
  const category = await prisma.productCategory.findFirst({
    where: { id: categoryId, tenantId: session.tenantId },
    select: { id: true },
  });
  if (!category) return { error: "Categoria inválida. Cadastre uma categoria no Estoque." };
  if (imageUrl && imageUrl.length > 400_000) {
    return { error: "Imagem muito grande. Use uma foto menor." };
  }

  const shouldSyncLinkedServices =
    formData.get("hasLinkedServices") === "1" || formData.has("linkedServiceId");
  const serviceIds = formData.getAll("linkedServiceId").map((v) => String(v).trim());
  const serviceQtys = formData.getAll("linkedQty").map(String);
  const serviceQtyById = new Map<string, number>();
  for (let index = 0; index < serviceIds.length; index++) {
    const serviceId = serviceIds[index];
    if (!serviceId) continue;
    const qty = roundStockQty(toNumber(serviceQtys[index] ?? "1", 1));
    serviceQtyById.set(serviceId, qty > 0 ? qty : 1);
  }
  const validServiceIds = serviceQtyById.size
    ? new Set(
        (
          await prisma.service.findMany({
            where: { tenantId: session.tenantId, id: { in: [...serviceQtyById.keys()] } },
            select: { id: true },
          })
        ).map((s) => s.id),
      )
    : new Set<string>();
  const services = [...serviceQtyById.entries()]
    .filter(([serviceId]) => validServiceIds.has(serviceId))
    .map(([serviceId, quantity]) => ({ serviceId, quantity }));

  const data = {
    name,
    sku,
    barcode,
    brand,
    categoryId,
    unit,
    unitEquals,
    costCents,
    saleCents,
    professionalPriceCents,
    extraCostCents,
    commissionPct,
    cashbackPct,
    returnAfterDays,
    minStock,
    imageUrl,
    notes,
    requestAvailable,
    active,
    ncm: String(formData.get("ncm") ?? "").replace(/\D/g, "") || null,
    cfop: String(formData.get("cfop") ?? "").replace(/\D/g, "") || null,
  };

  try {
    if (id) {
      const existing = await prisma.product.findFirst({ where: { id, tenantId: session.tenantId } });
      if (!existing) return { error: "Produto não encontrado." };
      const shouldUpdateStock = hasStockField && Math.abs(parsedStock - existing.stock) > 0.0001;
      await prisma.product.update({
        where: { id },
        data: {
          ...data,
          ...(shouldUpdateStock ? { stock: parsedStock } : {}),
        },
      });
      if (shouldUpdateStock) {
        await prisma.stockMovement.create({
          data: {
            tenantId: session.tenantId,
            productId: id,
            type: "ADJUST",
            quantity: parsedStock,
            reason: "Ajuste no cadastro do produto",
          },
        });
      }
      if (shouldSyncLinkedServices) {
        await prisma.serviceProduct.deleteMany({ where: { productId: id } });
        if (services.length) {
          await prisma.serviceProduct.createMany({
            data: services.map((row) => ({ productId: id, serviceId: row.serviceId, quantity: row.quantity })),
          });
        }
      }
    } else {
      const created = await prisma.product.create({
        data: { tenantId: session.tenantId, stock: parsedStock, ...data },
      });
      if (parsedStock > 0) {
        await prisma.stockMovement.create({
          data: {
            tenantId: session.tenantId,
            productId: created.id,
            type: "IN",
            quantity: parsedStock,
            reason: "Estoque inicial",
          },
        });
      }
      if (services.length) {
        await prisma.serviceProduct.createMany({
          data: services.map((row) => ({ productId: created.id, serviceId: row.serviceId, quantity: row.quantity })),
        });
      }
    }
  } catch (err) {
    console.error("upsertProduct", err);
    return { error: "Não foi possível salvar o produto. Confira os campos e tente de novo." };
  }
  revalidatePath("/estoque");
  revalidatePath("/servicos");
  revalidatePath("/comandas");
  revalidatePath("/comissoes");
  return { ok: true };
}

export async function moveStock(formData: FormData) {
  const { session } = await requireTenant();
  const productId = String(formData.get("productId") ?? "");
  const type = String(formData.get("type") ?? "IN") as "IN" | "OUT" | "ADJUST";
  const rawQuantity = toNumber(formData.get("quantity"), 0);
  const quantityMode = String(formData.get("quantityMode") ?? "output") === "units" ? "units" : "output";
  const reasonInput = String(formData.get("reason") ?? "").trim();

  if (type !== "ADJUST" && rawQuantity <= 0) return { error: "Informe uma quantidade." };
  if (type === "ADJUST" && rawQuantity < 0) return { error: "Informe uma quantidade válida." };

  const product = await prisma.product.findFirst({
    where: { id: productId, tenantId: session.tenantId },
  });
  if (!product) return { error: "Produto não encontrado." };

  const quantity =
    quantityMode === "units" && product.unitEquals > 1
      ? unitsToStockQty(rawQuantity, product.unitEquals)
      : roundStockQty(rawQuantity);
  const unitNote =
    quantityMode === "units" && product.unitEquals > 1
      ? `${formatStockNumber(rawQuantity)} un × ${formatStockNumber(product.unitEquals)} ${stockUnitLabel(product.unit, true)}`
      : null;
  const reason = reasonInput
    ? unitNote
      ? `${reasonInput} (${unitNote})`
      : reasonInput
    : unitNote;

  const stock = nextStock(product.stock, type, quantity);
  await prisma.product.update({ where: { id: product.id }, data: { stock } });
  await prisma.stockMovement.create({
    data: {
      tenantId: session.tenantId,
      productId: product.id,
      type,
      quantity,
      reason,
    },
  });
  revalidatePath("/estoque");
  return { ok: true };
}

export async function createProductLot(formData: FormData) {
  const { session } = await requireTenant();
  const productId = String(formData.get("productId") ?? "");
  const code = String(formData.get("code") ?? "").trim();
  const rawQuantity = toNumber(formData.get("quantity"), 0);
  const quantityMode = String(formData.get("quantityMode") ?? "output") === "units" ? "units" : "output";
  const expires = String(formData.get("expiresAt") ?? "");

  if (!productId) return { error: "Selecione o produto." };
  if (!code) return { error: "Informe o código do lote." };
  if (rawQuantity <= 0) return { error: "Informe a quantidade." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(expires)) return { error: "Informe a validade." };

  const product = await prisma.product.findFirst({ where: { id: productId, tenantId: session.tenantId } });
  if (!product) return { error: "Produto não encontrado." };

  const quantity =
    quantityMode === "units" && product.unitEquals > 1
      ? unitsToStockQty(rawQuantity, product.unitEquals)
      : roundStockQty(rawQuantity);

  await prisma.productLot.create({
    data: {
      tenantId: session.tenantId,
      productId,
      code,
      quantity,
      expiresAt: zonedDateTime(expires, "12:00"),
    },
  });
  await prisma.product.update({
    where: { id: productId },
    data: { stock: nextStock(product.stock, "IN", quantity) },
  });
  await prisma.stockMovement.create({
    data: {
      tenantId: session.tenantId,
      productId,
      type: "IN",
      quantity,
      reason: `Lote ${code}`,
    },
  });
  revalidatePath("/estoque");
  return { ok: true };
}

export async function createProductRequest(formData: FormData) {
  const { session } = await requireTenant();
  const productId = String(formData.get("productId") ?? "");
  const professionalId = String(formData.get("professionalId") ?? "") || null;
  const quantity = toNumber(formData.get("quantity"), 0);
  const notes = String(formData.get("notes") ?? "").trim() || null;

  if (!productId) return { error: "Selecione o produto." };
  if (quantity <= 0) return { error: "Informe a quantidade." };

  const product = await prisma.product.findFirst({ where: { id: productId, tenantId: session.tenantId } });
  if (!product) return { error: "Produto não encontrado." };
  if (!product.requestAvailable) return { error: "Este produto não está disponível para solicitação." };

  await prisma.productRequest.create({
    data: {
      tenantId: session.tenantId,
      productId,
      professionalId,
      quantity,
      notes,
    },
  });
  revalidatePath("/estoque");
  return { ok: true };
}

export async function reviewProductRequest(id: string, status: "APPROVED" | "REJECTED") {
  const { session } = await requireTenant();
  const request = await prisma.productRequest.findFirst({
    where: { id, tenantId: session.tenantId },
    include: { product: true },
  });
  if (!request) return { error: "Solicitação não encontrada." };
  if (request.status !== "PENDING") return { error: "Esta solicitação já foi respondida." };

  if (status === "APPROVED") {
    if (request.product.stock < request.quantity) {
      return { error: "Estoque insuficiente para aprovar a solicitação." };
    }
    await prisma.product.update({
      where: { id: request.productId },
      data: { stock: request.product.stock - request.quantity },
    });
    await prisma.stockMovement.create({
      data: {
        tenantId: session.tenantId,
        productId: request.productId,
        type: "OUT",
        quantity: request.quantity,
        reason: "Solicitação aprovada",
      },
    });
  }

  await prisma.productRequest.update({ where: { id }, data: { status } });
  revalidatePath("/estoque");
  return { ok: true };
}

function foldName(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export async function saveProductCategory(formData: FormData) {
  const { session } = await requireTenant();
  const id = String(formData.get("id") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  if (!name) return { error: "Informe o nome da categoria." };

  const others = await prisma.productCategory.findMany({
    where: { tenantId: session.tenantId, ...(id ? { id: { not: id } } : {}) },
    select: { name: true },
  });
  if (others.some((row) => foldName(row.name) === foldName(name))) {
    return { error: "Já existe uma categoria com este nome." };
  }

  if (id) {
    const existing = await prisma.productCategory.findFirst({ where: { id, tenantId: session.tenantId } });
    if (!existing) return { error: "Categoria não encontrada." };
    await prisma.productCategory.update({ where: { id }, data: { name } });
    revalidatePath("/estoque");
    return { ok: true, id, name };
  }

  const last = await prisma.productCategory.findFirst({
    where: { tenantId: session.tenantId },
    orderBy: { sortOrder: "desc" },
  });
  const created = await prisma.productCategory.create({
    data: { tenantId: session.tenantId, name, sortOrder: (last?.sortOrder ?? -1) + 1 },
  });
  revalidatePath("/estoque");
  return { ok: true, id: created.id, name: created.name };
}

export async function deleteProductCategory(formData: FormData) {
  const { session } = await requireTenant();
  const id = String(formData.get("id") ?? "");
  const category = await prisma.productCategory.findFirst({
    where: { id, tenantId: session.tenantId },
    include: { _count: { select: { products: true } } },
  });
  if (!category) return { error: "Categoria não encontrada." };
  if (category._count.products) {
    return { error: "Esta categoria está em uso. Troque os produtos antes de excluir." };
  }
  await prisma.productCategory.delete({ where: { id } });
  revalidatePath("/estoque");
  return { ok: true };
}

export async function deleteProduct(id: string) {
  const { session, access } = await requireTenant();
  if (!canAccess(access, "stock", "remove")) {
    return { error: "Você não tem permissão para excluir produtos." };
  }

  const product = await prisma.product.findFirst({
    where: { id, tenantId: session.tenantId },
    select: { id: true, name: true },
  });
  if (!product) return { error: "Produto não encontrado." };

  try {
    await prisma.$transaction(async (tx) => {
      await tx.comandaItem.updateMany({
        where: { productId: product.id, comanda: { tenantId: session.tenantId } },
        data: { productId: null },
      });
      await tx.stockMovement.deleteMany({
        where: { tenantId: session.tenantId, productId: product.id },
      });
      await tx.product.delete({ where: { id: product.id } });
    });
  } catch (err) {
    console.error("deleteProduct", err);
    return { error: "Não foi possível excluir o produto. Tente desativá-lo ou tente novamente." };
  }

  revalidatePath("/estoque");
  revalidatePath("/servicos");
  revalidatePath("/comandas");
  revalidatePath("/app");
  return { ok: true as const };
}
