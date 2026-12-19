import { requireTenant } from "@/lib/tenant";
import { loadSalonNotices } from "@/lib/salon-notices";
import { loadEffectiveSalonModules } from "@/lib/platform-modules-server";
import { LowStockAlert, SalonCityHint, SupplierDealStrip } from "@/components/avisos/salon-alerts";

export default async function AvisosPage() {
  const { tenant } = await requireTenant();
  const modules = await loadEffectiveSalonModules(tenant.plan);
  const notices = await loadSalonNotices(tenant.id, tenant.city, {
    includeSuppliers: modules.suppliers,
  });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-3xl">Avisos</h1>
        <p className="mt-1 text-sm text-ink-soft">
          {modules.suppliers
            ? "Estoque baixo e ofertas dos fornecedores da sua região. Sem toast: o aviso fica aqui até você agir."
            : "Avisos de estoque baixo do salão. Sem toast: o aviso fica aqui até você agir."}
        </p>
      </div>
      {modules.suppliers ? <SalonCityHint city={notices.city} /> : null}
      <LowStockAlert items={notices.restock} always showSuppliers={modules.suppliers} />
      {modules.suppliers ? <SupplierDealStrip deals={notices.deals} always salonCity={notices.city} /> : null}
    </div>
  );
}
