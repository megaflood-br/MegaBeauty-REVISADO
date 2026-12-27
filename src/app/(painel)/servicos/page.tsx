import { ensureSeoAndMarketingWhatsAppColumns, prisma } from "@/lib/db";
import { requireTenant } from "@/lib/tenant";
import { canAccess } from "@/lib/permissions";
import { ServiceBoard } from "@/components/servicos/service-board";
import { loadPlatformModules } from "@/lib/platform-modules-server";

export default async function ServicosPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const { session, access } = await requireTenant();
  await ensureSeoAndMarketingWhatsAppColumns();
  const params = await searchParams;
  const initialTab = params.tab === "categorias" ? "categorias" : "servicos";
  const [modules, services, categories, products] = await Promise.all([
    loadPlatformModules(),
    prisma.service.findMany({
      where: { tenantId: session.tenantId },
      include: { category: true, products: { include: { product: true } } },
      orderBy: { name: "asc" },
    }),
    prisma.serviceCategory.findMany({
      where: { tenantId: session.tenantId },
      include: { _count: { select: { services: true } } },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    }),
    prisma.product.findMany({
      where: { tenantId: session.tenantId, active: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true, unit: true, unitEquals: true, costCents: true },
    }),
  ]);

  return (
    <ServiceBoard
      initialTab={initialTab}
      enableWebImageSearch={modules.webImageSearch}
      canCreate={canAccess(access, "services", "create")}
      canEdit={canAccess(access, "services", "edit")}
      canRemove={canAccess(access, "services", "remove")}
      categories={categories.map((c) => ({
        id: c.id,
        name: c.name,
        sortOrder: c.sortOrder,
        serviceCount: c._count.services,
      }))}
      products={products}
      services={services.map((s) => ({
        id: s.id,
        name: s.name,
        durationMin: s.durationMin,
        priceCents: s.priceCents,
        extraCostCents: s.extraCostCents,
        commissionPct: s.commissionPct,
        cashbackPct: s.cashbackPct,
        categoryId: s.categoryId,
        categoryName: s.category?.name ?? null,
        active: s.active,
        favorite: s.favorite,
        description: s.description,
        aftercare: s.aftercare,
        aiKnowledgeJson: s.aiKnowledgeJson,
        returnAfterDays: s.returnAfterDays,
        priceType: s.priceType,
        imageUrl: s.imageUrl,
        color: s.color,
        onlineBooking: s.onlineBooking,
        products: s.products.map((p) => ({
          productId: p.productId,
          quantity: p.quantity,
          name: p.product.name,
        })),
        fiscalCode: s.fiscalCode,
        issPct: s.issPct,
      }))}
    />
  );
}
