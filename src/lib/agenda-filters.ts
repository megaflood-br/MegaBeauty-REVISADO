import type { AppointmentStatus } from "@/lib/constants";
import type { AgendaColorsConfig } from "@/lib/agenda-colors";

export const AGENDA_FILTER_STATUS_KEYS = [
  "CONFIRMED",
  "PENDING",
  "IN_PROGRESS",
  "CANCELLED",
  "COMPLETED",
  "BLOCKED",
] as const;

export type AgendaFilterStatusKey = (typeof AGENDA_FILTER_STATUS_KEYS)[number];

export const DEFAULT_AGENDA_FILTER_STATUSES: AgendaFilterStatusKey[] = [
  ...AGENDA_FILTER_STATUS_KEYS,
];

export type AgendaFilterCategoryOption = {
  id: string;
  name: string;
  professionalIds: string[];
};

export type AgendaFilterState = {
  selectedCategoryIds: string[];
  selectedProfessionalIds: string[];
  selectedStatuses: AgendaFilterStatusKey[];
};

export type AgendaFilterProfessionalInput = {
  id: string;
  name: string;
  specialty?: string | null;
  serviceIds?: string[];
};

export type AgendaFilterServiceInput = {
  id: string;
  categoryId?: string | null;
  categoryName?: string | null;
  categorySortOrder?: number | null;
};

export function statusFilterLabel(
  key: AgendaFilterStatusKey,
  colorsConfig?: AgendaColorsConfig,
): string {
  switch (key) {
    case "CONFIRMED":
      return colorsConfig?.system.CONFIRMED.label || "Confirmado";
    case "PENDING":
      return colorsConfig?.system.PENDING.label || "Não confirmado";
    case "IN_PROGRESS":
      return colorsConfig?.system.IN_PROGRESS.label || "Aguardando";
    case "CANCELLED":
      return colorsConfig?.system.CANCELLED.label || "Cancelado";
    case "COMPLETED":
      return colorsConfig?.system.COMPLETED.label || "Faturado";
    case "BLOCKED":
      return "Bloqueado";
  }
}

export function mapAppointmentStatusToFilterKey(
  status: AppointmentStatus | string,
): Exclude<AgendaFilterStatusKey, "BLOCKED"> {
  switch (status) {
    case "CONFIRMED":
      return "CONFIRMED";
    case "IN_PROGRESS":
      return "IN_PROGRESS";
    case "CANCELLED":
    case "NO_SHOW":
      return "CANCELLED";
    case "COMPLETED":
      return "COMPLETED";
    case "PENDING":
    case "AI_BOOKED":
    default:
      return "PENDING";
  }
}

export function isAppointmentVisibleForStatuses(
  status: AppointmentStatus | string,
  selectedStatuses: readonly AgendaFilterStatusKey[],
): boolean {
  const key = mapAppointmentStatusToFilterKey(status);
  return selectedStatuses.includes(key);
}

/**
 * Builds filterable category groups with the list of matching professionals.
 * Prefers real ServiceCategory links (`professional.serviceIds -> service.categoryId`),
 * and gracefully falls back to professional `specialty` groups when no service categories
 * are linked yet.
 */
export function buildAgendaFilterCategories(
  professionals: readonly AgendaFilterProfessionalInput[],
  services: readonly AgendaFilterServiceInput[],
): AgendaFilterCategoryOption[] {
  const serviceCategoryById = new Map<
    string,
    { id: string; name: string; sortOrder: number }
  >();
  for (const svc of services) {
    if (svc.categoryId && svc.categoryName?.trim()) {
      serviceCategoryById.set(svc.id, {
        id: svc.categoryId,
        name: svc.categoryName.trim(),
        sortOrder: svc.categorySortOrder ?? 0,
      });
    }
  }

  const byCategory = new Map<
    string,
    { id: string; name: string; sortOrder: number; professionalIds: Set<string> }
  >();

  for (const pro of professionals) {
    const linked = pro.serviceIds ?? [];
    for (const serviceId of linked) {
      const cat = serviceCategoryById.get(serviceId);
      if (!cat) continue;
      let bucket = byCategory.get(cat.id);
      if (!bucket) {
        bucket = {
          id: cat.id,
          name: cat.name,
          sortOrder: cat.sortOrder,
          professionalIds: new Set<string>(),
        };
        byCategory.set(cat.id, bucket);
      }
      bucket.professionalIds.add(pro.id);
    }
  }

  if (byCategory.size > 0) {
    return Array.from(byCategory.values())
      .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, "pt-BR"))
      .map((entry) => ({
        id: entry.id,
        name: entry.name,
        professionalIds: Array.from(entry.professionalIds),
      }));
  }

  // Fallback: group by trimmed specialty when no service categories are linked
  const bySpecialty = new Map<string, { id: string; name: string; professionalIds: Set<string> }>();
  for (const pro of professionals) {
    const label = pro.specialty?.trim();
    if (!label) continue;
    const key = `specialty:${label.toLowerCase()}`;
    let bucket = bySpecialty.get(key);
    if (!bucket) {
      bucket = { id: key, name: label, professionalIds: new Set<string>() };
      bySpecialty.set(key, bucket);
    }
    bucket.professionalIds.add(pro.id);
  }

  return Array.from(bySpecialty.values())
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"))
    .map((entry) => ({
      id: entry.id,
      name: entry.name,
      professionalIds: Array.from(entry.professionalIds),
    }));
}

