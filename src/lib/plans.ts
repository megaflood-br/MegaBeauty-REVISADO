import { ensurePlatformPlanModulesColumn, prisma } from "@/lib/db";
import { slugify } from "@/lib/utils";
import {
  PLAN_INTERVALS,
  PLAN_INTERVAL_LABEL,
  parsePlanFeatures,
  serializePlanFeatures,
  featuresFromText,
  formatPlanPrice,
  planLabel,
  type PlanInterval,
} from "@/lib/plan-format";

export {
  PLAN_INTERVALS,
  PLAN_INTERVAL_LABEL,
  parsePlanFeatures,
  serializePlanFeatures,
  featuresFromText,
  formatPlanPrice,
  planLabel,
  type PlanInterval,
};

export const DEFAULT_PLATFORM_PLANS = [
  {
    name: "Essencial",
    slug: "essencial",
    description: "Gestão completa para salões menores começarem sem pagar por módulos.",
    priceCents: 4990,
    interval: "monthly" as const,
    trialDays: 14,
    maxProfessionals: 3,
    monthlyAiMessagesLimit: 150,
    features: ["Até 3 profissionais ativos", "Gestão completa liberada", "150 msgs/mês na IA"],
    highlighted: false,
    isDefault: false,
    sortOrder: 0,
  },
  {
    name: "Profissional",
    slug: "profissional",
    description: "O plano padrão para salões em crescimento com WhatsApp e marketing.",
    priceCents: 7990,
    interval: "monthly" as const,
    trialDays: 14,
    maxProfessionals: 5,
    monthlyAiMessagesLimit: 400,
    features: ["Até 5 profissionais ativos", "Tudo do Essencial + WhatsApp", "400 msgs/mês na IA"],
    highlighted: true,
    isDefault: true,
    sortOrder: 1,
  },
  {
    name: "Premium",
    slug: "premium",
    description: "Operação completa para equipes maiores e clínicas com alto volume.",
    priceCents: 12990,
    interval: "monthly" as const,
    trialDays: 14,
    maxProfessionals: 10,
    monthlyAiMessagesLimit: 1500,
    features: ["Até 10 profissionais ativos", "Tudo liberado + Notas fiscais", "1.500 msgs/mês na IA"],
    highlighted: false,
    isDefault: false,
    sortOrder: 2,
  },
] as const;

export async function ensurePlatformPlans() {
  await ensurePlatformPlanModulesColumn();
  const count = await prisma.platformPlan.count();
  if (count > 0) return;
  await prisma.platformPlan.createMany({
    data: DEFAULT_PLATFORM_PLANS.map((plan) => ({
      name: plan.name,
      slug: plan.slug,
      description: plan.description,
      priceCents: plan.priceCents,
      interval: plan.interval,
      trialDays: plan.trialDays,
      maxProfessionals: plan.maxProfessionals,
      monthlyAiMessagesLimit: plan.monthlyAiMessagesLimit,
      features: serializePlanFeatures([...plan.features]),
      highlighted: plan.highlighted,
      isDefault: plan.isDefault,
      sortOrder: plan.sortOrder,
      active: true,
    })),
  });
}

export async function listPlatformPlans(activeOnly = false) {
  await ensurePlatformPlans();
  return prisma.platformPlan.findMany({
    where: activeOnly ? { active: true } : undefined,
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });
}

export async function resolveSignupPlan() {
  await ensurePlatformPlans();
  const preferred =
    (await prisma.platformPlan.findFirst({
      where: { active: true, isDefault: true },
      orderBy: { sortOrder: "asc" },
    })) ??
    (await prisma.platformPlan.findFirst({
      where: { active: true },
      orderBy: { sortOrder: "asc" },
    }));
  return preferred;
}

export function nextPlanSlug(name: string, existing: string[]) {
  const slug = slugify(name) || "plano";
  if (!existing.includes(slug)) return slug;
  let i = 2;
  while (existing.includes(`${slug}-${i}`)) i += 1;
  return `${slug}-${i}`;
}
