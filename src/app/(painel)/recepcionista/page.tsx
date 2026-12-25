import { requireTenant } from "@/lib/tenant";
import { canAccess } from "@/lib/permissions";
import { readWhatsAppLive } from "@/lib/whatsapp-live";
import { ensureReceptionist, loadReceptionistCatalog, loadReceptionistConfig } from "@/lib/receptionist-runtime";
import { ReceptionistBoard } from "@/components/recepcionista/receptionist-board";
import { loadTenantAiQuota } from "@/lib/plan-limits-server";
import { loadEffectiveSalonModules } from "@/lib/platform-modules-server";

export default async function RecepcionistaPage() {
  const { session, access, tenant } = await requireTenant();
  await ensureReceptionist(session.tenantId);
  const [config, catalog, whatsapp, aiQuota, modules] = await Promise.all([
    loadReceptionistConfig(session.tenantId),
    loadReceptionistCatalog(session.tenantId),
    readWhatsAppLive(session.tenantId),
    loadTenantAiQuota(session.tenantId, tenant.plan),
    loadEffectiveSalonModules(tenant.plan),
  ]);

  const campaignIdSet = new Set(whatsapp.marketing.config.campaignServiceIds);
  const campaignServiceNames = catalog.services
    .filter((svc) => svc.id && campaignIdSet.has(svc.id))
    .map((svc) => svc.name);

  return (
    <ReceptionistBoard
      config={config}
      catalog={catalog}
      salonName={tenant.name}
      whatsappConnected={whatsapp.connected}
      marketingSummary={
        modules.marketingWhatsappLine
          ? {
              connected: whatsapp.marketing.connected,
              number: whatsapp.marketing.number,
              aiEnabled: whatsapp.marketing.config.aiEnabled,
              aiScopeMode: whatsapp.marketing.config.aiScopeMode,
              campaignServiceNames,
              officialReady: Boolean(whatsapp.marketing.resolvedOfficialDigits),
            }
          : undefined
      }
      aiQuota={aiQuota}
      canEdit={canAccess(access, "receptionist", "edit")}
    />
  );
}
