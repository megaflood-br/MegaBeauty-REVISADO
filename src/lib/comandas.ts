import { calendarDate, zonedDateTime } from "@/lib/dates";

export function itemLineTotal(item: { quantity: number; priceCents: number; discountCents?: number }) {
  const gross = Math.round(item.quantity * item.priceCents);
  return Math.max(0, gross - Math.max(0, item.discountCents ?? 0));
}

export function resolveComandaClosingDate(
  closedDateRaw: string | null | undefined,
  now: Date = new Date(),
): { ok: true; closedAt: Date; dateStr: string; isRetroactive: boolean } | { ok: false; error: string } {
  const todayStr = calendarDate(now);
  const trimmed = String(closedDateRaw ?? "").trim();
  if (!trimmed) {
    return { ok: true, closedAt: now, dateStr: todayStr, isRetroactive: false };
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) {
    return { ok: false, error: "Data de fechamento inválida." };
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 2000 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return { ok: false, error: "Data de fechamento fora do intervalo permitido." };
  }
  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() + 1 !== month ||
    check.getUTCDate() !== day
  ) {
    return { ok: false, error: "Data de fechamento inexistente no calendário." };
  }
  if (trimmed === todayStr) {
    return { ok: true, closedAt: now, dateStr: trimmed, isRetroactive: false };
  }
  return {
    ok: true,
    closedAt: zonedDateTime(trimmed, "12:00"),
    dateStr: trimmed,
    isRetroactive: trimmed < todayStr,
  };
}

export function resolveEffectiveComandaOccurredAt(existingOccurredAt: Date, closedAt: Date): Date {
  return calendarDate(closedAt) < calendarDate(existingOccurredAt) ? closedAt : existingOccurredAt;
}

export function comandaSubtotal(items: { quantity: number; priceCents: number; discountCents?: number }[]) {
  return items.reduce((sum, item) => sum + itemLineTotal(item), 0);
}

export function comandaTotal(params: {
  items: { quantity: number; priceCents: number; discountCents?: number }[];
  discountCents?: number;
  creditCents?: number;
  cashbackCents?: number;
}) {
  const subtotal = comandaSubtotal(params.items);
  const discount = Math.max(0, params.discountCents ?? 0);
  const credit = Math.max(0, params.creditCents ?? 0);
  const cashback = Math.max(0, params.cashbackCents ?? 0);
  return Math.max(0, subtotal - discount - credit - cashback);
}

export function paymentChange(totalCents: number, paidCents: number) {
  return Math.max(0, paidCents - totalCents);
}

export function allocatePayments<T extends { amountCents: number }>(totalCents: number, payments: T[]) {
  let remaining = Math.max(0, totalCents);
  return payments.map((payment) => {
    const appliedCents = Math.min(Math.max(0, payment.amountCents), remaining);
    remaining -= appliedCents;
    return { ...payment, appliedCents };
  });
}

export type SplitPaymentSummary = {
  totalCents: number;
  paidCents: number;
  remainingCents: number;
  changeCents: number;
  isCovered: boolean;
  hasValidRows: boolean;
};

export function summarizeSplitPayments(
  totalCents: number,
  amountsCents: number[],
): SplitPaymentSummary {
  const safeTotal = Math.max(0, Math.round(totalCents));
  const validAmounts = amountsCents.filter((v) => Number.isFinite(v) && v > 0);
  const paidCents = validAmounts.reduce((sum, v) => sum + Math.round(v), 0);
  const remainingCents = Math.max(0, safeTotal - paidCents);
  const changeCents = Math.max(0, paidCents - safeTotal);
  const hasValidRows = safeTotal === 0 ? true : validAmounts.length > 0 && validAmounts.length === amountsCents.length;
  return {
    totalCents: safeTotal,
    paidCents,
    remainingCents,
    changeCents,
    isCovered: safeTotal === 0 || (paidCents >= safeTotal && hasValidRows),
    hasValidRows,
  };
}

export function splitEvenlyCents(totalCents: number, parts: number): number[] {
  const safeTotal = Math.max(0, Math.round(totalCents));
  const safeParts = Math.max(1, Math.min(20, Math.round(parts)));
  const base = Math.floor(safeTotal / safeParts);
  const remainder = safeTotal - base * safeParts;
  return Array.from({ length: safeParts }, (_, index) => base + (index < remainder ? 1 : 0));
}

export function pickNextPaymentMethodKey<T extends { key: string }>(
  options: T[],
  usedKeys: string[],
): T | undefined {
  if (!options.length) return undefined;
  const used = new Set(usedKeys);
  return options.find((opt) => !used.has(opt.key)) ?? options[0];
}

export function formatComandaPaymentsSummary(
  payments: { label: string; amountCents: number }[],
  formatMoney: (cents: number) => string,
): string {
  if (payments.length === 0) return "";
  if (payments.length === 1) return payments[0].label;
  return payments.map((p) => `${p.label} (${formatMoney(p.amountCents)})`).join(" + ");
}

