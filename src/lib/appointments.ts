export type Interval = { start: Date; end: Date; id?: string };

export type AppointmentConflictInfo = {
  id: string;
  clientName: string;
  professionalName: string;
  startTime: string;
  endTime: string;
  services: string[];
};

export const AGENDA_SLOT_MINUTE_OPTIONS = [5, 10, 15, 20, 25, 30, 35, 40, 45] as const;

export function normalizeSlotMinutes(raw: unknown, fallback = 15): number {
  const num = Number(raw);
  if (!Number.isFinite(num)) return fallback;
  const clamped = Math.max(5, Math.min(45, Math.round(num / 5) * 5));
  return clamped;
}

export function agendaSlotHeightPx(slotMinutes: number): number {
  const step = normalizeSlotMinutes(slotMinutes, 15);
  switch (step) {
    case 5:
      return 20;
    case 10:
      return 24;
    case 15:
      return 28;
    case 20:
      return 34;
    case 25:
      return 40;
    case 30:
      return 48;
    case 35:
      return 54;
    case 40:
      return 60;
    case 45:
      return 66;
    default:
      return 28;
  }
}

export function shouldShowAgendaSlotLabel(
  slot: string,
  slotMinutes: number,
): "major" | "minor" | "none" {
  if (slot.endsWith(":00")) return "major";
  const step = normalizeSlotMinutes(slotMinutes, 15);
  if (step >= 20) return "minor";
  if (step === 5) {
    if (slot.endsWith(":15") || slot.endsWith(":30") || slot.endsWith(":45")) return "minor";
    return "none";
  }
  if (slot.endsWith(":30")) return "minor";
  return "none";
}

export function overlaps(a: Interval, b: Interval) {
  return a.start < b.end && a.end > b.start;
}

export function hasConflict(candidate: Interval, existing: Interval[]) {
  return existing.some((item) => {
    if (candidate.id && item.id === candidate.id) return false;
    return overlaps(candidate, item);
  });
}

export type OverlapLayoutItem<T> = {
  item: T;
  lane: number;
  lanes: number;
};

/**
 * Connected-cluster lane layout for overlapping appointments in a single professional column.
 * Back-to-back appointments (end <= next.start) stay full width; chained overlaps share
 * consistent lane counts across their connected cluster so cards never collide.
 */
export function computeOverlapClusterLayout<T extends { top: number; height: number }>(
  items: readonly T[],
): OverlapLayoutItem<T>[] {
  if (items.length === 0) return [];

  const sorted = [...items].sort((a, b) => a.top - b.top || b.height - a.height);
  const result: OverlapLayoutItem<T>[] = [];
  let cluster: T[] = [];
  let clusterEnd = -1;

  const flushCluster = () => {
    if (cluster.length === 0) return;
    const laneEnds: number[] = [];
    const placed: Array<{ item: T; lane: number }> = [];

    for (const entry of cluster) {
      const entryEnd = entry.top + entry.height;
      let lane = laneEnds.findIndex((end) => end <= entry.top + 0.5);
      if (lane < 0) {
        lane = laneEnds.length;
        laneEnds.push(entryEnd);
      } else {
        laneEnds[lane] = entryEnd;
      }
      placed.push({ item: entry, lane });
    }

    const lanes = Math.max(1, laneEnds.length);
    for (const p of placed) {
      result.push({ item: p.item, lane: p.lane, lanes });
    }
    cluster = [];
    clusterEnd = -1;
  };

  for (const entry of sorted) {
    const entryEnd = entry.top + entry.height;
    if (cluster.length === 0) {
      cluster = [entry];
      clusterEnd = entryEnd;
      continue;
    }
    if (entry.top < clusterEnd - 0.5) {
      cluster.push(entry);
      if (entryEnd > clusterEnd) clusterEnd = entryEnd;
    } else {
      flushCluster();
      cluster = [entry];
      clusterEnd = entryEnd;
    }
  }
  flushCluster();

  return result;
}

export function formatConflictSummary(conflicts: readonly AppointmentConflictInfo[]): string {
  return conflicts
    .map((c) => {
      const srv = c.services.length > 0 ? ` · ${c.services.join(" + ")}` : "";
      return `${c.clientName} (${c.startTime}–${c.endTime}${srv}) com ${c.professionalName}`;
    })
    .join("; ");
}

export function occupancyPercent(busyMinutes: number, workMinutes: number) {
  if (workMinutes <= 0) return 0;
  return Math.min(100, Math.round((busyMinutes / workMinutes) * 100));
}

