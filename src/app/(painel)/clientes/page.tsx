import { requireTenant } from "@/lib/tenant";
import { ClientBoard } from "@/components/clientes/client-board";
import { shouldHidePhones } from "@/lib/permissions";
import {
  CLIENTS_PAGE_SIZE,
  listTenantClientTags,
  queryTenantClientsPage,
} from "@/lib/clients-list";

export default async function ClientesPage() {
  const { session, access } = await requireTenant();
  const hidePhones = shouldHidePhones(access);

  const [initialPage, tags] = await Promise.all([
    queryTenantClientsPage({
      tenantId: session.tenantId,
      hidePhones,
      filters: { page: 1, pageSize: CLIENTS_PAGE_SIZE },
    }),
    listTenantClientTags(session.tenantId),
  ]);

  return (
    <ClientBoard
      clients={initialPage.clients}
      totalCount={initialPage.totalCount}
      filteredCount={initialPage.filteredCount}
      totalPages={initialPage.totalPages}
      pageSize={initialPage.pageSize}
      tags={tags}
      hidePhones={hidePhones}
    />
  );
}