export function reopenComandaGuards(input: {
  status: string;
  commissions: { status: string }[];
  invoices: { status: string }[];
}): { ok: true } | { ok: false; error: string } {
  if (input.status !== "CLOSED") {
    return { ok: false, error: "Somente comandas fechadas podem ser reabertas." };
  }
  if (input.commissions.some((c) => c.status === "PAID")) {
    return { ok: false, error: "Não é possível reabrir: há comissão já paga para esta comanda." };
  }
  if (input.invoices.some((i) => i.status === "AUTHORIZED" || i.status === "PROCESSING")) {
    return { ok: false, error: "Cancele a nota fiscal emitida antes de reabrir esta comanda." };
  }
  return { ok: true };
}

export function deleteComandaGuards(input: {
  status: string;
  commissions: { status: string }[];
  invoices: { status: string }[];
}): { ok: true } | { ok: false; error: string } {
  if (input.status === "CANCELLED") {
    return { ok: false, error: "Esta comanda já foi excluída." };
  }
  if (input.commissions.some((c) => c.status === "PAID")) {
    return { ok: false, error: "Não é possível excluir: há comissão já paga para esta comanda." };
  }
  if (input.invoices.some((i) => i.status === "AUTHORIZED" || i.status === "PROCESSING")) {
    return { ok: false, error: "Cancele a nota fiscal emitida antes de excluir esta comanda." };
  }
  return { ok: true };
}

export function computeReopenedBalances(input: {
  clientCreditCents: number;
  clientCashbackCents: number;
  comandaCreditCents: number;
  cashbackMovements: { amountCents: number }[];
}) {
  const netCashbackDelta = input.cashbackMovements.reduce((sum, m) => sum + m.amountCents, 0);
  return {
    creditCents: Math.max(0, input.clientCreditCents) + Math.max(0, input.comandaCreditCents),
    cashbackCents: Math.max(0, input.clientCashbackCents - netCashbackDelta),
  };
}

export function aggregateStockReversal(moves: { productId: string; type: string; quantity: number }[]) {
  const deltas = new Map<string, number>();
  for (const move of moves) {
    const current = deltas.get(move.productId) ?? 0;
    if (move.type === "OUT") {
      deltas.set(move.productId, current + move.quantity);
    } else if (move.type === "IN") {
      deltas.set(move.productId, current - move.quantity);
    }
  }
  return deltas;
}

export type LinkedComandaRef = {
  id: string;
  status: string;
};

/**
 * Returns the active (non-cancelled) comanda linked to an appointment,
 * checking both the grouped many-to-one link (`groupedComanda`) and the
 * primary one-to-one link (`comanda`).
 */
export function resolveLinkedComanda(appointment: {
  comanda?: LinkedComandaRef | null;
  groupedComanda?: LinkedComandaRef | null;
}): LinkedComandaRef | null {
  if (appointment.groupedComanda && appointment.groupedComanda.status !== "CANCELLED") {
    return appointment.groupedComanda;
  }
  if (appointment.comanda && appointment.comanda.status !== "CANCELLED") {
    return appointment.comanda;
  }
  return null;
}

export type GroupableAppointmentCandidate = {
  id: string;
  clientId: string;
  startAt: Date | string;
  status: string;
  comanda?: LinkedComandaRef | null;
  groupedComanda?: LinkedComandaRef | null;
};

/**
 * Selects all non-cancelled same-day appointments of the same client that do not
 * yet belong to a comanda, ordered chronologically, and identifies any existing
 * OPEN comanda on the same day so newly added appointments merge into it.
 */
export function selectAppointmentsToGroupForComanda<T extends GroupableAppointmentCandidate>(
  sameDayAppointments: T[],
  targetAppointmentId: string,
): {
  appointmentsToGroup: T[];
  reusableOpenComandaId: string | null;
} {
  const sorted = [...sameDayAppointments].sort((a, b) => {
    const ta = new Date(a.startAt).getTime();
    const tb = new Date(b.startAt).getTime();
    if (ta !== tb) return ta - tb;
    return a.id.localeCompare(b.id);
  });

  const target = sorted.find((appt) => appt.id === targetAppointmentId);
  if (!target) {
    return { appointmentsToGroup: [], reusableOpenComandaId: null };
  }

  let reusableOpenComandaId: string | null = null;
  const appointmentsToGroup: T[] = [];

  for (const appt of sorted) {
    if (appt.clientId !== target.clientId) continue;
    if (appt.status === "CANCELLED") continue;
    const activeComanda = resolveLinkedComanda(appt);
    if (activeComanda) {
      if (!reusableOpenComandaId && activeComanda.status === "OPEN") {
        reusableOpenComandaId = activeComanda.id;
      }
      continue;
    }
    appointmentsToGroup.push(appt);
  }

  return { appointmentsToGroup, reusableOpenComandaId };
}

export function collectLinkedAppointmentIds(comanda: {
  appointmentId?: string | null;
  groupedAppointments?: { id: string }[] | null;
}): string[] {
  const ids = new Set<string>();
  if (comanda.appointmentId) ids.add(comanda.appointmentId);
  for (const appt of comanda.groupedAppointments ?? []) {
    if (appt.id) ids.add(appt.id);
  }
  return [...ids];
}