export function createDefaultAgendaFilterState(
  professionals: readonly { id: string }[],
): AgendaFilterState {
  return {
    selectedCategoryIds: [],
    selectedProfessionalIds: professionals.map((p) => p.id),
    selectedStatuses: [...DEFAULT_AGENDA_FILTER_STATUSES],
  };
}

/**
 * Toggles a category filter and synchronizes selected professionals to the union of
 * professionals belonging to the active categories (or restores all professionals when
 * the last category is unchecked).
 */
export function toggleAgendaCategoryFilter(
  state: AgendaFilterState,
  categoryId: string,
  categories: readonly AgendaFilterCategoryOption[],
  allProfessionalIds: readonly string[],
): AgendaFilterState {
  const exists = state.selectedCategoryIds.includes(categoryId);
  const nextCategoryIds = exists
    ? state.selectedCategoryIds.filter((id) => id !== categoryId)
    : [...state.selectedCategoryIds, categoryId];

  if (nextCategoryIds.length === 0) {
    return {
      ...state,
      selectedCategoryIds: [],
      selectedProfessionalIds: [...allProfessionalIds],
    };
  }

  const allowed = new Set<string>();
  for (const cat of categories) {
    if (nextCategoryIds.includes(cat.id)) {
      for (const proId of cat.professionalIds) {
        allowed.add(proId);
      }
    }
  }

  return {
    ...state,
    selectedCategoryIds: nextCategoryIds,
    selectedProfessionalIds: allProfessionalIds.filter((id) => allowed.has(id)),
  };
}

export function toggleAgendaProfessionalFilter(
  state: AgendaFilterState,
  professionalId: string,
  allProfessionalIds: readonly string[],
): AgendaFilterState {
  const currentSet = new Set(state.selectedProfessionalIds);
  if (currentSet.has(professionalId)) {
    currentSet.delete(professionalId);
  } else {
    currentSet.add(professionalId);
  }
  return {
    ...state,
    selectedProfessionalIds: allProfessionalIds.filter((id) => currentSet.has(id)),
  };
}

export function toggleAgendaStatusFilter(
  state: AgendaFilterState,
  statusKey: AgendaFilterStatusKey,
): AgendaFilterState {
  const exists = state.selectedStatuses.includes(statusKey);
  const nextStatuses = exists
    ? state.selectedStatuses.filter((key) => key !== statusKey)
    : AGENDA_FILTER_STATUS_KEYS.filter(
        (key) => key === statusKey || state.selectedStatuses.includes(key),
      );
  return {
    ...state,
    selectedStatuses: nextStatuses,
  };
}

export function countActiveAgendaFilters(
  state: AgendaFilterState,
  allProfessionalIds: readonly string[],
): number {
  let count = 0;
  const hiddenPros = allProfessionalIds.filter(
    (id) => !state.selectedProfessionalIds.includes(id),
  ).length;
  if (hiddenPros > 0 || state.selectedCategoryIds.length > 0) count += 1;
  if (state.selectedStatuses.length < DEFAULT_AGENDA_FILTER_STATUSES.length) count += 1;
  return count;
}

export function sanitizeStoredAgendaFilterState(
  raw: unknown,
  allProfessionalIds: readonly string[],
  validCategoryIds: readonly string[],
): AgendaFilterState {
  const fallback: AgendaFilterState = {
    selectedCategoryIds: [],
    selectedProfessionalIds: [...allProfessionalIds],
    selectedStatuses: [...DEFAULT_AGENDA_FILTER_STATUSES],
  };
  if (!raw || typeof raw !== "object") return fallback;
  const obj = raw as Record<string, unknown>;
  const validProSet = new Set(allProfessionalIds);
  const validCatSet = new Set(validCategoryIds);
  const validStatusSet = new Set<string>(AGENDA_FILTER_STATUS_KEYS);

  const selectedCategoryIds = Array.isArray(obj.selectedCategoryIds)
    ? obj.selectedCategoryIds.filter(
        (id): id is string => typeof id === "string" && validCatSet.has(id),
      )
    : [];

  // Preserve explicit empty array if user unchecked everyone, otherwise intersect with valid IDs
  const hasStoredPros = Array.isArray(obj.selectedProfessionalIds);
  const storedPros = hasStoredPros
    ? (obj.selectedProfessionalIds as unknown[]).filter(
        (id): id is string => typeof id === "string" && validProSet.has(id),
      )
    : [...allProfessionalIds];

  // If new professionals were added since last visit and no filter was hiding pros before, include all
  const selectedProfessionalIds =
    hasStoredPros && (obj.selectedProfessionalIds as unknown[]).length > 0 && storedPros.length === 0
      ? [...allProfessionalIds]
      : storedPros;

  const selectedStatuses = Array.isArray(obj.selectedStatuses)
    ? (obj.selectedStatuses as unknown[]).filter(
        (k): k is AgendaFilterStatusKey => typeof k === "string" && validStatusSet.has(k),
      )
    : [...DEFAULT_AGENDA_FILTER_STATUSES];

  return {
    selectedCategoryIds,
    selectedProfessionalIds,
    selectedStatuses,
  };
}
