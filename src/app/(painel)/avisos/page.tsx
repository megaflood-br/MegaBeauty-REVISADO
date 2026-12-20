import { requireTenant } from "@/lib/tenant";
import { loadSalonNotices } from "@/lib/salon-notices";
import { loadEffectiveSalonModules } from "@/lib/platform-modules-server";
import { LowStockAlert, SalonCityHint, SupplierDealStrip } from "@/components/avisos/salon-alerts";
import { canAccess, resolveDashboardWidgets } from "@/lib/permissions";

export default async function AvisosPage() {
  const { tenant, access } = await requireTenant();
  const widgets = resolveDashboardWidgets(access);
  const modules = await loadEffectiveSalonModules(tenant.plan);
  const canSeeStock = canAccess(access, "stock") || widgets.stockAlerts;
  const canSeeSuppliers = modules.suppliers && canAccess(access, "suppliers");
  const notices = canSeeStock || canSeeSuppliers
    ? await loadSalonNotices(tenant.id, tenant.city, {
        includeSuppliers: canSeeSuppliers,
      })
    : { city: "", restock: [], deals: [] };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-3xl">Avisos</h1>
        <p className="mt-1 text-sm text-ink-soft">
          {canSeeSuppliers
            ? "Estoque baixo e ofertas dos fornecedores da sua região. Sem toast: o aviso fica aqui até você agir."
            : "Avisos operacionais liberados para o seu perfil."}
        </p>
      </div>
      {canSeeSuppliers ? <SalonCityHint city={notices.city} /> : null}
      {canSeeStock ? <LowStockAlert items={notices.restock} always showSuppliers={canSeeSuppliers} /> : null}
      {canSeeSuppliers ? <SupplierDealStrip deals={notices.deals} always salonCity={notices.city} /> : null}
      {!canSeeStock && !canSeeSuppliers ? (
        <p className="rounded-xl border border-line bg-paper p-5 text-sm text-ink-soft">
          Nenhum aviso disponível para o seu nível de acesso.
        </p>
      ) : null}
    </div>
  );
}
