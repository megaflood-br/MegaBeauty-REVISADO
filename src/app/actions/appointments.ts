"use server";

import { revalidatePath } from "next/cache";
import { addMinutes } from "date-fns";
import { ensureAppointmentComandaColumn, ensureProfessionalCommissionRuleTable, prisma } from "@/lib/db";
import { checkPlatformModule } from "@/lib/platform-modules-server";
import { requireTenant } from "@/lib/tenant";
import { canAccess, canBlockAgendaSlots, canViewAllAgenda } from "@/lib/permissions";
import {
  groupAppointmentItemsByProfessional,
  hasConflict,
  overlaps,
  partitionProfessionalGroupsForEdit,
  professionalPerformsService,
  resolveBusyWindowForProfessional,
  validateScheduleBlockWindow,
  type AppointmentConflictInfo,
} from "@/lib/appointments";
import { resolveLinkedComanda } from "@/lib/comandas";
import { calculateCommission } from "@/lib/commissions";
import { nextStock, roundStockQty } from "@/lib/stock";
import { atTime, calendarDate, formatTime, minutesInTz } from "@/lib/dates";
import { validateWorkingSchedule } from "@/lib/work-days";
import { postLedgerEntry } from "@/lib/ledger";
import { applyCatalogPrice } from "@/lib/promotions";
import { loadPromoRules } from "@/lib/promo-load";
import { APPOINTMENT_STATUSES, type AppointmentStatus } from "@/lib/constants";
import { parseAgendaColorsConfig } from "@/lib/agenda-colors";
import { appointmentCampaignVars, safeDispatch } from "@/lib/dispatch-whatsapp-campaign";
import { safeNotifyAppointmentRescheduled, safeNotifyAppointmentStatusChange } from "@/lib/appointment-status-notify";
import { safeSendAppointmentPush } from "@/lib/web-push-server";

export type AppointmentItemInput = {
  serviceId: string;
  professionalId: string;
  time: string;
  durationMin: number;
};

async function loadBusy(tenantId: string, professionalId: string, excludeId?: string) {
  const rows = await prisma.appointment.findMany({
    where: {
      tenantId,
      status: { notIn: ["CANCELLED"] },
      ...(excludeId ? { id: { not: excludeId } } : {}),
      OR: [{ professionalId }, { items: { some: { professionalId } } }],
    },
    select: {
      id: true,
      professionalId: true,
      startAt: true,
      endAt: true,
      client: { select: { name: true } },
      items: {
        select: {
          professionalId: true,
          startAt: true,
          durationMin: true,
          service: { select: { name: true } },
        },
      },
    },
  });

  const busy: Array<{
    id: string;
    startAt: Date;
    endAt: Date;
    client: { name: string };
    serviceNames: string[];
  }> = [];

  for (const row of rows) {
    const win = resolveBusyWindowForProfessional(row, professionalId);
    if (!win) continue;
    busy.push({
      id: row.id,
      startAt: win.startAt,
      endAt: win.endAt,
      client: row.client,
      serviceNames: win.serviceNames,
    });
  }

  return busy;
}

async function loadBlocks(tenantId: string, professionalId: string, excludeId?: string) {
  return prisma.scheduleBlock.findMany({
    where: {
      tenantId,
      professionalId,
      ...(excludeId ? { id: { not: excludeId } } : {}),
    },
    select: { id: true, startAt: true, endAt: true, reason: true },
  });
}

function itemWindow(date: string, item: AppointmentItemInput) {
  const start = atTime(date, item.time);
  return { start, end: addMinutes(start, item.durationMin || 15) };
}

export async function createAppointment(formData: FormData) {
  const professionalId = String(formData.get("professionalId") ?? "");
  const clientId = String(formData.get("clientId") ?? "");
  const serviceId = String(formData.get("serviceId") ?? "");
  const startAt = new Date(String(formData.get("startAt") ?? ""));
  const notes = String(formData.get("notes") ?? "") || undefined;
  const time = formatTime(startAt);
  const date = calendarDate(startAt);

  return saveAppointment({
    clientId,
    date,
    status: "PENDING",
    notes,
    items: [{ serviceId, professionalId, time, durationMin: 0 }],
  });
}

