import { requireTenant } from "@/lib/tenant";
import { canAccess } from "@/lib/permissions";
import { tenantCashbackConfig } from "@/lib/cashback";
import { parseSettingsTab } from "@/lib/settings";
import { SettingsBoard } from "@/components/configuracoes/settings-board";
import { tenantFiscalConfig } from "@/lib/fiscal";
import { maskSecret, resolvePlatformIntegrations } from "@/lib/integrations";
import { readWhatsAppLive } from "@/lib/whatsapp-live";
import { newMetaVerifyToken } from "@/lib/whatsapp-meta";
import { parseAgendaColorsConfig } from "@/lib/agenda-colors";
import { emptyDataResetCounts } from "@/lib/data-reset";
import { loadDataResetCounts } from "@/lib/data-reset-server";
import { moduleDisabledMessage } from "@/lib/platform-modules";
import { loadEffectiveSalonModulesDetailed } from "@/lib/platform-modules-server";
import { getTenantBookingCover, prisma } from "@/lib/db";

export default async function ConfigPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const { tenant, access } = await requireTenant();
  const params = await searchParams;
  const parsedTab = parseSettingsTab(params.tab);
  const canResetData = access.isAdmin;
  const activeTab = parsedTab === "limpar" && !canResetData ? "salao" : parsedTab;
  const fiscal = tenantFiscalConfig(tenant);
  const integrations = await resolvePlatformIntegrations();
  if (!tenant.metaVerifyToken) {
    await prisma.tenant.update({
      where: { id: tenant.id },
      data: { metaVerifyToken: newMetaVerifyToken() },
    });
  }
  const moduleState = await loadEffectiveSalonModulesDetailed(tenant.plan);
  const marketingWhatsappEnabled = moduleState.effective.marketingWhatsappLine;
  const marketingWhatsappDisabledMessage = marketingWhatsappEnabled
    ? undefined
    : moduleDisabledMessage(
        "marketingWhatsappLine",
        !moduleState.global.marketingWhatsappLine ? "global" : "plan",
        moduleState.planName,
      );
  const [whatsapp, resetCounts, services, bookingCoverUrl] = await Promise.all([
    readWhatsAppLive(tenant.id),
    activeTab === "limpar" && canResetData
      ? loadDataResetCounts(tenant.id)
      : Promise.resolve(emptyDataResetCounts()),
    activeTab === "whatsapp" && marketingWhatsappEnabled
      ? prisma.service.findMany({
          where: { tenantId: tenant.id, active: true },
          select: { id: true, name: true, category: { select: { name: true } } },
          orderBy: { name: "asc" },
        })
      : Promise.resolve([]),
    getTenantBookingCover(tenant.id),
  ]);
  return (
    <SettingsBoard
      tab={activeTab}
      salon={{
        name: tenant.name,
        tradeName: tenant.tradeName,
        phone: tenant.phone,
        email: tenant.email,
        address: tenant.address,
        city: tenant.city,
        openTime: tenant.openTime,
        closeTime: tenant.closeTime,
        workDays: tenant.workDays,
        slotMinutes: tenant.slotMinutes,
        reminderHours: tenant.reminderHours,
        slug: tenant.slug,
        logoUrl: tenant.logoUrl ?? "",
        bookingCoverUrl: bookingCoverUrl ?? "",
        technicalResponsible: tenant.technicalResponsible ?? "",
        technicalRegistry: tenant.technicalRegistry ?? "",
      }}
      cashback={tenantCashbackConfig(tenant)}
      fiscal={{
        ...fiscal,
        hasPlatformToken: integrations.hasContora,
        cscTokenMasked: tenant.fiscalCscToken ? maskSecret(tenant.fiscalCscToken) : "",
      }}
      whatsapp={whatsapp}
      marketingWhatsappEnabled={marketingWhatsappEnabled}
      marketingWhatsappDisabledMessage={marketingWhatsappDisabledMessage}
      services={services.map((s) => ({ id: s.id, name: s.name, categoryName: s.category?.name ?? null }))}
      agendaColors={parseAgendaColorsConfig(tenant.agendaColorsJson)}
      canEditColors={canAccess(access, "settings", "edit") || canAccess(access, "agenda", "edit")}
      canImport={canAccess(access, "clients", "create")}
      canResetData={canResetData}
      resetCounts={resetCounts}
    />
  );
}
