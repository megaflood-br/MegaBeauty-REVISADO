"use server";

import { revalidatePath } from "next/cache";
import { ensurePlatformPlanModulesColumn, prisma } from "@/lib/db";
import { requirePlatformAdmin } from "@/lib/tenant";
import { parseBRLToCents } from "@/lib/money";
import { slugify } from "@/lib/utils";
import { featuresFromText, nextPlanSlug, PLAN_INTERVALS } from "@/lib/plans";
import {
  PLAN_CONFIGURABLE_MODULES,
  serializePlanModules,
  type PlatformModuleKey,
} from "@/lib/platform-modules";
import {
  MAX_AI_MESSAGES_CAP,
  MAX_PROFESSIONALS_CAP,
  parseOptionalPlanLimit,
} from "@/lib/plan-limits";

function revalidatePlans() {
  revalidatePath("/plataforma");
  revalidatePath("/plataforma/planos");
  revalidatePath("/dashboard");
  revalidatePath("/ia");
  revalidatePath("/atendimento");
  revalidatePath("/recepcionista");
  revalidatePath("/agenda");
  revalidatePath("/comandas");
  revalidatePath("/pacotes");
  revalidatePath("/anamneses");
  revalidatePath("/documentacao");
  revalidatePath("/checklists");
  revalidatePath("/metas");
  revalidatePath("/notas");
  revalidatePath("/promocoes");
  revalidatePath("/fornecedores");
  revalidatePath("/marketing");
  revalidatePath("/configuracoes");
  revalidatePath("/equipe");
  revalidatePath("/app");
}

function flag(formData: FormData, key: string) {
  return String(formData.get(key) ?? "") === "1";
}

function toInt(raw: FormDataEntryValue | null, fallback: number) {
  const value = Number(String(raw ?? "").replace(",", "."));
  return Number.isFinite(value) ? Math.round(value) : fallback;
}

function parseModulesFromFormData(formData: FormData): string | null {
  if (formData.has("modulesJson")) {
    const raw = String(formData.get("modulesJson") ?? "{}");
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        const record = parsed as Record<string, unknown>;
        const selection: Partial<Record<PlatformModuleKey, boolean>> = {};
        for (const def of PLAN_CONFIGURABLE_MODULES) {
          selection[def.key] = record[def.key] !== false;
        }
        return serializePlanModules(selection);
      }
    } catch {
      return null;
    }
  }
  return null;
}

export async function savePlatformPlan(formData: FormData) {
  await requirePlatformAdmin();
  await ensurePlatformPlanModulesColumn();
  const id = String(formData.get("id") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim() || null;
  const interval = String(formData.get("interval") ?? "monthly");
  const priceCents = Math.max(0, parseBRLToCents(String(formData.get("price") ?? "0")));
  const trialDays = Math.max(0, toInt(formData.get("trialDays"), 14));
  const maxProfParsed = parseOptionalPlanLimit(formData.get("maxProfessionals"), {
    allowZero: false,
    max: MAX_PROFESSIONALS_CAP,
  });
  if (maxProfParsed.error) {
    return { error: `Limite de profissionais: ${maxProfParsed.error}` };
  }
  const aiLimitParsed = parseOptionalPlanLimit(formData.get("monthlyAiMessagesLimit"), {
    allowZero: true,
    max: MAX_AI_MESSAGES_CAP,
  });
  if (aiLimitParsed.error) {
    return { error: `Franquia mensal de IA: ${aiLimitParsed.error}` };
  }
  const maxProfessionals = maxProfParsed.value;
  const monthlyAiMessagesLimit = aiLimitParsed.value;
  const features = featuresFromText(String(formData.get("features") ?? ""));
  const modulesJson = parseModulesFromFormData(formData);
  const active = formData.getAll("active").map(String).at(-1) !== "0";
  const highlighted = flag(formData, "highlighted");
  const isDefault = flag(formData, "isDefault");

  if (!name) return { error: "Informe o nome do plano." };
  if (!PLAN_INTERVALS.includes(interval as (typeof PLAN_INTERVALS)[number])) {
    return { error: "Periodicidade inválida." };
  }

  const others = await prisma.platformPlan.findMany({
    where: id ? { id: { not: id } } : undefined,
    select: { slug: true },
  });
  const requestedSlug = slugify(String(formData.get("slug") ?? "") || name);
  const slug = requestedSlug && !others.some((row) => row.slug === requestedSlug)
    ? requestedSlug
    : nextPlanSlug(name, others.map((row) => row.slug));

  if (isDefault) {
    await prisma.platformPlan.updateMany({ where: { isDefault: true }, data: { isDefault: false } });
  }

  if (id) {
    const existing = await prisma.platformPlan.findUnique({ where: { id } });
    if (!existing) return { error: "Plano não encontrado." };
    await prisma.platformPlan.update({
      where: { id },
      data: {
        name,
        slug: existing.slug,
        description,
        priceCents,
        interval,
        trialDays,
        maxProfessionals,
        monthlyAiMessagesLimit,
        features,
        ...(modulesJson !== null ? { modulesJson } : {}),
        active,
        highlighted,
        isDefault: isDefault || existing.isDefault,
      },
    });
  } else {
    const last = await prisma.platformPlan.findFirst({ orderBy: { sortOrder: "desc" } });
    await prisma.platformPlan.create({
      data: {
        name,
        slug,
        description,
        priceCents,
        interval,
        trialDays,
        maxProfessionals,
        monthlyAiMessagesLimit,
        features,
        modulesJson: modulesJson ?? "{}",
        active,
        highlighted,
        isDefault,
        sortOrder: (last?.sortOrder ?? -1) + 1,
      },
    });
  }
  revalidatePlans();
  return { ok: true as const };
}

export async function deletePlatformPlan(formData: FormData) {
  await requirePlatformAdmin();
  await ensurePlatformPlanModulesColumn();
  const id = String(formData.get("id") ?? "");
  const plan = await prisma.platformPlan.findUnique({ where: { id } });
  if (!plan) return { error: "Plano não encontrado." };
  const inUse = await prisma.tenant.count({ where: { plan: plan.slug, isPlatform: false } });
  if (inUse) return { error: `Este plano está em ${inUse} conta(s). Desative em vez de excluir.` };
  const remaining = await prisma.platformPlan.count({ where: { id: { not: id } } });
  if (!remaining) return { error: "Mantenha pelo menos um tipo de plano." };
  if (plan.isDefault) {
    const next = await prisma.platformPlan.findFirst({
      where: { id: { not: id }, active: true },
      orderBy: { sortOrder: "asc" },
    });
    if (next) await prisma.platformPlan.update({ where: { id: next.id }, data: { isDefault: true } });
  }
  await prisma.platformPlan.delete({ where: { id } });
  revalidatePlans();
  return { ok: true as const };
}

export async function setPlatformPlanActive(formData: FormData) {
  await requirePlatformAdmin();
  await ensurePlatformPlanModulesColumn();
  const id = String(formData.get("id") ?? "");
  const active = String(formData.get("active") ?? "") === "1";
  const plan = await prisma.platformPlan.findUnique({ where: { id } });
  if (!plan) return { error: "Plano não encontrado." };
  if (!active && plan.isDefault) return { error: "Não desative o plano padrão. Escolha outro padrão primeiro." };
  await prisma.platformPlan.update({ where: { id }, data: { active } });
  revalidatePlans();
  return { ok: true as const };
}
