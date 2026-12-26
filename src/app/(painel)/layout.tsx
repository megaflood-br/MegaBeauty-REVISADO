import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Lock } from "lucide-react";
import { requireTenant } from "@/lib/tenant";
import { AppShell } from "@/components/app-shell";
import { listPlatformPlans, planLabel } from "@/lib/plans";
import { loadSalonNotices } from "@/lib/salon-notices";
import { loadOnboardingState } from "@/lib/onboarding-server";
import { loadEffectiveSalonModulesDetailed } from "@/lib/platform-modules-server";
import {
  PANEL_PATH_TO_MODULE,
  moduleDisabledMessage,
  moduleKeyForPanelPath,
} from "@/lib/platform-modules";
import { allowedNavHrefs, canAccess, moduleFromPath } from "@/lib/permissions";
import { isMobilePhoneHeaders } from "@/lib/mobile-device";
import { mobileAppUrlForPanelPath } from "@/lib/mobile-app";

const NAV_HREFS = [
  "/dashboard",
  "/ia",
  "/atendimento",
  "/recepcionista",
  "/agenda",
  "/comandas",
  "/pacotes",
  "/clientes",
  "/avaliacoes",
  "/anamneses",
  "/documentacao",
  "/checklists",
  "/equipe",
  "/usuarios",
  "/permissoes",
  "/metas",
  "/comissoes",
  "/financeiro",
  "/notas",
  "/estoque",
  "/servicos",
  "/promocoes",
  "/fornecedores",
  "/marketing",
  "/cadastros",
  "/suporte",
  "/configuracoes",
];

export default async function PainelLayout({ children }: { children: React.ReactNode }) {
  const { session, tenant, access } = await requireTenant();
  const [catalog, moduleState, headerList] = await Promise.all([
    listPlatformPlans(),
    loadEffectiveSalonModulesDetailed(tenant.plan),
    headers(),
  ]);
  const modules = moduleState.effective;
  const notices = await loadSalonNotices(session.tenantId, tenant.city, {
    includeSuppliers: modules.suppliers,
  });
  const currentPlanName = planLabel(tenant.plan, catalog);
  const onboarding = modules.onboardingTours
    ? await loadOnboardingState(session, tenant, access)
    : null;
  const pathname = headerList.get("x-pathname") || "";
  const isMobilePhone = isMobilePhoneHeaders(headerList);
  if (isMobilePhone && modules.mobileApp) {
    redirect(mobileAppUrlForPanelPath(pathname));
  }
  const area = moduleFromPath(pathname);
  const allowed = area ? canAccess(access, area) : true;
  const pathModuleKey = moduleKeyForPanelPath(pathname);
  const moduleAllowed = pathModuleKey ? modules[pathModuleKey] !== false : true;
  const blockedReason =
    pathModuleKey && !moduleAllowed
      ? moduleState.global[pathModuleKey] === false
        ? "global"
        : "plan"
      : null;

  const visibleNavHrefs = NAV_HREFS.filter((href) => {
    const modKey = PANEL_PATH_TO_MODULE[href];
    if (modKey && !modules[modKey]) return false;
    return true;
  });

  return (
    <AppShell
      salon={tenant.name}
      userName={session.name}
      plan={currentPlanName}
      impersonatorName={session.impersonatorName}
      noticeCount={notices.noticeCount}
      allowedHrefs={allowedNavHrefs(access, visibleNavHrefs)}
      onboarding={onboarding}
    >
      {!moduleAllowed && pathModuleKey && blockedReason ? (
        <div className="mx-auto my-8 max-w-md rounded-2xl border border-line bg-paper p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
            <Lock size={22} />
          </div>
          <h1 className="mt-4 text-lg font-semibold text-ink">Módulo indisponível</h1>
          <p className="mt-1.5 text-sm text-ink-soft">
            {moduleDisabledMessage(pathModuleKey, blockedReason, currentPlanName)}
          </p>
          <Link
            href="/dashboard"
            className="mt-5 inline-flex h-10 items-center justify-center rounded-xl bg-wine px-4 text-sm font-medium text-white"
          >
            Voltar ao painel
          </Link>
        </div>
      ) : allowed ? (
        children
      ) : (
        <div className="rounded-xl border border-line bg-paper p-8 text-sm text-ink-soft">
          Sem permissão para abrir esta área. Peça ao proprietário para liberar o acesso em Permissões.
        </div>
      )}
    </AppShell>
  );
}
