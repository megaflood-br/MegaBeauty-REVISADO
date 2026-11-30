"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireTenant } from "@/lib/tenant";
import { canAccess, canViewAllChecklists } from "@/lib/permissions";
import {
  checklistPeriodKey,
  normalizeChecklistCategory,
  normalizeChecklistFrequency,
} from "@/lib/checklists";
import { calendarDate, parseDateParam } from "@/lib/dates";

type ItemInput = {
  id?: string;
  title: string;
  required?: boolean;
};

function parseItemsInput(formData: FormData): ItemInput[] {
  const rawJson = String(formData.get("itemsJson") ?? "").trim();
  if (rawJson) {
    try {
      const parsed = JSON.parse(rawJson) as unknown;
      if (Array.isArray(parsed)) {
        return parsed
          .map((row) => {
            const rec = (row ?? {}) as Record<string, unknown>;
            return {
              id: typeof rec.id === "string" && rec.id.trim() ? rec.id.trim() : undefined,
              title: String(rec.title ?? "").trim(),
              required: rec.required !== false,
            };
          })
          .filter((item) => item.title.length > 0);
      }
    } catch {
      // fall through to line-based parsing
    }
  }

  const multi = formData
    .getAll("itemTitle")
    .map((v) => String(v ?? "").trim())
    .filter(Boolean);
  if (multi.length > 0) {
    return multi.map((title) => ({ title, required: true }));
  }

  const lines = String(formData.get("itemsText") ?? "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  return lines.map((title) => ({ title, required: true }));
}

export async function saveChecklist(formData: FormData) {
  const { session, access } = await requireTenant();
  const id = String(formData.get("id") ?? "").trim();

  if (id) {
    if (!canAccess(access, "checklists", "edit")) {
      return { error: "Sem permissão para editar checklists." };
    }
  } else if (!canAccess(access, "checklists", "create")) {
    return { error: "Sem permissão para criar checklists." };
  }

  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim() || null;
  const category = normalizeChecklistCategory(String(formData.get("category") ?? ""));
  const frequency = normalizeChecklistFrequency(String(formData.get("frequency") ?? ""));
  const rawDue = String(formData.get("dueTime") ?? "").trim();
  const dueTime = /^\d{2}:\d{2}$/.test(rawDue) ? rawDue : null;
  const items = parseItemsInput(formData);

  const rawProfessionalIds = Array.from(
    new Set(
      formData
        .getAll("professionalId")
        .map((v) => String(v ?? "").trim())
        .filter(Boolean),
    ),
  );

  if (!title) return { error: "Informe o nome do checklist." };
  if (items.length === 0) return { error: "Adicione pelo menos uma tarefa ao checklist." };

  const validProfessionals = rawProfessionalIds.length
    ? await prisma.professional.findMany({
        where: { tenantId: session.tenantId, id: { in: rawProfessionalIds } },
        select: { id: true },
      })
    : [];
  const validProfIds = validProfessionals.map((p) => p.id);

  if (id) {
    const existing = await prisma.checklist.findFirst({
      where: { id, tenantId: session.tenantId },
      include: { items: { select: { id: true } } },
    });
    if (!existing) return { error: "Checklist não encontrado." };

    const existingItemIds = new Set(existing.items.map((item) => item.id));
    const keptIds = new Set<string>();

    await prisma.$transaction(async (tx) => {
      await tx.checklist.update({
        where: { id: existing.id },
        data: { title, description, category, frequency, dueTime },
      });

      for (let idx = 0; idx < items.length; idx += 1) {
        const item = items[idx];
        if (item.id && existingItemIds.has(item.id)) {
          keptIds.add(item.id);
          await tx.checklistItem.update({
            where: { id: item.id },
            data: { title: item.title, required: item.required !== false, sortOrder: idx },
          });
        } else {
          const createdItem = await tx.checklistItem.create({
            data: {
              checklistId: existing.id,
              title: item.title,
              required: item.required !== false,
              sortOrder: idx,
            },
            select: { id: true },
          });
          keptIds.add(createdItem.id);
        }
      }

      const removedIds = existing.items.map((i) => i.id).filter((oldId) => !keptIds.has(oldId));
      if (removedIds.length > 0) {
        await tx.checklistItem.deleteMany({ where: { id: { in: removedIds } } });
      }

      await tx.checklistAssignment.deleteMany({
        where: {
          checklistId: existing.id,
          ...(validProfIds.length ? { professionalId: { notIn: validProfIds } } : {}),
        },
      });

      for (const profId of validProfIds) {
        await tx.checklistAssignment.upsert({
          where: {
            checklistId_professionalId: {
              checklistId: existing.id,
              professionalId: profId,
            },
          },
          create: {
            tenantId: session.tenantId,
            checklistId: existing.id,
            professionalId: profId,
          },
          update: {},
        });
      }
    });
  } else {
    await prisma.checklist.create({
      data: {
        tenantId: session.tenantId,
        title,
        description,
        category,
        frequency,
        dueTime,
        active: true,
        items: {
          create: items.map((item, idx) => ({
            title: item.title,
            required: item.required !== false,
            sortOrder: idx,
          })),
        },
        ...(validProfIds.length
          ? {
              assignments: {
                create: validProfIds.map((profId) => ({
                  tenantId: session.tenantId,
                  professionalId: profId,
                })),
              },
            }
          : {}),
      },
    });
  }

  revalidatePath("/checklists");
  revalidatePath("/app");
  return { ok: true };
}

export async function toggleChecklistItem(formData: FormData) {
  const { session, access } = await requireTenant();
  if (!canAccess(access, "checklists")) {
    return { error: "Sem permissão para marcar tarefas." };
  }

  const checklistId = String(formData.get("checklistId") ?? "").trim();
  const itemId = String(formData.get("itemId") ?? "").trim();
  const professionalId = String(formData.get("professionalId") ?? "").trim();
  const dateStr = parseDateParam(String(formData.get("date") ?? "")) ?? calendarDate();
  const completed = String(formData.get("completed") ?? "") === "1";

  if (!checklistId || !itemId || !professionalId) {
    return { error: "Dados da tarefa incompletos." };
  }

  const canViewAll = canViewAllChecklists(access);
  if (!canViewAll && access.professionalId !== professionalId) {
    return { error: "Você só pode marcar tarefas do seu próprio checklist." };
  }

  const [checklist, item, assignment] = await Promise.all([
    prisma.checklist.findFirst({
      where: { id: checklistId, tenantId: session.tenantId },
      select: { id: true, frequency: true },
    }),
    prisma.checklistItem.findFirst({
      where: { id: itemId, checklistId },
      select: { id: true },
    }),
    prisma.checklistAssignment.findFirst({
      where: { checklistId, professionalId, tenantId: session.tenantId },
      select: { id: true },
    }),
  ]);

  if (!checklist || !item || !assignment) {
    return { error: "Tarefa ou vínculo não encontrado." };
  }

  const periodKey = checklistPeriodKey(checklist.frequency, dateStr);

  if (completed) {
    await prisma.checklistCompletion.upsert({
      where: {
        itemId_professionalId_periodKey: {
          itemId: item.id,
          professionalId,
          periodKey,
        },
      },
      create: {
        tenantId: session.tenantId,
        checklistId: checklist.id,
        itemId: item.id,
        professionalId,
        periodKey,
        completedByUserId: session.userId,
      },
      update: {
        completedAt: new Date(),
        completedByUserId: session.userId,
      },
    });
  } else {
    await prisma.checklistCompletion.deleteMany({
      where: {
        tenantId: session.tenantId,
        itemId: item.id,
        professionalId,
        periodKey,
      },
    });
  }

  revalidatePath("/checklists");
  revalidatePath("/app");
  return { ok: true, completed, periodKey };
}

export async function toggleChecklistActive(id: string, active: boolean) {
  const { session, access } = await requireTenant();
  if (!canAccess(access, "checklists", "edit")) {
    return { error: "Sem permissão para alterar checklists." };
  }
  const existing = await prisma.checklist.findFirst({
    where: { id, tenantId: session.tenantId },
    select: { id: true },
  });
  if (!existing) return { error: "Checklist não encontrado." };

  await prisma.checklist.update({
    where: { id: existing.id },
    data: { active },
  });

  revalidatePath("/checklists");
  revalidatePath("/app");
  return { ok: true };
}

export async function deleteChecklist(id: string) {
  const { session, access } = await requireTenant();
  if (!canAccess(access, "checklists", "remove")) {
    return { error: "Sem permissão para excluir checklists." };
  }
  const existing = await prisma.checklist.findFirst({
    where: { id, tenantId: session.tenantId },
    select: { id: true },
  });
  if (!existing) return { error: "Checklist não encontrado." };

  await prisma.checklist.delete({ where: { id: existing.id } });
  revalidatePath("/checklists");
  revalidatePath("/app");
  return { ok: true };
}
