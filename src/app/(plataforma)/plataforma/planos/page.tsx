import { requirePlatformAdmin } from "@/lib/tenant";
import { listPlatformPlans, parsePlanFeatures, type PlanInterval } from "@/lib/plans";
import { parsePlanModules } from "@/lib/platform-modules";
import { loadPlatformModules } from "@/lib/platform-modules-server";
import { prisma } from "@/lib/db";
import { PlanBoard } from "@/components/plataforma/plan-board";
import type { PlatformPlanRow } from "@/components/plataforma/plan-types";

export default async function PlataformaPlanosPage() {
  await requirePlatformAdmin();
  const [plans, usage, globalModules] = await Promise.all([
    listPlatformPlans(),
    prisma.tenant.groupBy({
      by: ["plan"],
      where: { isPlatform: false },
      _count: { _all: true },
    }),
    loadPlatformModules(),
  ]);
  const counts = Object.fromEntries(usage.map((row) => [row.plan, row._count._all]));

  const rows: PlatformPlanRow[] = plans.map((plan) => ({
    id: plan.id,
    name: plan.name,
    slug: plan.slug,
    description: plan.description,
    priceCents: plan.priceCents,
    interval: plan.interval as PlanInterval,
    trialDays: plan.trialDays,
    maxProfessionals: plan.maxProfessionals ?? null,
    monthlyAiMessagesLimit: plan.monthlyAiMessagesLimit ?? null,
    features: parsePlanFeatures(plan.features),
    modules: parsePlanModules(plan.modulesJson),
    active: plan.active,
    highlighted: plan.highlighted,
    isDefault: plan.isDefault,
    sortOrder: plan.sortOrder,
    accounts: counts[plan.slug] ?? 0,
  }));

  return <PlanBoard plans={rows} globalModules={globalModules} />;
}
