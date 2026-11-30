import { prisma } from "@/lib/db";
import { canAccess, canViewAllChecklists, type Access } from "@/lib/permissions";
import { calendarDate, parseDateParam } from "@/lib/dates";
import {
  checklistPeriodKey,
  checklistPeriodLabel,
  computeChecklistProgress,
  type ChecklistProgress,
} from "@/lib/checklists";

export type ChecklistTemplateView = {
  id: string;
  title: string;
  description: string | null;
  category: string;
  frequency: string;
  dueTime: string | null;
  active: boolean;
  items: {
    id: string;
    title: string;
    required: boolean;
    sortOrder: number;
  }[];
  professionalIds: string[];
  professionals: {
    id: string;
    name: string;
    color: string;
  }[];
};

export type ChecklistExecutionCard = {
  assignmentId: string;
  checklistId: string;
  title: string;
  description: string | null;
  category: string;
  frequency: string;
  dueTime: string | null;
  periodKey: string;
  periodLabel: string;
  professionalId: string;
  professionalName: string;
  professionalColor: string;
  items: {
    id: string;
    title: string;
    required: boolean;
    completed: boolean;
    completedAt: string | null;
  }[];
  progress: ChecklistProgress;
};

export type ChecklistsBoardData = {
  date: string;
  today: string;
  canCreate: boolean;
  canEdit: boolean;
  canRemove: boolean;
  canViewAll: boolean;
  ownProfessionalId: string | null;
  professionals: {
    id: string;
    name: string;
    nickname: string | null;
    specialty: string | null;
    color: string;
  }[];
  templates: ChecklistTemplateView[];
  executions: ChecklistExecutionCard[];
  summary: {
    activeTemplatesCount: number;
    totalAssignmentsCount: number;
    completedAssignmentsCount: number;
    pendingAssignmentsCount: number;
    completionRatePct: number;
  };
};

export async function loadChecklistsBoardData(input: {
  tenantId: string;
  access: Access;
  dateParam?: string | null;
}): Promise<ChecklistsBoardData> {
  const { tenantId, access } = input;
  const today = calendarDate();
  const date = parseDateParam(input.dateParam) ?? today;
  const canViewAll = canViewAllChecklists(access);
  const ownProfessionalId = access.professionalId ?? null;
  const filterProfId = !canViewAll && ownProfessionalId ? ownProfessionalId : null;

  const [professionals, checklists] = await Promise.all([
    prisma.professional.findMany({
      where: {
        tenantId,
        active: true,
        ...(filterProfId ? { id: filterProfId } : {}),
      },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: {
        id: true,
        name: true,
        nickname: true,
        specialty: true,
        color: true,
      },
    }),
    prisma.checklist.findMany({
      where: {
        tenantId,
        ...(filterProfId
          ? {
              active: true,
              assignments: { some: { professionalId: filterProfId } },
            }
          : {}),
      },
      include: {
        items: { orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] },
        assignments: {
          where: filterProfId ? { professionalId: filterProfId } : undefined,
          include: {
            professional: {
              select: { id: true, name: true, nickname: true, color: true, active: true },
            },
          },
          orderBy: { createdAt: "asc" },
        },
      },
      orderBy: [{ active: "desc" }, { sortOrder: "asc" }, { createdAt: "desc" }],
    }),
  ]);

  const periodKeys = Array.from(
    new Set(checklists.map((c) => checklistPeriodKey(c.frequency, date))),
  );

  const completions =
    periodKeys.length > 0 && checklists.length > 0
      ? await prisma.checklistCompletion.findMany({
          where: {
            tenantId,
            checklistId: { in: checklists.map((c) => c.id) },
            periodKey: { in: periodKeys },
            ...(filterProfId ? { professionalId: filterProfId } : {}),
          },
          select: {
            checklistId: true,
            itemId: true,
            professionalId: true,
            periodKey: true,
            completedAt: true,
          },
        })
      : [];

  const completionMap = new Map<string, string>();
  for (const row of completions) {
    completionMap.set(
      `${row.checklistId}:${row.professionalId}:${row.periodKey}:${row.itemId}`,
      row.completedAt.toISOString(),
    );
  }

  const templates: ChecklistTemplateView[] = checklists.map((c) => ({
    id: c.id,
    title: c.title,
    description: c.description,
    category: c.category,
    frequency: c.frequency,
    dueTime: c.dueTime,
    active: c.active,
    items: c.items.map((item) => ({
      id: item.id,
      title: item.title,
      required: item.required,
      sortOrder: item.sortOrder,
    })),
    professionalIds: c.assignments.map((a) => a.professionalId),
    professionals: c.assignments.map((a) => ({
      id: a.professional.id,
      name: a.professional.nickname || a.professional.name,
      color: a.professional.color,
    })),
  }));

  const executions: ChecklistExecutionCard[] = [];
  for (const c of checklists) {
    if (!c.active) continue;
    const pKey = checklistPeriodKey(c.frequency, date);
    const pLabel = checklistPeriodLabel(c.frequency, date);

    for (const assign of c.assignments) {
      if (!assign.professional.active) continue;
      const completedSet = new Set<string>();
      const items = c.items.map((item) => {
        const key = `${c.id}:${assign.professionalId}:${pKey}:${item.id}`;
        const completedAt = completionMap.get(key) ?? null;
        if (completedAt) completedSet.add(item.id);
        return {
          id: item.id,
          title: item.title,
          required: item.required,
          completed: Boolean(completedAt),
          completedAt,
        };
      });

      const progress = computeChecklistProgress(c.items, completedSet);
      executions.push({
        assignmentId: assign.id,
        checklistId: c.id,
        title: c.title,
        description: c.description,
        category: c.category,
        frequency: c.frequency,
        dueTime: c.dueTime,
        periodKey: pKey,
        periodLabel: pLabel,
        professionalId: assign.professionalId,
        professionalName: assign.professional.nickname || assign.professional.name,
        professionalColor: assign.professional.color,
        items,
        progress,
      });
    }
  }

  executions.sort((a, b) => {
    if (a.progress.isComplete !== b.progress.isComplete) {
      return a.progress.isComplete ? 1 : -1;
    }
    if (a.dueTime && b.dueTime && a.dueTime !== b.dueTime) {
      return a.dueTime.localeCompare(b.dueTime);
    }
    return a.professionalName.localeCompare(b.professionalName, "pt-BR");
  });

  const completedAssignmentsCount = executions.filter((e) => e.progress.isComplete).length;
  const totalAssignmentsCount = executions.length;
  const completionRatePct =
    totalAssignmentsCount > 0
      ? Math.round((completedAssignmentsCount / totalAssignmentsCount) * 100)
      : 0;

  return {
    date,
    today,
    canCreate: canAccess(access, "checklists", "create"),
    canEdit: canAccess(access, "checklists", "edit"),
    canRemove: canAccess(access, "checklists", "remove"),
    canViewAll,
    ownProfessionalId,
    professionals,
    templates,
    executions,
    summary: {
      activeTemplatesCount: templates.filter((t) => t.active).length,
      totalAssignmentsCount,
      completedAssignmentsCount,
      pendingAssignmentsCount: Math.max(0, totalAssignmentsCount - completedAssignmentsCount),
      completionRatePct,
    },
  };
}
