import { ensureProfessionalCommissionRuleTable, prisma } from "@/lib/db";
import { requireTenant } from "@/lib/tenant";
import { calendarDate, shiftCalendarDate } from "@/lib/dates";
import {
  parseProfessionalCommissionSettings,
  resolveCommissionRecordFinancials,
} from "@/lib/commissions";
import { CommissionBoard } from "@/components/comissoes/commission-board";
import type { CommissionRow } from "@/components/comissoes/types";
import { loadFinanceCatalog } from "@/lib/finance-catalog";
import { canManageCommissions, canViewAllCommissions } from "@/lib/permissions";

export default async function ComissoesPage() {
  const { session, tenant, access } = await requireTenant();
  await ensureProfessionalCommissionRuleTable();
  const today = calendarDate();
  const defaultFrom = shiftCalendarDate(today, -30);
  const canManage = canManageCommissions(access);
  const ownOnly = !canViewAllCommissions(access);
  const scopedProfessionalId = ownOnly ? access.professionalId ?? "__none__" : null;
  const [commissions, professionals, catalog] = await Promise.all([
    prisma.commission.findMany({
      where: {
        tenantId: session.tenantId,
        ...(scopedProfessionalId ? { professionalId: scopedProfessionalId } : {}),
      },
      include: {
        professional: true,
        appointment: {
          include: {
            client: true,
            items: { include: { service: { include: { products: { include: { product: true } } } } } },
            transactions: { select: { type: true, feeCents: true, amountCents: true } },
          },
        },
        comanda: {
          include: {
            client: true,
            items: {
              include: {
                service: { include: { products: { include: { product: true } } } },
                product: { select: { name: true, extraCostCents: true, commissionPct: true } },
              },
            },
            transactions: { select: { type: true, feeCents: true, amountCents: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.professional.findMany({
      where: {
        tenantId: session.tenantId,
        ...(scopedProfessionalId ? { id: scopedProfessionalId } : {}),
      },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        phone: true,
        commissionPct: true,
        receivesCommission: true,
        commissionSettingsJson: true,
      },
    }),
    loadFinanceCatalog(session.tenantId),
  ]);

  const usedItemsByComanda = new Map<string, Set<string>>();

  const rows: CommissionRow[] = commissions.map((c) => {
    const client = c.appointment?.client ?? c.comanda?.client;
    let matchedItemId: string | null = null;
    if (c.comanda?.items?.length) {
      let used = usedItemsByComanda.get(c.comanda.id);
      if (!used) {
        used = new Set<string>();
        usedItemsByComanda.set(c.comanda.id, used);
      }
      const candidate =
        c.comanda.items.find(
          (item) =>
            !used.has(item.id) &&
            item.type === "SERVICE" &&
            (item.professionalId === c.professionalId || !item.professionalId),
        ) ??
        c.comanda.items.find(
          (item) =>
            !used.has(item.id) &&
            (item.professionalId === c.professionalId || !item.professionalId),
        ) ??
        c.comanda.items.find((item) => !used.has(item.id)) ??
        null;
      if (candidate) {
        used.add(candidate.id);
        matchedItemId = candidate.id;
      }
    }

    const fin = resolveCommissionRecordFinancials(c, matchedItemId);
    const occurred = c.appointment?.startAt ?? c.comanda?.occurredAt ?? c.createdAt;
    return {
      id: c.id,
      date: calendarDate(occurred),
      professionalId: c.professionalId,
      professionalName: c.professional.name,
      clientName: client?.name ?? "Avulsa",
      clientId: client?.id ?? null,
      refLabel: c.comanda ? `#${c.comanda.number}` : null,
      refHref: c.comanda ? `/comandas/${c.comanda.id}` : null,
      serviceName: fin.serviceName,
      quantity: fin.quantity,
      extraCostCents: fin.extraCostCents,
      feeCents: fin.feeCents,
      cardFeeCents: fin.cardFeeCents,
      adminFeeCents: fin.adminFeeCents,
      feePct: fin.feePct,
      percent: c.percent,
      typeLabel: fin.typeLabel,
      assistantDiscountCents: fin.assistantDiscountCents,
      consumedCents: fin.consumedCents,
      consumedItems: fin.consumedItems,
      amountCents: c.amountCents,
      availableCents: fin.availableCents,
      status: c.status === "PAID" ? "PAID" : "PENDING",
    };
  });

  return (
    <CommissionBoard
      salonName={tenant.name}
      rows={rows}
      professionals={professionals.map((p) => ({
        id: p.id,
        name: p.name,
        phone: p.phone,
        commissionPct: p.commissionPct,
        receivesCommission: p.receivesCommission,
        commissionSettings: parseProfessionalCommissionSettings(p.commissionSettingsJson),
      }))}
      accounts={catalog.accounts}
      methods={catalog.methods}
      defaultFrom={defaultFrom}
      defaultTo={today}
      canManage={canManage}
      ownOnly={ownOnly}
    />
  );
}
