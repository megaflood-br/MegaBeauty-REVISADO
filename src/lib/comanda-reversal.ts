import { prisma } from "@/lib/db";
import {
  aggregateStockReversal,
  computeReopenedBalances,
  deleteComandaGuards,
} from "@/lib/comandas";

type TxClient = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

export type ComandaReversalRecord = {
  id: string;
  clientId: string;
  creditCents: number;
  appointmentId: string | null;
  client: { id: string; creditCents: number; cashbackCents: number } | null;
  appointment: { id: string; status: string } | null;
  groupedAppointments?: { id: string; status: string }[];
  stockMoves: { id: string; productId: string; type: string; quantity: number }[];
  packageUsages: {
    clientPackageId: string;
    quantity: number;
    clientPackageItem: {
      id: string;
      clientPackageId: string;
      totalQty: number;
      remainingQty: number;
    } | null;
  }[];
};

export async function reverseClosedComandaInTx(
  tx: TxClient,
  tenantId: string,
  comanda: ComandaReversalRecord,
) {
  if (comanda.packageUsages.length > 0) {
    const restoreByItemId = new Map<
      string,
      { totalQty: number; remainingQty: number; addQty: number; clientPackageId: string }
    >();
    const affectedPackageIds = new Set<string>();
    for (const usage of comanda.packageUsages) {
      affectedPackageIds.add(usage.clientPackageId);
      const item = usage.clientPackageItem;
      if (!item) continue;
      const prev = restoreByItemId.get(item.id);
      restoreByItemId.set(item.id, {
        totalQty: item.totalQty,
        remainingQty: item.remainingQty,
        addQty: (prev?.addQty ?? 0) + usage.quantity,
        clientPackageId: item.clientPackageId,
      });
    }

    for (const [pkgItemId, info] of restoreByItemId.entries()) {
      await tx.clientPackageItem.update({
        where: { id: pkgItemId },
        data: { remainingQty: Math.min(info.totalQty, info.remainingQty + info.addQty) },
      });
    }

    await tx.clientPackageUsage.deleteMany({
      where: { tenantId, comandaId: comanda.id },
    });

    for (const pkgId of affectedPackageIds) {
      const pkg = await tx.clientPackage.findFirst({
        where: { id: pkgId, tenantId },
        include: { items: { select: { remainingQty: true } } },
      });
      if (!pkg) continue;
      const nextRemaining = pkg.items.reduce((sum, item) => sum + item.remainingQty, 0);
      const nextStatus = pkg.status === "CANCELLED" ? "CANCELLED" : nextRemaining > 0 ? "ACTIVE" : "CONSUMED";
      await tx.clientPackage.update({
        where: { id: pkg.id },
        data: { remaining: nextRemaining, status: nextStatus },
      });
    }
  }

  const cashbackMovements = await tx.cashbackMovement.findMany({
    where: { tenantId, comandaId: comanda.id },
    select: { id: true, amountCents: true },
  });
  if (comanda.client && (comanda.creditCents > 0 || cashbackMovements.length > 0)) {
    const nextBalances = computeReopenedBalances({
      clientCreditCents: comanda.client.creditCents,
      clientCashbackCents: comanda.client.cashbackCents,
      comandaCreditCents: comanda.creditCents,
      cashbackMovements,
    });
    await tx.client.update({
      where: { id: comanda.client.id },
      data: nextBalances,
    });
    if (cashbackMovements.length > 0) {
      await tx.cashbackMovement.deleteMany({
        where: { tenantId, comandaId: comanda.id },
      });
    }
  }

  await tx.transaction.deleteMany({
    where: { tenantId, comandaId: comanda.id },
  });

  await tx.commission.deleteMany({
    where: { tenantId, comandaId: comanda.id, status: { not: "PAID" } },
  });

  if (comanda.stockMoves.length > 0) {
    const stockDeltas = aggregateStockReversal(comanda.stockMoves);
    for (const [productId, delta] of stockDeltas.entries()) {
      if (delta === 0) continue;
      const product = await tx.product.findFirst({
        where: { id: productId, tenantId },
        select: { id: true, stock: true },
      });
      if (!product) continue;
      await tx.product.update({
        where: { id: product.id },
        data: { stock: product.stock + delta },
      });
    }
    await tx.stockMovement.deleteMany({
      where: { tenantId, comandaId: comanda.id },
    });
  }

  const completedApptIds = new Set<string>();
  if (comanda.appointmentId && comanda.appointment?.status === "COMPLETED") {
    completedApptIds.add(comanda.appointmentId);
  }
  for (const groupedAppt of comanda.groupedAppointments ?? []) {
    if (groupedAppt.status === "COMPLETED") {
      completedApptIds.add(groupedAppt.id);
    }
  }
  if (completedApptIds.size > 0) {
    await tx.appointment.updateMany({
      where: { id: { in: [...completedApptIds] }, tenantId },
      data: { status: "CONFIRMED" },
    });
  }
}

export async function deleteComandaForTenant(tenantId: string, comandaId: string) {
  const id = String(comandaId ?? "").trim();
  if (!id) return { error: "Comanda inválida." } as const;

  return prisma.$transaction(async (tx) => {
    const comanda = await tx.comanda.findFirst({
      where: { id, tenantId },
      include: {
        client: true,
        appointment: { select: { id: true, status: true } },
        groupedAppointments: { select: { id: true, status: true } },
        commissions: { select: { id: true, status: true } },
        invoices: { select: { id: true, status: true } },
        stockMoves: { select: { id: true, productId: true, type: true, quantity: true } },
        packageUsages: {
          include: {
            clientPackageItem: {
              select: { id: true, clientPackageId: true, totalQty: true, remainingQty: true },
            },
          },
        },
      },
    });
    if (!comanda) return { error: "Comanda não encontrada." } as const;

    const guard = deleteComandaGuards({
      status: comanda.status,
      commissions: comanda.commissions,
      invoices: comanda.invoices,
    });
    if (!guard.ok) return { error: guard.error } as const;

    const claimed = await tx.comanda.updateMany({
      where: { id: comanda.id, tenantId, status: { not: "CANCELLED" } },
      data: {
        status: "CANCELLED",
        closedAt: null,
        paymentMethod: null,
        appointmentId: null,
      },
    });
    if (claimed.count === 0) {
      return { error: "Esta comanda já foi excluída." } as const;
    }

    await tx.appointment.updateMany({
      where: { tenantId, comandaId: comanda.id },
      data: { comandaId: null },
    });

    if (comanda.status === "CLOSED") {
      await reverseClosedComandaInTx(tx, tenantId, comanda);
    }

    return {
      ok: true as const,
      id: comanda.id,
      number: comanda.number,
      clientId: comanda.clientId,
    };
  });
}
