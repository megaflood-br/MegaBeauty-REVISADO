import { prisma } from "@/lib/db";
import { requireTenant } from "@/lib/tenant";
import { loadSalonNotices } from "@/lib/salon-notices";
import { loadEffectiveSalonModules } from "@/lib/platform-modules-server";
import { LowStockAlert, SalonCityHint, SupplierDealStrip } from "@/components/avisos/salon-alerts";
import { ManualPushPanel } from "@/components/avisos/manual-push-panel";
import { canAccess, resolveDashboardWidgets } from "@/lib/permissions";
import { listTenantPushOverview } from "@/lib/web-push-server";

export default async function AvisosPage() {
  const { session, tenant, access } = await requireTenant();
  const widgets = resolveDashboardWidgets(access);
  const modules = await loadEffectiveSalonModules(tenant.plan);
  const canSeeStock = canAccess(access, "stock") || widgets.stockAlerts;
  const canSeeSuppliers = modules.suppliers && canAccess(access, "suppliers");
  const canBroadcast =
    access.isAdmin ||
    canAccess(access, "settings", "edit") ||
    canAccess(access, "agenda", "edit");

  const [notices, pushOverview, users] = await Promise.all([
    canSeeStock || canSeeSuppliers
      ? loadSalonNotices(tenant.id, tenant.city, {
          includeSuppliers: canSeeSuppliers,
        })
      : Promise.resolve({ city: "", restock: [], deals: [] }),
    listTenantPushOverview(tenant.id, session.userId),
    prisma.user.findMany({
      where: { tenantId: tenant.id, active: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true, role: true },
    }),
  ]);

  const teamMembers = users.map((user) => ({
    id: user.id,
    name: user.name,
    role: user.role,
    deviceCount: pushOverview.devicesByUserId[user.id] ?? 0,
  }));

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-3xl">Avisos e Notificações</h1>
        <p className="mt-1 text-sm text-ink-soft">
          Notificações no topo do celular da equipe, alertas de estoque e avisos operacionais do salão.
        </p>
      </div>

      <ManualPushPanel
        totalDevices={pushOverview.totalDevices}
        myDeviceCount={pushOverview.myDeviceCount}
        canBroadcast={canBroadcast}
        teamMembers={teamMembers}
        recentLogs={pushOverview.recentLogs}
      />

      {canSeeSuppliers ? <SalonCityHint city={notices.city} /> : null}
      {canSeeStock ? <LowStockAlert items={notices.restock} always showSuppliers={canSeeSuppliers} /> : null}
      {canSeeSuppliers ? <SupplierDealStrip deals={notices.deals} always salonCity={notices.city} /> : null}
    </div>
  );
}
