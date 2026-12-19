import Link from "next/link";
import { ListChecks } from "lucide-react";
import { requireTenant } from "@/lib/tenant";
import { loadEffectiveSalonModules } from "@/lib/platform-modules-server";
import { loadChecklistsBoardData } from "@/lib/checklists-server";
import { ChecklistsBoard } from "@/components/checklists/checklists-board";

export const dynamic = "force-dynamic";

export default async function ChecklistsPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  const [{ session, tenant, access }, params] = await Promise.all([
    requireTenant(),
    searchParams,
  ]);
  const modules = await loadEffectiveSalonModules(tenant.plan);

  if (!modules.checklists) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-line bg-paper p-8 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-gold-soft/80 text-wine-deep">
          <ListChecks size={22} />
        </div>
        <h1 className="mt-4 text-lg font-semibold text-ink">Checklists desativado</h1>
        <p className="mt-1.5 text-sm text-ink-soft">
          O módulo de Checklists da Equipe está desativado pelo administrador da plataforma.
        </p>
        <Link
          href="/dashboard"
          className="mt-5 inline-flex h-10 items-center justify-center rounded-xl bg-wine px-4 text-sm font-medium text-white"
        >
          Voltar ao painel
        </Link>
      </div>
    );
  }

  const data = await loadChecklistsBoardData({
    tenantId: session.tenantId,
    access,
    dateParam: params.date,
  });

  return <ChecklistsBoard initialData={data} />;
}
