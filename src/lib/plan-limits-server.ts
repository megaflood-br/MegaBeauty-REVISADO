import { ensurePlatformPlanModulesColumn, prisma, unscopedPrisma } from "@/lib/db";
import {
  currentBillingMonthBounds,
  evaluateMonthlyAiQuota,
  evaluateProfessionalLimit,
  type TenantAiQuota,
  type TenantTeamQuota,
} from "@/lib/plan-limits";

export type { TenantAiQuota, TenantTeamQuota };

export type ResolvedPlanLimits = {
  planName: string;
  maxProfessionals: number | null;
  monthlyAiMessagesLimit: number | null;
};

export async function loadPlanLimitsForSlug(planSlug: string): Promise<ResolvedPlanLimits> {
  await ensurePlatformPlanModulesColumn();
  const slug = String(planSlug ?? "").trim();
  if (!slug) {
    return { planName: "Atual", maxProfessionals: null, monthlyAiMessagesLimit: null };
  }

  const row = await unscopedPrisma.platformPlan.findUnique({
    where: { slug },
    select: {
      name: true,
      maxProfessionals: true,
      monthlyAiMessagesLimit: true,
    },
  });

  if (!row) {
    return { planName: slug, maxProfessionals: null, monthlyAiMessagesLimit: null };
  }

  return {
    planName: row.name,
    maxProfessionals: row.maxProfessionals ?? null,
    monthlyAiMessagesLimit: row.monthlyAiMessagesLimit ?? null,
  };
}

export async function loadTenantTeamQuota(
  tenantId: string,
  planSlug: string,
): Promise<TenantTeamQuota> {
  const [limits, activeCount] = await Promise.all([
    loadPlanLimitsForSlug(planSlug),
    prisma.professional.count({
      where: { tenantId, active: true },
    }),
  ]);

  const evaluation = evaluateProfessionalLimit({
    activeCount,
    maxProfessionals: limits.maxProfessionals,
    planName: limits.planName,
    willAddActive: false,
  });

  return {
    planName: limits.planName,
    activeCount,
    maxProfessionals: limits.maxProfessionals,
    remaining: evaluation.remaining,
    reached: evaluation.reached,
  };
}

export async function loadTenantAiQuota(
  tenantId: string,
  planSlug: string,
  now = new Date(),
): Promise<TenantAiQuota> {
  const limits = await loadPlanLimitsForSlug(planSlug);
  const { start, end, monthLabel } = currentBillingMonthBounds(now);

  const used = await unscopedPrisma.message.count({
    where: {
      direction: "OUT",
      source: "BOT",
      createdAt: { gte: start, lt: end },
      conversation: { tenantId },
    },
  });

  const evaluation = evaluateMonthlyAiQuota({
    used,
    limit: limits.monthlyAiMessagesLimit,
    planName: limits.planName,
  });

  return {
    planName: limits.planName,
    used: evaluation.used,
    limit: evaluation.limit,
    remaining: evaluation.remaining,
    percent: evaluation.percent,
    allowed: evaluation.allowed,
    exhausted: evaluation.exhausted,
    nearLimit: evaluation.nearLimit,
    monthLabel,
    message: evaluation.message,
  };
}
