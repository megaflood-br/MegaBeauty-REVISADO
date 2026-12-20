"use server";

import { revalidatePath } from "next/cache";
import { ensureProfessionalCommissionRuleTable, prisma } from "@/lib/db";
import { requireTenant } from "@/lib/tenant";
import {
  expandResetScopes,
  isValidResetConfirmation,
  normalizeResetScopes,
  RESET_CONFIRMATION_PHRASE,
  type DataResetCounts,
  type DataResetScopeId,
} from "@/lib/data-reset";
import { loadDataResetCounts } from "@/lib/data-reset-server";

export type ResetTenantDataResult =
  | {
      ok: true;
      clearedScopes: DataResetScopeId[];
      totalDeleted: number;
      counts: DataResetCounts;
    }
  | {
      error: string;
    };

export async function resetTenantData(input: {
  scopes: string[];
  confirmation: string;
}): Promise<ResetTenantDataResult> {
  const { session, access } = await requireTenant();

  if (!access.isAdmin) {
    return { error: "Apenas administradores do salão podem limpar dados do sistema." };
  }

  if (!isValidResetConfirmation(input?.confirmation)) {
    return {
      error: `Digite exatamente "${RESET_CONFIRMATION_PHRASE}" para confirmar a limpeza.`,
    };
  }

  const normalized = normalizeResetScopes(Array.isArray(input?.scopes) ? input.scopes : []);
  if (normalized.length === 0) {
    return { error: "Selecione pelo menos uma categoria para limpar." };
  }

  const scopes = expandResetScopes(normalized);
  const scopeSet = new Set<DataResetScopeId>(scopes);
  const has = (id: DataResetScopeId) => scopeSet.has(id);
  const tenantId = session.tenantId;

  await ensureProfessionalCommissionRuleTable();

  let totalDeleted = 0;

  try {
    await prisma.$transaction(
      async (tx) => {
        // 1. Notas fiscais
        if (has("notas_fiscais")) {
          const r = await tx.fiscalInvoice.deleteMany({ where: { tenantId } });
          totalDeleted += r.count;
        }

        // 2. Pedidos a fornecedores feitos por este salão
        if (has("fornecedores")) {
          const r = await tx.supplierOrder.deleteMany({ where: { salonTenantId: tenantId } });
          totalDeleted += r.count;
        }

        // 3. Conversas e marketing
        if (has("atendimento")) {
          const r1 = await tx.marketingRecipient.deleteMany({ where: { tenantId } });
          const r2 = await tx.marketingCampaign.deleteMany({ where: { tenantId } });
          const r3 = await tx.campaignSend.deleteMany({ where: { tenantId } });
          const r4 = await tx.salonMarketingPost.deleteMany({ where: { tenantId } });
          const r5 = await tx.conversation.deleteMany({ where: { tenantId } });
          totalDeleted += r1.count + r2.count + r3.count + r4.count + r5.count;
        }

        // 4. Histórico de movimentações e solicitações de estoque
        if (has("movimentacoes_estoque")) {
          const r1 = await tx.stockMovement.deleteMany({ where: { tenantId } });
          const r2 = await tx.productRequest.deleteMany({ where: { tenantId } });
          totalDeleted += r1.count + r2.count;
        }

        // 5. Comissões e metas
        if (has("comissoes")) {
          const r1 = await tx.commission.deleteMany({ where: { tenantId } });
          const r2 = await tx.professionalGoal.deleteMany({ where: { tenantId } });
          totalDeleted += r1.count + r2.count;
        }

        // 6. Financeiro e caixa
        if (has("financeiro")) {
          const r = await tx.transaction.deleteMany({ where: { tenantId } });
          totalDeleted += r.count;
        }

        // 7. Comandas
        if (has("comandas")) {
          if (!has("financeiro")) {
            await tx.transaction.updateMany({
              where: { tenantId, comandaId: { not: null } },
              data: { comandaId: null },
            });
          }
          if (!has("comissoes")) {
            await tx.commission.updateMany({
              where: { tenantId, comandaId: { not: null } },
              data: { comandaId: null },
            });
          }
          if (!has("movimentacoes_estoque")) {
            await tx.stockMovement.updateMany({
              where: { tenantId, comandaId: { not: null } },
              data: { comandaId: null },
            });
          }
          if (!has("notas_fiscais")) {
            await tx.fiscalInvoice.updateMany({
              where: { tenantId, comandaId: { not: null } },
              data: { comandaId: null },
            });
          }
          if (!has("pacotes")) {
            await tx.clientPackageUsage.updateMany({
              where: { tenantId, comandaId: { not: null } },
              data: { comandaId: null },
            });
          }
          if (!has("agenda")) {
            await tx.appointment.updateMany({
              where: { tenantId, comandaId: { not: null } },
              data: { comandaId: null },
            });
          }
          const r = await tx.comanda.deleteMany({ where: { tenantId } });
          totalDeleted += r.count;
        }

        // 8. Agenda e bloqueios
        if (has("agenda")) {
          if (!has("comandas")) {
            await tx.comanda.updateMany({
              where: { tenantId, appointmentId: { not: null } },
              data: { appointmentId: null },
            });
          }
          if (!has("comissoes")) {
            await tx.commission.updateMany({
              where: { tenantId, appointmentId: { not: null } },
              data: { appointmentId: null },
            });
          }
          if (!has("financeiro")) {
            await tx.transaction.updateMany({
              where: { tenantId, appointmentId: { not: null } },
              data: { appointmentId: null },
            });
          }
          if (!has("movimentacoes_estoque")) {
            await tx.stockMovement.updateMany({
              where: { tenantId, appointmentId: { not: null } },
              data: { appointmentId: null },
            });
          }
          const r1 = await tx.scheduleBlock.deleteMany({ where: { tenantId } });
          const r2 = await tx.appointment.deleteMany({ where: { tenantId } });
          totalDeleted += r1.count + r2.count;
        }

        // 9. Pacotes (modelos e vendidos)
        if (has("pacotes")) {
          if (!has("comandas")) {
            await tx.comandaItem.updateMany({
              where: { comanda: { tenantId }, clientPackageItemId: { not: null } },
              data: { clientPackageItemId: null },
            });
          }
          const r1 = await tx.clientPackageUsage.deleteMany({ where: { tenantId } });
          const r2 = await tx.clientPackage.deleteMany({ where: { tenantId } });
          const r3 = await tx.package.deleteMany({ where: { tenantId } });
          totalDeleted += r1.count + r2.count + r3.count;
        }

        // 10. Promoções
        if (has("promocoes")) {
          const r = await tx.promotion.deleteMany({ where: { tenantId } });
          totalDeleted += r.count;
        }

        // 11. Documentação, POPs, modelos de anamnese e checklists
        if (has("documentacao")) {
          const r1 = await tx.checklistCompletion.deleteMany({ where: { tenantId } });
          const r2 = await tx.checklistAssignment.deleteMany({ where: { tenantId } });
          const r3 = await tx.checklist.deleteMany({ where: { tenantId } });
          const r4 = await tx.salonDocument.deleteMany({ where: { tenantId } });
          const r5 = await tx.salonPop.deleteMany({ where: { tenantId } });
          const r6 = await tx.anamnesis.deleteMany({ where: { tenantId } });
          const r7 = await tx.anamnesisForm.deleteMany({ where: { tenantId } });
          totalDeleted += r1.count + r2.count + r3.count + r4.count + r5.count + r6.count + r7.count;
        }

        // 12. Clientes, anamneses e cashback
        if (has("clientes")) {
          if (!has("pacotes")) {
            const rPkgUse = await tx.clientPackageUsage.deleteMany({ where: { tenantId } });
            const rPkg = await tx.clientPackage.deleteMany({ where: { tenantId } });
            totalDeleted += rPkgUse.count + rPkg.count;
          }
          if (!has("documentacao")) {
            const rAnam = await tx.anamnesis.deleteMany({ where: { tenantId } });
            totalDeleted += rAnam.count;
          }
          const rCash = await tx.cashbackMovement.deleteMany({ where: { tenantId } });
          if (!has("atendimento")) {
            await tx.marketingRecipient.deleteMany({ where: { tenantId } });
            await tx.conversation.updateMany({
              where: { tenantId, clientId: { not: null } },
              data: { clientId: null },
            });
          }
          if (!has("notas_fiscais")) {
            await tx.fiscalInvoice.updateMany({
              where: { tenantId, clientId: { not: null } },
              data: { clientId: null },
            });
          }
          await tx.client.updateMany({
            where: { tenantId, referredById: { not: null } },
            data: { referredById: null },
          });
          const rClients = await tx.client.deleteMany({ where: { tenantId } });
          totalDeleted += rCash.count + rClients.count;
        }

        // 13. Serviços e categorias
        if (has("servicos")) {
          if (!has("comandas")) {
            await tx.comandaItem.updateMany({
              where: { comanda: { tenantId }, serviceId: { not: null } },
              data: { serviceId: null },
            });
          }
          if (!has("pacotes")) {
            await tx.package.updateMany({
              where: { tenantId, serviceId: { not: null } },
              data: { serviceId: null },
            });
            await tx.packageItem.updateMany({
              where: { package: { tenantId }, serviceId: { not: null } },
              data: { serviceId: null },
            });
            await tx.clientPackageItem.updateMany({
              where: { clientPackage: { tenantId }, serviceId: { not: null } },
              data: { serviceId: null },
            });
          }
          if (!has("documentacao")) {
            await tx.salonPop.updateMany({
              where: { tenantId, serviceId: { not: null } },
              data: { serviceId: null },
            });
          }
          const r1 = await tx.service.deleteMany({ where: { tenantId } });
          const r2 = await tx.serviceCategory.deleteMany({ where: { tenantId } });
          totalDeleted += r1.count + r2.count;
        }

        // 14. Produtos, lotes e categorias
        if (has("produtos")) {
          if (!has("comandas")) {
            await tx.comandaItem.updateMany({
              where: { comanda: { tenantId }, productId: { not: null } },
              data: { productId: null },
            });
          }
          if (!has("pacotes")) {
            await tx.packageItem.updateMany({
              where: { package: { tenantId }, productId: { not: null } },
              data: { productId: null },
            });
            await tx.clientPackageItem.updateMany({
              where: { clientPackage: { tenantId }, productId: { not: null } },
              data: { productId: null },
            });
          }
          const r1 = await tx.productLot.deleteMany({ where: { tenantId } });
          const r2 = await tx.product.deleteMany({ where: { tenantId } });
          const r3 = await tx.productCategory.deleteMany({ where: { tenantId } });
          totalDeleted += r1.count + r2.count + r3.count;
        }

        // 15. Equipe (profissionais — preserva usuários de acesso)
        if (has("equipe")) {
          await tx.user.updateMany({
            where: { tenantId, professionalId: { not: null } },
            data: { professionalId: null },
          });
          if (!has("comandas")) {
            await tx.comanda.updateMany({
              where: { tenantId, professionalId: { not: null } },
              data: { professionalId: null },
            });
            await tx.comandaItem.updateMany({
              where: { comanda: { tenantId }, professionalId: { not: null } },
              data: { professionalId: null },
            });
          }
          if (!has("financeiro")) {
            await tx.transaction.updateMany({
              where: { tenantId, professionalId: { not: null } },
              data: { professionalId: null },
            });
          }
          if (!has("movimentacoes_estoque")) {
            await tx.productRequest.updateMany({
              where: { tenantId, professionalId: { not: null } },
              data: { professionalId: null },
            });
          }
          if (!has("clientes") && !has("documentacao")) {
            await tx.anamnesis.updateMany({
              where: { tenantId, professionalId: { not: null } },
              data: { professionalId: null },
            });
          }
          if (!has("documentacao")) {
            await tx.salonDocument.updateMany({
              where: { tenantId, professionalId: { not: null } },
              data: { professionalId: null },
            });
            await tx.checklistCompletion.deleteMany({ where: { tenantId } });
            await tx.checklistAssignment.deleteMany({ where: { tenantId } });
          }
          if (!has("pacotes") && !has("clientes")) {
            await tx.clientPackage.updateMany({
              where: { tenantId, sellerId: { not: null } },
              data: { sellerId: null },
            });
          }
          await tx.professionalCommissionRule.deleteMany({ where: { tenantId } });
          const r = await tx.professional.deleteMany({ where: { tenantId } });
          totalDeleted += r.count;
        }
      },
      { timeout: 30_000 },
    );
  } catch (err) {
    console.error("[resetTenantData] Falha ao limpar dados do tenant:", err);
    return {
      error: "Não foi possível concluir a limpeza dos dados selecionados. Nenhum dado foi alterado.",
    };
  }

  const pathsToRevalidate = [
    "/configuracoes",
    "/dashboard",
    "/agenda",
    "/comandas",
    "/clientes",
    "/financeiro",
    "/comissoes",
    "/metas",
    "/estoque",
    "/servicos",
    "/equipe",
    "/pacotes",
    "/promocoes",
    "/notas-fiscais",
    "/atendimento",
    "/marketing",
    "/documentacao",
    "/checklists",
    "/fornecedores",
  ];
  for (const path of pathsToRevalidate) {
    revalidatePath(path);
  }

  const counts = await loadDataResetCounts(tenantId);
  return {
    ok: true,
    clearedScopes: scopes,
    totalDeleted,
    counts,
  };
}
