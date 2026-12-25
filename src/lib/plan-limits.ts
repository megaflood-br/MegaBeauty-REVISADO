import { calendarDate, zonedDateTime } from "@/lib/dates";

export const MAX_PROFESSIONALS_CAP = 500;
export const MAX_AI_MESSAGES_CAP = 100_000;

export type TenantTeamQuota = {
  planName: string;
  activeCount: number;
  maxProfessionals: number | null;
  remaining: number | null;
  reached: boolean;
};

export type TenantAiQuota = {
  planName: string;
  used: number;
  limit: number | null;
  remaining: number | null;
  percent: number | null;
  allowed: boolean;
  exhausted: boolean;
  nearLimit: boolean;
  monthLabel: string;
  message: string | null;
};

export function parseOptionalPlanLimit(
  raw: unknown,
  options: { allowZero: boolean; max: number },
): { value: number | null; error?: string } {
  if (raw == null) return { value: null };
  const text = String(raw).trim();
  if (!text) return { value: null };

  const isPlainInt = /^-?\d+$/.test(text);
  const isPtBrGroupedInt = /^\d{1,3}(\.\d{3})+$/.test(text);
  if (!isPlainInt && !isPtBrGroupedInt) {
    return { value: null, error: "Informe um número inteiro válido ou deixe em branco para ilimitado." };
  }

  const parsed = Number(isPtBrGroupedInt ? text.replace(/\./g, "") : text);
  if (!Number.isSafeInteger(parsed)) {
    return { value: null, error: "Informe um número inteiro válido ou deixe em branco para ilimitado." };
  }

  const min = options.allowZero ? 0 : 1;
  if (parsed < min) {
    return {
      value: null,
      error: options.allowZero
        ? "O limite não pode ser negativo."
        : "O limite mínimo é 1 (ou deixe em branco para ilimitado).",
    };
  }
  if (parsed > options.max) {
    return { value: null, error: `O limite máximo permitido é ${options.max.toLocaleString("pt-BR")}.` };
  }

  return { value: parsed };
}

export function formatProfessionalsLimit(limit: number | null | undefined): string {
  if (limit == null) return "Ilimitado";
  return limit === 1 ? "Até 1 profissional" : `Até ${limit} profissionais`;
}

export function formatProfessionalsLimitShort(limit: number | null | undefined): string {
  if (limit == null) return "Profissionais ilimitados";
  return limit === 1 ? "Até 1 prof." : `Até ${limit} prof.`;
}

export function formatAiMessagesLimit(limit: number | null | undefined): string {
  if (limit == null) return "Ilimitado";
  if (limit === 0) return "IA bloqueada (0/mês)";
  return `${limit.toLocaleString("pt-BR")} msgs/mês`;
}

export function evaluateProfessionalLimit(input: {
  activeCount: number;
  maxProfessionals: number | null;
  planName: string;
  willAddActive: boolean;
}) {
  const { activeCount, maxProfessionals, planName, willAddActive } = input;
  if (maxProfessionals == null) {
    return {
      allowed: true,
      remaining: null as number | null,
      reached: false,
      message: null as string | null,
    };
  }

  const remaining = Math.max(0, maxProfessionals - activeCount);
  const reached = activeCount >= maxProfessionals;
  const allowed = !willAddActive || !reached;
  const label = maxProfessionals === 1 ? "1 profissional ativo" : `${maxProfessionals} profissionais ativos`;

  return {
    allowed,
    remaining,
    reached,
    message: allowed
      ? null
      : `O plano ${planName} permite até ${label}. Desative outro profissional ou faça upgrade do plano para adicionar mais.`,
  };
}

export function evaluateMonthlyAiQuota(input: {
  used: number;
  limit: number | null;
  planName: string;
}) {
  const used = Math.max(0, Math.floor(input.used));
  const limit = input.limit;

  if (limit == null) {
    return {
      allowed: true,
      used,
      limit: null as number | null,
      remaining: null as number | null,
      percent: null as number | null,
      exhausted: false,
      nearLimit: false,
      message: null as string | null,
    };
  }

  if (limit <= 0) {
    return {
      allowed: false,
      used,
      limit: 0,
      remaining: 0,
      percent: 100,
      exhausted: true,
      nearLimit: false,
      message: `O plano ${input.planName} não inclui franquia de mensagens de IA. Faça upgrade do plano para liberar a IA.`,
    };
  }

  const remaining = Math.max(0, limit - used);
  const exhausted = used >= limit;
  const percent = Math.min(100, Math.round((used / limit) * 100));
  const nearLimit = !exhausted && percent >= 80;

  return {
    allowed: !exhausted,
    used,
    limit,
    remaining,
    percent,
    exhausted,
    nearLimit,
    message: exhausted
      ? `A franquia mensal de ${limit.toLocaleString("pt-BR")} mensagens de IA do plano ${input.planName} foi atingida. O atendimento humano continua normal e a franquia renova no dia 1º.`
      : null,
  };
}

/**
 * Returns the [start, end) Date bounds for the current calendar month in the
 * salon timezone (`America/Sao_Paulo`), plus a human-readable month label.
 */
export function currentBillingMonthBounds(now = new Date()) {
  const today = calendarDate(now); // YYYY-MM-DD
  const [yearStr, monthStr] = today.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr); // 1..12

  const nextYear = month === 12 ? year + 1 : year;
  const nextMonth = month === 12 ? 1 : month + 1;

  const startDateStr = `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-01`;
  const endDateStr = `${String(nextYear).padStart(4, "0")}-${String(nextMonth).padStart(2, "0")}-01`;

  const monthNames = [
    "jan",
    "fev",
    "mar",
    "abr",
    "mai",
    "jun",
    "jul",
    "ago",
    "set",
    "out",
    "nov",
    "dez",
  ];
  const monthLabel = `${monthNames[Math.max(0, Math.min(11, month - 1))]}/${year}`;

  return {
    start: zonedDateTime(startDateStr, "00:00"),
    end: zonedDateTime(endDateStr, "00:00"),
    monthLabel,
  };
}