export async function saveAppointment(payload: {
  id?: string;
  clientId: string;
  date: string;
  status: string;
  colorId?: string | null;
  notes?: string;
  allowOverlap?: boolean;
  items: AppointmentItemInput[];
}) {
  const { session, tenant, access } = await requireTenant();
  const items = payload.items.filter((item) => item.serviceId && item.professionalId && item.time);
  if (!payload.clientId) return { error: "Selecione um cliente." };
  if (items.length === 0) return { error: "Inclua pelo menos um serviço." };
  if (!canAccess(access, "agenda", payload.id ? "edit" : "create")) {
    return { error: "Sem permissão para alterar a agenda." };
  }
  if (!canViewAllAgenda(access)) {
    if (!access.professionalId || items.some((item) => item.professionalId !== access.professionalId)) {
      return { error: "Você só pode agendar na sua própria agenda." };
    }
  }

  const uniqueProfIds = Array.from(new Set(items.map((i) => i.professionalId)));
  const [services, professionals, existingAppointment] = await Promise.all([
    prisma.service.findMany({
      where: { tenantId: session.tenantId, id: { in: items.map((i) => i.serviceId) } },
    }),
    prisma.professional.findMany({
      where: { tenantId: session.tenantId, id: { in: uniqueProfIds } },
      select: {
        id: true,
        name: true,
        nickname: true,
        workStart: true,
        workEnd: true,
        workDays: true,
        serviceLinks: { select: { serviceId: true } },
      },
    }),
    payload.id
      ? prisma.appointment.findFirst({
          where: { id: payload.id, tenantId: session.tenantId },
          include: { items: { select: { professionalId: true, serviceId: true } } },
        })
      : Promise.resolve(null),
  ]);
  const byId = new Map(services.map((s) => [s.id, s]));
  const profById = new Map(
    professionals.map((p) => [
      p.id,
      {
        id: p.id,
        name: p.nickname || p.name,
        workStart: p.workStart,
        workEnd: p.workEnd,
        workDays: p.workDays,
        serviceIds: p.serviceLinks.map((link) => link.serviceId),
      },
    ]),
  );

  const resolved = items.map((item) => {
    const service = byId.get(item.serviceId);
    const durationMin = item.durationMin || service?.durationMin || 30;
    const { start, end } = itemWindow(payload.date, { ...item, durationMin });
    return { ...item, durationMin, start, end, service };
  });

  if (resolved.some((item) => !item.service)) return { error: "Serviço inválido." };

  const salonSchedule = {
    openTime: tenant.openTime,
    closeTime: tenant.closeTime,
    workDays: tenant.workDays,
  };

  const legacyPairs = new Set(
    (existingAppointment?.items ?? []).map(
      (item) => `${item.professionalId ?? existingAppointment?.professionalId ?? ""}:${item.serviceId}`,
    ),
  );
  for (const item of resolved) {
    const prof = profById.get(item.professionalId);
    if (!prof) return { error: "Profissional inválido." };
    const pairKey = `${item.professionalId}:${item.serviceId}`;
    if (!legacyPairs.has(pairKey) && !professionalPerformsService(prof, item.serviceId)) {
      return { error: `${prof.name} não realiza o serviço "${item.service!.name}".` };
    }
    const startMin = minutesInTz(item.start);
    const endMin = startMin + item.durationMin;
    const scheduleCheck = validateWorkingSchedule({
      date: payload.date,
      startMin,
      endMin,
      salon: salonSchedule,
      professional: prof,
    });
    if (!scheduleCheck.ok) {
      return { error: scheduleCheck.error };
    }
  }

  const conflictMap = new Map<string, AppointmentConflictInfo>();
  for (const item of resolved) {
    const [busy, blocks] = await Promise.all([
      loadBusy(session.tenantId, item.professionalId, payload.id),
      loadBlocks(session.tenantId, item.professionalId),
    ]);
    const matchingBlock = blocks.find((b) =>
      hasConflict({ start: item.start, end: item.end }, [{ start: b.startAt, end: b.endAt }]),
    );
    if (matchingBlock) {
      return {
        error: matchingBlock.reason
          ? `Este horário está bloqueado na agenda (${matchingBlock.reason}).`
          : "Este horário está bloqueado na agenda da profissional.",
      };
    }
    if (!payload.allowOverlap) {
      const profName = profById.get(item.professionalId)?.name ?? "Profissional";
      for (const existing of busy) {
        if (payload.id && existing.id === payload.id) continue;
        if (overlaps({ start: item.start, end: item.end }, { start: existing.startAt, end: existing.endAt })) {
          const conflictKey = `${existing.id}:${item.professionalId}`;
          if (!conflictMap.has(conflictKey)) {
            conflictMap.set(conflictKey, {
              id: existing.id,
              clientName: existing.client.name,
              professionalName: profName,
              startTime: formatTime(existing.startAt),
              endTime: formatTime(existing.endAt),
              services: existing.serviceNames,
            });
          }
        }
      }
    }
  }

  if (!payload.allowOverlap && conflictMap.size > 0) {
    return {
      conflict: true as const,
      conflicts: Array.from(conflictMap.values()),
      error: "Este horário conflita com outro agendamento do profissional.",
    };
  }

  const groups = groupAppointmentItemsByProfessional(resolved);

  const agendaColors = parseAgendaColorsConfig(tenant.agendaColorsJson);
  const requestedColorId = String(payload.colorId ?? "").trim() || null;
  const resolvedColorId =
    requestedColorId && agendaColors.custom.some((item) => item.id === requestedColorId)
      ? requestedColorId
      : null;

  const normalizedStatus = payload.status || "PENDING";
  const normalizedNotes = payload.notes || null;
  const promos = await loadPromoRules(session.tenantId);

  const buildItemRows = (appointmentId: string, groupItems: typeof resolved) =>
    groupItems.map((item) => ({
      appointmentId,
      serviceId: item.serviceId,
      professionalId: item.professionalId,
      startAt: item.start,
      durationMin: item.durationMin,
      priceCents: applyCatalogPrice(promos, payload.date, "SERVICE", item.serviceId, item.service!.priceCents)
        .priceCents,
    }));

  let primaryId = payload.id ?? "";
  let allIds: string[] = [];
  let previousStatus: string | null = null;
  let rescheduled = false;

  if (payload.id) {
    const existing = await prisma.appointment.findFirst({
      where: { id: payload.id, tenantId: session.tenantId },
    });
    if (!existing) return { error: "Agendamento não encontrado." };

    const { primary, additional } = partitionProfessionalGroupsForEdit(groups, existing.professionalId);
    previousStatus = existing.status;
    rescheduled =
      existing.startAt.getTime() !== primary.startAt.getTime() ||
      existing.professionalId !== primary.professionalId;

    const createdExtraIds = await prisma.$transaction(async (tx) => {
      await tx.appointment.update({
        where: { id: existing.id },
        data: {
          tenantId: session.tenantId,
          professionalId: primary.professionalId,
          clientId: payload.clientId,
          startAt: primary.startAt,
          endAt: primary.endAt,
          status: normalizedStatus,
          colorId: resolvedColorId,
          notes: normalizedNotes,
          source: existing.source,
        },
      });
      await tx.appointmentItem.deleteMany({ where: { appointmentId: existing.id } });
      await tx.appointmentItem.createMany({
        data: buildItemRows(existing.id, primary.items),
      });

      const extraIds: string[] = [];
      for (const extraGroup of additional) {
        const created = await tx.appointment.create({
          data: {
            tenantId: session.tenantId,
            professionalId: extraGroup.professionalId,
            clientId: payload.clientId,
            startAt: extraGroup.startAt,
            endAt: extraGroup.endAt,
            status: normalizedStatus,
            colorId: resolvedColorId,
            notes: normalizedNotes,
            source: existing.source,
          },
        });
        await tx.appointmentItem.createMany({
          data: buildItemRows(created.id, extraGroup.items),
        });
        extraIds.push(created.id);
      }
      return extraIds;
    });

    primaryId = existing.id;
    allIds = [existing.id, ...createdExtraIds];
  } else {
    const createdIds = await prisma.$transaction(async (tx) => {
      const ids: string[] = [];
      for (const group of groups) {
        const created = await tx.appointment.create({
          data: {
            tenantId: session.tenantId,
            professionalId: group.professionalId,
            clientId: payload.clientId,
            startAt: group.startAt,
            endAt: group.endAt,
            status: normalizedStatus,
            colorId: resolvedColorId,
            notes: normalizedNotes,
            source: "balcao",
          },
        });
        await tx.appointmentItem.createMany({
          data: buildItemRows(created.id, group.items),
        });
        ids.push(created.id);
      }
      return ids;
    });

    primaryId = createdIds[0];
    allIds = createdIds;
  }

  revalidatePath("/agenda");
  revalidatePath("/dashboard");
  revalidatePath("/atendimento");

  if (previousStatus && previousStatus !== normalizedStatus) {
    safeNotifyAppointmentStatusChange({
      tenantId: session.tenantId,
      appointmentId: primaryId,
      previousStatus,
      nextStatus: normalizedStatus,
    });
  } else if (previousStatus && rescheduled) {
    safeNotifyAppointmentRescheduled({
      tenantId: session.tenantId,
      appointmentId: primaryId,
      status: normalizedStatus,
    });
  } else if (!previousStatus) {
    const appointment = await prisma.appointment.findFirst({
      where: { id: primaryId, tenantId: session.tenantId },
      include: {
        client: { select: { id: true, name: true, phone: true } },
        professional: { select: { name: true } },
        items: { include: { service: { select: { name: true } } } },
      },
    });
    if (appointment?.client) {
      safeDispatch({
        tenantId: session.tenantId,
        trigger: "INFORMED",
        client: appointment.client,
        sentOn: appointment.id,
        vars: appointmentCampaignVars(appointment),
      });
      for (const group of groups) {
        const serviceNames = group.items.map((item) => item.service?.name).filter(Boolean).join(" + ");
        safeSendAppointmentPush({
          tenantId: session.tenantId,
          professionalIds: [group.professionalId],
          title: `Novo agendamento · ${formatTime(group.startAt)}`,
          body: `${appointment.client.name}${serviceNames ? ` · ${serviceNames}` : ""}`,
          url: `/agenda?date=${payload.date}`,
          tag: `appt-${primaryId}-${group.professionalId}`,
        });
      }
    }
  }

  return { ok: true as const, id: primaryId, ids: allIds };
}

