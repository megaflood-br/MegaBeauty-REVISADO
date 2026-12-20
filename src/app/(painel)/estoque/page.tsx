import { prisma } from "@/lib/db";
import { requireTenant } from "@/lib/tenant";
import { canAccess } from "@/lib/permissions";
import { StockBoard } from "@/components/estoque/stock-board";
import { loadSalonNotices } from "@/lib/salon-notices";
import { loadEffectiveSalonModules } from "@/lib/platform-modules-server";

export default async function EstoquePage() {
  const { session, tenant, access } = await requireTenant();
  const [modules, products, categories, services, lots, requests, professionals, movements] = await Promise.all([
    loadEffectiveSalonModules(tenant.plan),
    prisma.product.findMany({
      where: { tenantId: session.tenantId },
      include: { category: true, services: { include: { service: true } } },
      orderBy: { name: "asc" },
    }),
    prisma.productCategory.findMany({
      where: { tenantId: session.tenantId },
      orderBy: { sortOrder: "asc" },
      include: { _count: { select: { products: true } } },
    }),
    prisma.service.findMany({
      where: { tenantId: session.tenantId, active: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
    prisma.productLot.findMany({
      where: { tenantId: session.tenantId },
      include: { product: true },
      orderBy: { expiresAt: "asc" },
    }),
    prisma.productRequest.findMany({
      where: { tenantId: session.tenantId },
      include: { product: true, professional: true },
      orderBy: { createdAt: "desc" },
    }),
    prisma.professional.findMany({
      where: { tenantId: session.tenantId, active: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
    prisma.stockMovement.findMany({
      where: { tenantId: session.tenantId },
      include: { product: { select: { name: true, unit: true, unitEquals: true } } },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
  ]);
  const notices = await loadSalonNotices(session.tenantId, tenant.city, {
    includeSuppliers: modules.suppliers,
  });

  const brands = [...new Set(products.map((p) => p.brand).filter((name): name is string => Boolean(name)))];

  return (
    <StockBoard
      enableWebImageSearch={modules.webImageSearch}
      showSuppliers={modules.suppliers}
      canRemove={canAccess(access, "stock", "remove")}
      restock={notices.restock}
      categories={categories.map((c) => ({ id: c.id, name: c.name, productCount: c._count.products }))}
      brands={brands}
      services={services}
      professionals={professionals}
      products={products.map((p) => ({
        id: p.id,
        name: p.name,
        sku: p.sku,
        barcode: p.barcode,
        brand: p.brand,
        categoryId: p.categoryId,
        categoryName: p.category?.name ?? null,
        unit: p.unit,
        unitEquals: p.unitEquals,
        costCents: p.costCents,
        saleCents: p.saleCents,
        professionalPriceCents: p.professionalPriceCents,
        extraCostCents: p.extraCostCents,
        commissionPct: p.commissionPct,
        cashbackPct: p.cashbackPct,
        returnAfterDays: p.returnAfterDays,
        stock: p.stock,
        minStock: p.minStock,
        imageUrl: p.imageUrl,
        notes: p.notes,
        requestAvailable: p.requestAvailable,
        active: p.active,
        ncm: p.ncm,
        cfop: p.cfop,
        services: p.services.map((row) => ({
          serviceId: row.serviceId,
          quantity: row.quantity,
          name: row.service.name,
        })),
      }))}
      lots={lots.map((lot) => ({
        id: lot.id,
        productId: lot.productId,
        productName: lot.product.name,
        brand: lot.product.brand,
        code: lot.code,
        quantity: lot.quantity,
        unit: lot.product.unit,
        expiresAt: lot.expiresAt.toISOString(),
      }))}
      requests={requests.map((req) => ({
        id: req.id,
        productId: req.productId,
        productName: req.product.name,
        professionalId: req.professionalId,
        professionalName: req.professional?.name ?? null,
        quantity: req.quantity,
        unit: req.product.unit,
        status: req.status,
        notes: req.notes,
        createdAt: req.createdAt.toISOString(),
      }))}
      movements={movements.map((move) => ({
        id: move.id,
        productId: move.productId,
        productName: move.product.name,
        unit: move.product.unit,
        unitEquals: move.product.unitEquals,
        type: move.type === "OUT" ? "OUT" : move.type === "ADJUST" ? "ADJUST" : "IN",
        quantity: move.quantity,
        reason: move.reason,
        comandaId: move.comandaId,
        createdAt: move.createdAt.toISOString(),
      }))}
    />
  );
}
