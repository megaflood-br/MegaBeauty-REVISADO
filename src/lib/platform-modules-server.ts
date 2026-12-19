import { ensurePlatformPlanModulesColumn, prisma } from "@/lib/db";
import { resolveActiveTenantScope, withoutTenantScope } from "@/lib/tenant-context";
import {
  defaultPlatformModules,
  isModuleEnabled,
  mergePlanWithGlobalModules,
  moduleDisabledMessage,
  parsePlanModules,
  parsePlatformModules,
  serializePlatformModules,
  type PlatformModuleKey,
  type PlatformModulesConfig,
} from "@/lib/platform-modules";

export async function loadPlatformModules(): Promise<PlatformModulesConfig> {
  try {
    const hq = await withoutTenantScope(() =>
      prisma.tenant.findFirst({
        where: { isPlatform: true },
        select: { platformModulesJson: true },
      }),
    );
    return parsePlatformModules(hq?.platformModulesJson);
  } catch {
    return defaultPlatformModules();
  }
}

export async function loadPlanModules(
  planSlug: string | null | undefined,
): Promise<{ modules: PlatformModulesConfig; planName?: string }> {
  const slug = String(planSlug ?? "").trim();
  if (!slug) return { modules: defaultPlatformModules() };
  try {
    await ensurePlatformPlanModulesColumn();
    const plan = await withoutTenantScope(() =>
      prisma.platformPlan.findUnique({
        where: { slug },
        select: { name: true, modulesJson: true },
      }),
    );
    if (!plan) return { modules: defaultPlatformModules() };
    return { modules: parsePlanModules(plan.modulesJson), planName: plan.name };
  } catch {
    return { modules: defaultPlatformModules() };
  }
}

export async function loadEffectiveSalonModulesDetailed(
  planSlug: string | null | undefined,
): Promise<{
  global: PlatformModulesConfig;
  plan: PlatformModulesConfig;
  effective: PlatformModulesConfig;
  planName?: string;
}> {
  const [global, planResult] = await Promise.all([
    loadPlatformModules(),
    loadPlanModules(planSlug),
  ]);
  return {
    global,
    plan: planResult.modules,
    effective: mergePlanWithGlobalModules(global, planResult.modules),
    planName: planResult.planName,
  };
}

export async function loadEffectiveSalonModules(
  planSlug: string | null | undefined,
): Promise<PlatformModulesConfig> {
  const detailed = await loadEffectiveSalonModulesDetailed(planSlug);
  return detailed.effective;
}

export async function updatePlatformModules(
  patch: Partial<Record<PlatformModuleKey, boolean>>,
): Promise<PlatformModulesConfig> {
  const hq = await withoutTenantScope(() =>
    prisma.tenant.findFirst({
      where: { isPlatform: true },
      select: { id: true, platformModulesJson: true },
    }),
  );
  if (!hq) {
    throw new Error("Conta principal da plataforma não encontrada.");
  }
  const current = parsePlatformModules(hq.platformModulesJson);
  const nextJson = serializePlatformModules(current, patch);
  await withoutTenantScope(() =>
    prisma.tenant.update({
      where: { id: hq.id },
      data: { platformModulesJson: nextJson },
    }),
  );
  return parsePlatformModules(nextJson);
}

export async function checkPlatformModule(
  key: PlatformModuleKey,
  explicitPlanSlug?: string | null,
): Promise<{ ok: true; modules: PlatformModulesConfig } | { ok: false; error: string; modules: PlatformModulesConfig }> {
  const globalModules = await loadPlatformModules();
  if (!isModuleEnabled(globalModules, key)) {
    return { ok: false, error: moduleDisabledMessage(key, "global"), modules: globalModules };
  }

  let planSlug = explicitPlanSlug ?? null;
  if (!planSlug) {
    const scope = await resolveActiveTenantScope();
    if (scope && scope.mode === "tenant" && scope.kind !== "SUPPLIER" && scope.kind !== "PARTNER") {
      try {
        const tenant = await withoutTenantScope(() =>
          prisma.tenant.findUnique({
            where: { id: scope.tenantId },
            select: { plan: true, kind: true, isPlatform: true },
          }),
        );
        if (tenant && !tenant.isPlatform && tenant.kind === "SALON") {
          planSlug = tenant.plan;
        }
      } catch {
        // Fallback to global-only check if lookup fails
      }
    }
  }

  if (planSlug) {
    const planResult = await loadPlanModules(planSlug);
    const effective = mergePlanWithGlobalModules(globalModules, planResult.modules);
    if (!isModuleEnabled(effective, key)) {
      return {
        ok: false,
        error: moduleDisabledMessage(key, "plan", planResult.planName),
        modules: effective,
      };
    }
    return { ok: true, modules: effective };
  }

  return { ok: true, modules: globalModules };
}