export async function deleteAppointment(appointmentId: string) {
  await ensureAppointmentComandaColumn();
  const { session, access } = await requireTenant();
  if (!canAccess(access, "agenda", "remove")) return { error: "Sem permissão para excluir agendamentos." };
  const appointment = await prisma.appointment.findFirst({
    where: { id: appointmentId, tenantId: session.tenantId },
    include: {
      comanda: { select: { id: true, status: true, appointmentId: true } },
      groupedComanda: { select: { id: true, status: true, appointmentId: true } },
    },
  });
  if (!appointment) return { error: "Agendamento não encontrado." };
  const linkedComanda = resolveLinkedComanda(appointment);
  if (linkedComanda?.status === "CLOSED") {
    return { error: "Não é possível excluir: a comanda já foi fechada." };
  }
  if (!canViewAllAgenda(access) && (!access.professionalId || appointment.professionalId !== access.professionalId)) {
    return { error: "Você só pode alterar a sua própria agenda." };
  }
  if (linkedComanda) {
    const remainingLinked = await prisma.appointment.findMany({
      where: {
        tenantId: session.tenantId,
        id: { not: appointment.id },
        OR: [{ comandaId: linkedComanda.id }, { comanda: { id: linkedComanda.id } }],
      },
      orderBy: { startAt: "asc" },
      select: { id: true },
    });
    if (remainingLinked.length === 0) {
      await prisma.comanda.delete({ where: { id: linkedComanda.id } });
    } else if (appointment.comanda?.id === linkedComanda.id) {
      await prisma.comanda.update({
        where: { id: linkedComanda.id },
        data: { appointmentId: remainingLinked[0].id },
      });
    }
  }
  await prisma.appointment.delete({ where: { id: appointment.id } });
  revalidatePath("/agenda");
  revalidatePath("/comandas");
  return { ok: true };
}

