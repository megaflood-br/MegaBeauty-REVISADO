export type Interval = { start: Date; end: Date; id?: string };

export function overlaps(a: Interval, b: Interval) {
  return a.start < b.end && a.end > b.start;
}

export function hasConflict(candidate: Interval, existing: Interval[]) {
  return existing.some((item) => {
    if (candidate.id && item.id === candidate.id) return false;
    return overlaps(candidate, item);
  });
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