const HHMM_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function validateScheduleBlockWindow(input: {
  date: string;
  startTime: string;
  endTime: string;
}): { ok: true; startMin: number; endMin: number; durationMin: number } | { ok: false; error: string } {
  const date = input.date.trim();
  const startTime = input.startTime.trim();
  const endTime = input.endTime.trim();
  if (!DATE_RE.test(date)) {
    return { ok: false, error: "Informe uma data válida." };
  }
  const startMatch = startTime.match(HHMM_RE);
  const endMatch = endTime.match(HHMM_RE);
  if (!startMatch || !endMatch) {
    return { ok: false, error: "Informe horários de início e fim válidos." };
  }
  const startMin = Number(startMatch[1]) * 60 + Number(startMatch[2]);
  const endMin = Number(endMatch[1]) * 60 + Number(endMatch[2]);
  if (endMin <= startMin) {
    return { ok: false, error: "O horário de término precisa ser maior que o de início." };
  }
  if (endMin - startMin < 5) {
    return { ok: false, error: "O bloqueio precisa ter pelo menos 5 minutos." };
  }
  return { ok: true, startMin, endMin, durationMin: endMin - startMin };
}

/**
 * Returns only services performed by the given professional.
 * If the professional has no linked services (`serviceIds` empty/undefined),
 * all active services remain available.
 */
export function filterServicesForProfessional<T extends { id: string }>(
  services: T[],
  professional?: { serviceIds?: string[] | null } | null,
  keepServiceId?: string | null,
): T[] {
  const linked = professional?.serviceIds;
  if (!linked || linked.length === 0) return services;
  const allowed = new Set(linked);
  return services.filter(
    (service) => allowed.has(service.id) || (keepServiceId ? service.id === keepServiceId : false),
  );
}

export function professionalPerformsService(
  professional: { serviceIds?: string[] | null } | null | undefined,
  serviceId: string,
): boolean {
  if (!serviceId) return false;
  const linked = professional?.serviceIds;
  if (!linked || linked.length === 0) return true;
  return linked.includes(serviceId);
}

export type ProfessionalItemGroup<T> = {
  professionalId: string;
  startAt: Date;
  endAt: Date;
  items: T[];
};

/**
 * Groups resolved appointment items by professional (preserving first-appearance order),
 * computing each professional's own earliest start and latest end timestamp.
 */
export function groupAppointmentItemsByProfessional<
  T extends { professionalId: string; start: Date; end: Date },
>(items: readonly T[]): ProfessionalItemGroup<T>[] {
  const byProf = new Map<string, ProfessionalItemGroup<T>>();
  for (const item of items) {
    const existing = byProf.get(item.professionalId);
    if (!existing) {
      byProf.set(item.professionalId, {
        professionalId: item.professionalId,
        startAt: item.start,
        endAt: item.end,
        items: [item],
      });
    } else {
      existing.items.push(item);
      if (item.start < existing.startAt) existing.startAt = item.start;
      if (item.end > existing.endAt) existing.endAt = item.end;
    }
  }
  return Array.from(byProf.values());
}

/**
 * When editing an existing appointment that now contains services for multiple professionals,
 * keeps the existing appointment record for its original professional when still present
 * (so linked comandas and history remain attached), and returns all other professional groups
 * as additional appointments to create.
 */
export function partitionProfessionalGroupsForEdit<T extends { professionalId: string }>(
  groups: readonly T[],
  existingProfessionalId: string,
): { primary: T; additional: T[] } {
  if (groups.length === 0) {
    throw new Error("partitionProfessionalGroupsForEdit requires at least one group.");
  }
  const matchingIdx = groups.findIndex((g) => g.professionalId === existingProfessionalId);
  const primaryIdx = matchingIdx >= 0 ? matchingIdx : 0;
  const primary = groups[primaryIdx];
  const additional = groups.filter((_, idx) => idx !== primaryIdx);
  return { primary, additional };
}

export type BoardProjectableItem = {
  professionalId: string | null;
  startAt: string | null;
  durationMin: number;
};

export type BoardProjectableAppointment<TItem extends BoardProjectableItem = BoardProjectableItem> = {
  id: string;
  professionalId: string;
  startAt: string;
  endAt: string;
  items: TItem[];
};

export type ProjectedBoardEntry<
  TAppt extends BoardProjectableAppointment<TItem>,
  TItem extends BoardProjectableItem = TAppt["items"][number],
> = {
  key: string;
  appointment: TAppt;
  professionalId: string;
  startAt: string;
  endAt: string;
  items: TItem[];
};

/**
 * Projects appointments into per-professional visual blocks for the agenda board.
 * Normal single-professional appointments pass through untouched; legacy multi-professional
 * appointments saved in a single DB row are expanded so each professional's column displays
 * their own exact time range and services.
 */
