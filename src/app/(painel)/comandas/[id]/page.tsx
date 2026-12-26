import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireTenant } from "@/lib/tenant";
import { Badge, Button, Card } from "@/components/ui";
import { emitComandaInvoice } from "@/app/actions/fiscal";
import { displayPhoneBR, formAction } from "@/lib/utils";
import { formatBRL } from "@/lib/money";
import { formatStockQty, roundStockQty } from "@/lib/stock";
import { comandaSubtotal, comandaTotal, formatComandaPaymentsSummary, itemLineTotal } from "@/lib/comandas";
import { COMANDA_STATUS_COLOR, COMANDA_STATUS_LABEL, type ComandaStatus } from "@/lib/constants";
import { loadFinanceCatalog } from "@/lib/finance-catalog";
import { calendarDate, formatShortDate } from "@/lib/dates";
import { decorateCatalogItem } from "@/lib/promotions";
import { loadPromoRules } from "@/lib/promo-load";
import { financeMethodLabel } from "@/lib/finance";
import { canAccess, canReopenComandas, shouldHidePhones } from "@/lib/permissions";
import { loadClientActivePackageBalances } from "@/lib/packages";
import { ReopenComandaButton } from "@/components/comandas/reopen-comanda-button";
import { DeleteComandaButton } from "@/components/comandas/delete-comanda-button";
import {
  CloseComandaForm,
  ComandaAddItemCards,
  ComandaItemPriceCell,
  RemoveComandaItemButton,
} from "@/components/comandas/comanda-detail-controls";
import { ComandaReviewCard } from "@/components/comandas/comanda-review-card";
import { ensureReviewsTables } from "@/lib/db";
import { resolvePlatformIntegrations } from "@/lib/integrations";
import { buildReviewPublicUrl } from "@/lib/review-dispatch";
import { FlaskConical, Package } from "lucide-react";