export async function updateAppointmentStatus(appointmentId: string, status: string) {
  await ensureAppointmentComandaColumn();
  const { session, access } = await requireTenant();
  if (!canAccess(access, "agenda", "edit")) return { error: "Sem permissão para alterar a agenda." };
  if (!APPOINTMENT_STATUSES.includes(status as AppointmentStatus)) {
    return { error: "Status inválido." };
  }
  const appointment = await prisma.appointment.findFirst({
    where: { id: appointmentId, tenantId: session.tenantId },
    include: {
      items: { include: { service: { include: { products: true } } } },
      professional: true,
      commissions: true,
      comanda: { select: { id: true, status: true } },
      groupedComanda: { select: { id: true, status: true } },
    },
  });
  if (!appointment) return { error: "Agendamento não encontrado." };
  if (!canViewAllAgenda(access) && (!access.professionalId || appointment.professionalId !== access.professionalId)) {
    return { error: "Você só pode alterar a sua própria agenda." };
  }

  await prisma.appointment.update({
    where: { id: appointment.id },
    data: { status },
  });

  const linkedComanda = resolveLinkedComanda(appointment);
  if (status === "COMPLETED" && appointment.commissions.length === 0 && linkedComanda?.status !== "CLOSED") {
    const priceCents = appointment.items.reduce((sum, item) => sum + item.priceCents, 0);
    if (appointment.professional.receivesCommission) {
      await ensureProfessionalCommissionRuleTable();
      const profRules = await prisma.professionalCommissionRule
        .findMany({
          where: { tenantId: session.tenantId, professionalId: appointment.professionalId },
        })
        .catch(() => []);
      let totalCommissionCents = 0;
      for (const item of appointment.items) {
        const matchedRule =
          profRules.find(
            (r) => r.itemType === "SERVICE" && r.serviceId === item.serviceId,
          ) ?? null;
        const calc = calculateCommission({
          priceCents: item.priceCents,
          professionalPct: appointment.professional.commissionPct,
          servicePct: item.service.commissionPct,
          rule: matchedRule,
        });
        totalCommissionCents += calc.amountCents;
      }
      const effectivePercent =
        priceCents > 0
          ? Math.min(100, Math.round((totalCommissionCents / priceCents) * 100))
          : appointment.professional.commissionPct;

      await prisma.commission.create({
        data: {
          tenantId: session.tenantId,
          professionalId: appointment.professionalId,
          appointmentId: appointment.id,
          amountCents: totalCommissionCents,
          percent: effectivePercent,
        },
      });
    }

    await postLedgerEntry({
      tenantId: session.tenantId,
      type: "INCOME",
      category: "servico",
      amountCents: priceCents,
      methodCode: "PIX",
      description: appointment.items.map((item) => item.service.name).join(", "),
      appointmentId: appointment.id,
    });

    for (const item of appointment.items) {
      for (const usage of item.service.products) {
        const product = await prisma.product.findFirst({
          where: { id: usage.productId, tenantId: session.tenantId },
        });
        if (!product) continue;
        const qty = roundStockQty(usage.quantity);
        const stock = nextStock(product.stock, "OUT", qty);
        await prisma.product.update({ where: { id: product.id }, data: { stock } });
        await prisma.stockMovement.create({
          data: {
            tenantId: session.tenantId,
            productId: product.id,
            type: "OUT",
            quantity: qty,
            reason: `Uso em ${item.service.name}`,
            appointmentId: appointment.id,
          },
        });
      }
    }
  }

  if (appointment.status !== status) {
    safeNotifyAppointmentStatusChange({
      tenantId: session.tenantId,
      appointmentId: appointment.id,
      previousStatus: appointment.status,
      nextStatus: status,
    });
  }

  revalidatePath("/agenda");
  revalidatePath("/dashboard");
  revalidatePath("/atendimento");
  revalidatePath("/comissoes");
  revalidatePath("/estoque");
  revalidatePath("/financeiro");
  return { ok: true };
}