export function projectAppointmentsForBoard<
  TAppt extends BoardProjectableAppointment<TItem>,
  TItem extends BoardProjectableItem = TAppt["items"][number],
>(appointments: readonly TAppt[]): ProjectedBoardEntry<TAppt, TItem>[] {
  const result: ProjectedBoardEntry<TAppt, TItem>[] = [];

  for (const appt of appointments) {
    if (!appt.items || appt.items.length === 0) {
      result.push({
        key: appt.id,
        appointment: appt,
        professionalId: appt.professionalId,
        startAt: appt.startAt,
        endAt: appt.endAt,
        items: appt.items,
      });
      continue;
    }

    const byProf = new Map<string, TItem[]>();
    for (const item of appt.items) {
      const profId = item.professionalId || appt.professionalId;
      const list = byProf.get(profId);
      if (list) list.push(item);
      else byProf.set(profId, [item]);
    }

    if (byProf.size <= 1) {
      const onlyProfId = byProf.keys().next().value ?? appt.professionalId;
      result.push({
        key: appt.id,
        appointment: appt,
        professionalId: onlyProfId,
        startAt: appt.startAt,
        endAt: appt.endAt,
        items: appt.items,
      });
      continue;
    }

    const fallbackStartMs = new Date(appt.startAt).getTime();
    for (const [profId, profItems] of byProf.entries()) {
      let minStartMs = Number.POSITIVE_INFINITY;
      let maxEndMs = Number.NEGATIVE_INFINITY;

      for (const item of profItems) {
        const startMs = item.startAt ? new Date(item.startAt).getTime() : fallbackStartMs;
        const safeStartMs = Number.isFinite(startMs) ? startMs : fallbackStartMs;
        const durMin = Math.max(5, item.durationMin || 15);
        const endMs = safeStartMs + durMin * 60_000;
        if (safeStartMs < minStartMs) minStartMs = safeStartMs;
        if (endMs > maxEndMs) maxEndMs = endMs;
      }

      const startAt = Number.isFinite(minStartMs) ? new Date(minStartMs).toISOString() : appt.startAt;
      const endAt = Number.isFinite(maxEndMs) ? new Date(maxEndMs).toISOString() : appt.endAt;

      result.push({
        key: `${appt.id}:${profId}`,
        appointment: appt,
        professionalId: profId,
        startAt,
        endAt,
        items: profItems,
      });
    }
  }

  return result;
}

export type BusyAppointmentLike = {
  id: string;
  professionalId: string;
  startAt: Date;
  endAt: Date;
  client: { name: string };
  items: {
    professionalId: string | null;
    startAt: Date | null;
    durationMin: number;
    service: { name: string };
  }[];
};

/**
 * Extracts the actual busy window and service names for a given professional from an
 * appointment, accurately slicing legacy appointments that contain items for multiple professionals.
 */
export function resolveBusyWindowForProfessional(
  appt: BusyAppointmentLike,
  professionalId: string,
): { startAt: Date; endAt: Date; serviceNames: string[] } | null {
  const effectiveItems = appt.items.map((item) => ({
    ...item,
    effectiveProfId: item.professionalId || appt.professionalId,
  }));

  if (effectiveItems.length === 0) {
    if (appt.professionalId !== professionalId) return null;
    return { startAt: appt.startAt, endAt: appt.endAt, serviceNames: [] };
  }

  const distinctProfs = new Set(effectiveItems.map((i) => i.effectiveProfId));
  if (distinctProfs.size <= 1) {
    const onlyProf = effectiveItems[0].effectiveProfId;
    if (onlyProf !== professionalId) return null;
    return {
      startAt: appt.startAt,
      endAt: appt.endAt,
      serviceNames: effectiveItems.map((i) => i.service.name),
    };
  }

  const matching = effectiveItems.filter((i) => i.effectiveProfId === professionalId);
  if (matching.length === 0) return null;

  let minStartMs = Number.POSITIVE_INFINITY;
  let maxEndMs = Number.NEGATIVE_INFINITY;
  for (const item of matching) {
    const startMs = (item.startAt ?? appt.startAt).getTime();
    const endMs = startMs + Math.max(5, item.durationMin || 15) * 60_000;
    if (startMs < minStartMs) minStartMs = startMs;
    if (endMs > maxEndMs) maxEndMs = endMs;
  }

  return {
    startAt: new Date(minStartMs),
    endAt: new Date(maxEndMs),
    serviceNames: matching.map((i) => i.service.name),
  };
}