export default async function ComandaPage({ params }: { params: Promise<{ id: string }> }) {
  await ensureReviewsTables();
  const { session, access } = await requireTenant();
  const { id } = await params;
  const [comanda, services, products, professionals, catalog, promos, server] = await Promise.all([
    prisma.comanda.findFirst({
      where: { id, tenantId: session.tenantId },
      include: {
        client: true,
        professional: true,
        appointment: true,
        reviewInvite: {
          include: {
            reviews: {
              include: {
                professional: { select: { name: true, nickname: true } },
              },
            },
          },
        },
        items: {
          include: {
            professional: true,
            service: {
              include: {
                products: {
                  include: {
                    product: { select: { id: true, name: true, unit: true } },
                  },
                },
              },
            },
            clientPackageItem: { include: { clientPackage: { select: { number: true, name: true } } } },
          },
        },
        stockMoves: {
          include: { product: { select: { id: true, name: true, unit: true } } },
          orderBy: { createdAt: "desc" },
        },
        transactions: {
          where: { type: "INCOME" },
          orderBy: { createdAt: "asc" },
          select: {
            id: true,
            method: true,
            amountCents: true,
            paymentMethodConfig: { select: { name: true } },
          },
        },
      },
    }),
    prisma.service.findMany({ where: { tenantId: session.tenantId, active: true }, orderBy: { name: "asc" } }),
    prisma.product.findMany({ where: { tenantId: session.tenantId, active: true }, orderBy: { name: "asc" } }),
    prisma.professional.findMany({ where: { tenantId: session.tenantId, active: true }, orderBy: { name: "asc" } }),
    loadFinanceCatalog(session.tenantId),
    loadPromoRules(session.tenantId),
    resolvePlatformIntegrations(),
  ]);
  if (!comanda) notFound();
  const balancesMap = await loadClientActivePackageBalances(session.tenantId, comanda.clientId);
  const clientBalances = balancesMap[comanda.clientId] ?? [];
  const onDate = calendarDate(comanda.occurredAt);
  const pricedServices = services.map((service) => decorateCatalogItem(promos, onDate, "SERVICE", service));
  const pricedProducts = products.map((product) =>
    decorateCatalogItem(promos, onDate, "PRODUCT", { id: product.id, name: product.name, priceCents: product.saleCents }),
  );

  const open = comanda.status === "OPEN";
  const closed = comanda.status === "CLOSED";
  const cancelled = comanda.status === "CANCELLED";
  const canEdit = canAccess(access, "comandas", "edit");
  const canRemove = !cancelled && canAccess(access, "comandas", "remove");
  const canReopen = closed && canReopenComandas(access);
  const subtotal = comandaSubtotal(comanda.items);
  const total = comandaTotal({
    items: comanda.items,
    discountCents: comanda.discountCents,
    creditCents: comanda.creditCents,
    cashbackCents: comanda.cashbackCents,
  });

  const plannedConsumptions = (() => {
    const map = new Map<string, { name: string; unit: string; quantity: number }>();
    for (const item of comanda.items) {
      if (!item.service?.products?.length) continue;
      for (const usage of item.service.products) {
        const qty = roundStockQty(usage.quantity * (Number(item.quantity) || 1));
        if (qty <= 0) continue;
        const prev = map.get(usage.productId);
        map.set(usage.productId, {
          name: usage.product.name,
          unit: usage.product.unit,
          quantity: roundStockQty((prev?.quantity ?? 0) + qty),
        });
      }
    }
    return [...map.values()];
  })();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm text-ink-soft">
            <Link href="/comandas" className="text-wine">
              Comandas
            </Link>
          </p>
          <h1 className="font-display text-3xl">Comanda #{comanda.number}</h1>
          <p className="text-ink-soft">
            {comanda.client.name} · {displayPhoneBR(comanda.client.phone, shouldHidePhones(access))}
            {comanda.professional ? ` · ${comanda.professional.name}` : ""}
          </p>
          {open && !canEdit ? (
            <p className="mt-1 text-sm text-ink-soft">Consulta apenas. Incluir itens e fechar a comanda ficam com quem tem permissão.</p>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge color={COMANDA_STATUS_COLOR[comanda.status as ComandaStatus]}>
            {COMANDA_STATUS_LABEL[comanda.status as ComandaStatus]}
          </Badge>
          {canRemove ? (
            <DeleteComandaButton
              comandaId={comanda.id}
              comandaNumber={comanda.number}
              comandaStatus={comanda.status}
              redirectTo="/comandas"
            />
          ) : null}
        </div>
      </div>

      {open && clientBalances.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900">
          <Package size={16} className="shrink-0 text-blue-600" />
          <span className="font-medium">Pacotes disponíveis deste cliente:</span>
          {clientBalances.map((b) => (
            <span key={b.id} className="rounded-md bg-white px-2 py-0.5 text-xs font-medium text-blue-700">
              {b.description} (#{b.packageNumber}) · Saldo: {b.remainingQty}
            </span>
          ))}
        </div>
      ) : null}

      <Card className="overflow-hidden p-0">
        <table className="w-full text-sm">
          <thead className="bg-sand text-left">
            <tr>
              <th className="px-4 py-3">Item</th>
              <th>Tipo</th>
              <th>Profissional</th>
              <th>Qtd</th>
              <th>Valor</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {comanda.items.map((item) => (
              <tr key={item.id} className="border-t border-line">
                <td className="px-4 py-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span>{item.description}</span>
                    {item.clientPackageItem ? (
                      <span className="inline-flex items-center gap-1 rounded-md bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-700">
                        <Package size={12} />
                        Pacote #{item.clientPackageItem.clientPackage.number}
                      </span>
                    ) : null}
                  </div>
                </td>
                <td>{item.type === "SERVICE" ? "Serviço" : "Produto"}</td>
                <td>{item.professional?.name ?? "—"}</td>
                <td>{item.quantity}</td>
                <td>
                  <ComandaItemPriceCell
                    itemId={item.id}
                    priceCents={item.priceCents}
                    lineTotalCents={itemLineTotal(item)}
                    quantity={item.quantity}
                    editable={open && canEdit && !item.clientPackageItem}
                  />
                </td>
                <td>
                  {open && canEdit ? <RemoveComandaItemButton itemId={item.id} /> : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      {open && canEdit ? (
        <ComandaAddItemCards
          comandaId={comanda.id}
          defaultProfessionalId={comanda.professionalId ?? ""}
          services={pricedServices.map((s) => ({
            id: s.id,
            name: s.name,
            priceCents: s.priceCents,
            promoPriceCents: s.promoPriceCents,
            promoName: s.promoName,
          }))}
          products={pricedProducts.map((p) => ({
            id: p.id,
            name: p.name,
            priceCents: p.priceCents,
            promoPriceCents: p.promoPriceCents,
            promoName: p.promoName,
          }))}
          professionals={professionals.map((p) => ({ id: p.id, name: p.name }))}
        />
      ) : null}

      <Card>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="text-sm">
            <div>Subtotal {formatBRL(subtotal)}</div>
            {comanda.discountCents ? <div>Desconto {formatBRL(comanda.discountCents)}</div> : null}
            {comanda.creditCents ? <div>Crédito {formatBRL(comanda.creditCents)}</div> : null}
            {comanda.cashbackCents ? <div>Cashback {formatBRL(comanda.cashbackCents)}</div> : null}
            <div className="font-display text-3xl">{formatBRL(total)}</div>
          </div>
          {open && canEdit ? (
            <CloseComandaForm
              comandaId={comanda.id}
              totalCents={total}
              defaultDiscountCents={comanda.discountCents}
              comandaDate={onDate}
              methods={catalog.methods
                .filter((m) => m.active)
                .map((m) => ({
                  id: m.id,
                  code: m.code,
                  name: m.name,
                  accountName: m.accountName,
                }))}
            />
          ) : null}
          {closed ? (
            <div className="flex flex-wrap items-center gap-3">
              <p className="text-sm text-ink-soft tabular-nums">
                Paga via{" "}
                {comanda.transactions.length > 0
                  ? formatComandaPaymentsSummary(
                      comanda.transactions.map((tx) => ({
                        label: financeMethodLabel(
                          tx.method,
                          tx.paymentMethodConfig?.name ??
                            catalog.methods.find((m) => m.code === tx.method)?.name,
                        ),
                        amountCents: tx.amountCents,
                      })),
                      formatBRL,
                    )
                  : financeMethodLabel(
                      comanda.paymentMethod ?? "",
                      catalog.methods.find((m) => m.code === comanda.paymentMethod)?.name,
                    )}
                {comanda.closedAt ? ` · Fechada em ${formatShortDate(comanda.closedAt)}` : ""}
              </p>
              {canReopen ? (
                <ReopenComandaButton comandaId={comanda.id} comandaNumber={comanda.number} />
              ) : null}
              {canEdit ? (
                <form action={formAction(emitComandaInvoice)}>
                  <input type="hidden" name="comandaId" value={comanda.id} />
                  <Button type="submit" variant="outline">
                    Emitir nota
                  </Button>
                </form>
              ) : null}
              <Link href="/notas" className="text-sm font-medium text-wine">
                Ver notas
              </Link>
            </div>
          ) : null}
          {cancelled ? (
            <p className="text-sm text-ink-soft">Esta comanda foi excluída e não entra nos totais do caixa.</p>
          ) : null}
        </div>
        {open && plannedConsumptions.length > 0 ? (
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-3 text-xs text-ink-soft">
            <FlaskConical size={14} className="shrink-0 text-blue-600" />
            <span className="font-medium text-ink">Baixa automática ao fechar:</span>
            {plannedConsumptions.map((row) => (
              <span key={row.name} className="rounded-md bg-slate-100 px-2 py-0.5 text-ink">
                {row.name} ({formatStockQty(row.quantity, row.unit)})
              </span>
            ))}
          </div>
        ) : null}
        {closed && comanda.stockMoves.length > 0 ? (
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-3 text-xs text-ink-soft">
            <FlaskConical size={14} className="shrink-0 text-emerald-600" />
            <span className="font-medium text-ink">Baixas de estoque realizadas:</span>
            {comanda.stockMoves.map((move) => (
              <span key={move.id} className="rounded-md bg-emerald-50 px-2 py-0.5 text-emerald-800">
                {move.product.name} (−{formatStockQty(move.quantity, move.product.unit)})
              </span>
            ))}
          </div>
        ) : null}
        {closed ? (
          <ComandaReviewCard
            comandaId={comanda.id}
            canSend={canEdit || canAccess(access, "reviews", "create")}
            invite={
              comanda.reviewInvite
                ? {
                    status: comanda.reviewInvite.status,
                    publicLink: buildReviewPublicUrl(server.publicAppUrl, comanda.reviewInvite.token),
                    googleClicked: Boolean(comanda.reviewInvite.googleClickedAt),
                    reviews: comanda.reviewInvite.reviews.map((r) => ({
                      professionalName: r.professional.nickname || r.professional.name,
                      rating: r.rating,
                      comment: r.comment,
                    })),
                  }
                : null
            }
          />
        ) : null}
      </Card>
    </div>
  );
}