export async function saveScheduleBlock(payload: {
  id?: string;
  professionalId: string;
  date: string;
  startTime: string;
  endTime: string;
  reason?: string;
}) {
  const { session, access } = await requireTenant();
  const mod = await checkPlatformModule("agendaBlocks");
  if (!mod.ok) return { error: mod.error };
  if (!canBlockAgendaSlots(access)) {
    return { error: "Sem permissão para bloquear horários na agenda." };
  }

  const professionalId = String(payload.professionalId ?? "").trim();
  if (!professionalId) return { error: "Selecione a profissional." };

  const canManageAll = canViewAllAgenda(access);
  if (!canManageAll) {
    if (!access.professionalId || professionalId !== access.professionalId) {
      return { error: "Você só pode bloquear horários na sua própria agenda." };
    }
  }

  const windowCheck = validateScheduleBlockWindow({
    date: String(payload.date ?? ""),
    startTime: String(payload.startTime ?? ""),
    endTime: String(payload.endTime ?? ""),
  });
  if (!windowCheck.ok) return { error: windowCheck.error };

  const professional = await prisma.professional.findFirst({
    where: { id: professionalId, tenantId: session.tenantId, active: true },
    select: { id: true },
  });
  if (!professional) return { error: "Profissional não encontrada." };

  const startAt = atTime(payload.date.trim(), payload.startTime.trim());
  const endAt = atTime(payload.date.trim(), payload.endTime.trim());
  const reason = String(payload.reason ?? "").trim().slice(0, 140) || null;
  const id = payload.id?.trim() || undefined;

  if (id) {
    const existing = await prisma.scheduleBlock.findFirst({
      where: { id, tenantId: session.tenantId },
      select: { id: true, professionalId: true },
    });
    if (!existing) return { error: "Bloqueio não encontrado." };
    if (!canManageAll && existing.professionalId !== access.professionalId) {
      return { error: "Você só pode alterar bloqueios da sua própria agenda." };
    }
  }

  const [busy, existingBlocks] = await Promise.all([
    loadBusy(session.tenantId, professionalId),
    loadBlocks(session.tenantId, professionalId, id),
  ]);

  if (hasConflict({ start: startAt, end: endAt }, busy.map((b) => ({ id: b.id, start: b.startAt, end: b.endAt })))) {
    return { error: "Já existe um agendamento neste intervalo. Reagende ou cancele antes de bloquear." };
  }
  if (hasConflict({ id, start: startAt, end: endAt }, existingBlocks.map((b) => ({ id: b.id, start: b.startAt, end: b.endAt })))) {
    return { error: "Já existe um bloqueio neste intervalo para esta profissional." };
  }

  if (id) {
    await prisma.scheduleBlock.update({
      where: { id },
      data: { professionalId, startAt, endAt, reason },
    });
  } else {
    await prisma.scheduleBlock.create({
      data: {
        tenantId: session.tenantId,
        professionalId,
        startAt,
        endAt,
        reason,
        createdById: session.userId,
      },
    });
  }

  revalidatePath("/agenda");
  revalidatePath("/dashboard");
  revalidatePath("/atendimento");
  return { ok: true as const };
}

export async function deleteScheduleBlock(blockId: string) {
  const { session, access } = await requireTenant();
  const mod = await checkPlatformModule("agendaBlocks");
  if (!mod.ok) return { error: mod.error };
  if (!canBlockAgendaSlots(access)) {
    return { error: "Sem permissão para desbloquear horários na agenda." };
  }
  const id = String(blockId ?? "").trim();
  if (!id) return { error: "Bloqueio inválido." };

  const block = await prisma.scheduleBlock.findFirst({
    where: { id, tenantId: session.tenantId },
    select: { id: true, professionalId: true },
  });
  if (!block) return { error: "Bloqueio não encontrado." };

  if (!canViewAllAgenda(access)) {
    if (!access.professionalId || block.professionalId !== access.professionalId) {
      return { error: "Você só pode remover bloqueios da sua própria agenda." };
    }
  }

  await prisma.scheduleBlock.delete({ where: { id: block.id } });
  revalidatePath("/agenda");
  revalidatePath("/dashboard");
  revalidatePath("/atendimento");
  return { ok: true as const };
}
