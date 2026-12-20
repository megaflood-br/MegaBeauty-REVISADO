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
import { prisma } from "@/lib/db";

export default async function ConfigPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const { session, tenant, access } = await requireTenant();
  const params = await searchParams;
  const fiscal = tenantFiscalConfig(tenant);
  const integrations = await resolvePlatformIntegrations();
  if (!tenant.metaVerifyToken) {
    await prisma.tenant.update({
      where: { id: tenant.id },
      data: { metaVerifyToken: newMetaVerifyToken() },
    });
  }
  const whatsapp = await readWhatsAppLive(tenant.id);
  return (
    <SettingsBoard
      tab={parseSettingsTab(params.tab)}
      salon={{
        name: tenant.name,
        tradeName: tenant.tradeName,
        phone: tenant.phone,
        email: tenant.email,
        address: tenant.address,
        city: tenant.city,
        openTime: tenant.openTime,
        closeTime: tenant.closeTime,
        reminderHours: tenant.reminderHours,
        slug: tenant.slug,
        logoUrl: tenant.logoUrl ?? "",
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
      agendaColors={parseAgendaColorsConfig(tenant.agendaColorsJson)}
      canEditColors={canAccess(access, "settings", "edit") || canAccess(access, "agenda", "edit")}
      canImport={canAccess(access, "clients", "create")}
    />
  );
}
