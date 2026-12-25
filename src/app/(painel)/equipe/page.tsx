import { ensureProfessionalCommissionRuleTable, prisma } from "@/lib/db";
import { requireTenant } from "@/lib/tenant";
import { TeamBoard } from "@/components/equipe/team-board";
import { calendarDate } from "@/lib/dates";
import {
  normalizeAssistantBasis,
  normalizeAssistantDiscountFrom,
  normalizeCommissionValueType,
  parseProfessionalCommissionSettings,
} from "@/lib/commissions";

import { canAccess } from "@/lib/permissions";
import { loadTenantTeamQuota } from "@/lib/plan-limits-server";

export default async function EquipePage() {
  const { session, tenant, access } = await requireTenant();
  await ensureProfessionalCommissionRuleTable();

  const [professionals, services, products, allCommissionRules, teamQuota] = await Promise.all([
    prisma.professional.findMany({
      where: { tenantId: session.tenantId },
      include: {
        user: true,
        serviceLinks: true,
      },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    }),
    prisma.service.findMany({
      where: { tenantId: session.tenantId },
      orderBy: [{ active: "desc" }, { name: "asc" }],
      select: { id: true, name: true, active: true, commissionPct: true },
    }),
    prisma.product.findMany({
      where: { tenantId: session.tenantId },
      orderBy: [{ active: "desc" }, { name: "asc" }],
      select: { id: true, name: true, active: true, commissionPct: true },
    }),
    prisma.professionalCommissionRule
      .findMany({
        where: { tenantId: session.tenantId },
        orderBy: { createdAt: "asc" },
      })
      .catch((): Awaited<ReturnType<typeof prisma.professionalCommissionRule.findMany>> => []),
    loadTenantTeamQuota(session.tenantId, tenant.plan),
  ]);

  const rulesByProfessionalId = new Map<string, (typeof allCommissionRules)[number][]>();
  for (const rule of allCommissionRules) {
    const list = rulesByProfessionalId.get(rule.professionalId);
    if (list) list.push(rule);
    else rulesByProfessionalId.set(rule.professionalId, [rule]);
  }

  return (
    <TeamBoard
      canEdit={canAccess(access, "team", "edit")}
      teamQuota={teamQuota}
      services={services}
      products={products}
      professionals={professionals.map((p) => ({
        id: p.id,
        name: p.name,
        nickname: p.nickname,
        color: p.color,
        phone: p.phone,
        specialty: p.specialty,
        commissionPct: p.commissionPct,
        active: p.active,
        workStart: p.workStart,
        workEnd: p.workEnd,
        workDays: p.workDays,
        imageUrl: p.imageUrl,
        birthDate: p.birthDate ? calendarDate(p.birthDate) : null,
        document: p.document,
        rg: p.rg,
        notes: p.notes,
        zip: p.zip,
        address: p.address,
        addressNumber: p.addressNumber,
        complement: p.complement,
        district: p.district,
        city: p.city,
        state: p.state,
        onlineBooking: p.onlineBooking,
        generateAgenda: p.generateAgenda,
        receivesCommission: p.receivesCommission,
        isStockist: p.isStockist,
        salonPartner: p.salonPartner,
        sortOrder: p.sortOrder,
        user: p.user ? { id: p.user.id, email: p.user.email, role: p.user.role, name: p.user.name } : null,
        serviceIds: p.serviceLinks.map((link) => link.serviceId),
        commissionSettings: parseProfessionalCommissionSettings(p.commissionSettingsJson),
        commissionRules: (rulesByProfessionalId.get(p.id) ?? []).map((rule) => ({
          id: rule.id,
          itemType: rule.itemType === "PRODUCT" ? "PRODUCT" : "SERVICE",
          serviceId: rule.serviceId,
          productId: rule.productId,
          commissionType: normalizeCommissionValueType(rule.commissionType),
          commissionValueCents: rule.commissionValueCents,
          assistantDiscountFrom: normalizeAssistantDiscountFrom(rule.assistantDiscountFrom),
          assistantValueType: normalizeCommissionValueType(rule.assistantValueType),
          assistantValueCents: rule.assistantValueCents,
          assistantBasis: normalizeAssistantBasis(rule.assistantBasis),
        })),
      }))}
    />
  );
}
