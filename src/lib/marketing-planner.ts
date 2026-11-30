import { calendarDate, monthStartEnd, parseMonthParam, shiftCalendarDate, tzParts, zonedDateTime } from "@/lib/dates";

export type PlannerPostStatus = "DRAFT" | "SCHEDULED" | "PUBLISHED" | "FAILED";
export type PlannerPublishTarget = "FEED" | "STORY";

export type PlannerPostItem = {
  id: string;
  serviceId: string | null;
  packageId: string | null;
  title: string;
  headline: string;
  caption: string;
  format: string;
  style: string;
  imageUrl: string;
  status: PlannerPostStatus;
  publishTarget: PlannerPublishTarget;
  scheduledFor: string | null;
  publishedAt: string | null;
  notes: string | null;
  instagramMediaId: string | null;
  instagramPermalink: string | null;
  errorMessage: string | null;
  createdAt: string;
};

export type SeasonalBeautyDate = {
  dateStr: string;
  title: string;
  suggestion: string;
};

export type PlannerCalendarCell = {
  dateStr: string;
  day: number;
  inCurrentMonth: boolean;
  isToday: boolean;
};

export const PLANNER_STATUS_LABEL: Record<PlannerPostStatus, string> = {
  DRAFT: "Rascunho",
  SCHEDULED: "Agendado",
  PUBLISHED: "Publicado",
  FAILED: "Erro",
};

export function parsePlannerStatus(value: unknown): PlannerPostStatus {
  const raw = String(value ?? "").trim().toUpperCase();
  if (raw === "SCHEDULED" || raw === "PUBLISHED" || raw === "FAILED") return raw;
  return "DRAFT";
}

export function parsePublishTarget(value: unknown): PlannerPublishTarget {
  return String(value ?? "").trim().toUpperCase() === "STORY" ? "STORY" : "FEED";
}

function pad(n: number) {
  return String(n).padStart(2, "0");
}

/** Returns the YYYY-MM-DD of the Nth weekday (0=Sun..6=Sat) of a given year & 1-indexed month. */
function nthWeekdayOfMonth(year: number, month: number, weekday: number, occurrence: number): string {
  const firstDayOfWeek = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const offset = (weekday - firstDayOfWeek + 7) % 7;
  const day = 1 + offset + (occurrence - 1) * 7;
  return `${year}-${pad(month)}-${pad(day)}`;
}

export function seasonalDatesForMonth(monthStr: string): SeasonalBeautyDate[] {
  const safe = parseMonthParam(monthStr);
  const [year, month] = safe.split("-").map(Number);

  const fixedByMonth: Record<number, { day: number; title: string; suggestion: string }[]> = {
    1: [
      { day: 10, title: "Cuidados de Verão", suggestion: "Cronograma pós-sol e hidratação profunda para proteger os fios no verão." },
      { day: 25, title: "Volta à Rotina", suggestion: "Combo de corte + tratamento para começar o ano renovada." },
    ],
    2: [
      { day: 14, title: "Beleza de Carnaval", suggestion: "Brilho, penteados duradouros e blindagem para curtir o feriado." },
    ],
    3: [
      { day: 8, title: "Dia da Mulher", suggestion: "Campanha especial Dia da Mulher com mimo ou condição exclusiva em pacotes." },
      { day: 15, title: "Dia do Consumidor", suggestion: "Oferta relâmpago de 24h nos serviços favoritos do salão." },
    ],
    4: [
      { day: 15, title: "Renovação de Outono", suggestion: "Reconstrução capilar e tons quentes que são tendência no outono." },
    ],
    5: [
      { day: 1, title: "Mês das Noivas", suggestion: "Produção de noivas, madrinhas e pacotes de dia especial." },
    ],
    6: [
      { day: 12, title: "Dia dos Namorados", suggestion: "Combo completo de beleza para arrasar no Dia dos Namorados." },
      { day: 21, title: "Início do Inverno", suggestion: "Hidratação intensa contra o ressecamento dos dias mais frios." },
    ],
    7: [
      { day: 20, title: "Dia do Amigo", suggestion: "Traga uma amiga e ganhem condição especial nos atendimentos." },
    ],
    8: [
      { day: 20, title: "Semana do Autocuidado", suggestion: "Reserve um momento só seu: spa capilar, mãos e pés." },
    ],
    9: [
      { day: 15, title: "Dia do Cliente", suggestion: "Agradecimento especial às clientes com bônus de cashback ou desconto." },
      { day: 22, title: "Chegada da Primavera", suggestion: "Iluminado natural, corte leve e cores vibrantes para a primavera." },
    ],
    10: [
      { day: 1, title: "Outubro Rosa", suggestion: "Campanha de conscientização e cuidado com a autoestima feminina." },
      { day: 31, title: "Esquenta Novembro", suggestion: "Lista VIP antecipada para garantir os melhores horários do mês." },
    ],
    11: [
      { day: 3, title: "Dia do Cabeleireiro", suggestion: "Bastidores da equipe e homenagem aos profissionais do salão." },
      { day: 15, title: "Esquenta Black Friday", suggestion: "Pré-venda de pacotes promocionais com vagas limitadas." },
    ],
    12: [
      { day: 5, title: "Agenda de Festas", suggestion: "Aviso de horários abertos para confraternizações, Natal e Réveillon." },
      { day: 24, title: "Véspera de Natal", suggestion: "Mensagem de Feliz Natal agradecendo às clientes pelo ano incrível." },
      { day: 31, title: "Réveillon", suggestion: "Retrospectiva e votos de um Ano Novo cheio de beleza e brilho." },
    ],
  };

  const results: SeasonalBeautyDate[] = (fixedByMonth[month] ?? []).map((item) => ({
    dateStr: `${year}-${pad(month)}-${pad(item.day)}`,
    title: item.title,
    suggestion: item.suggestion,
  }));

  // Moving Brazilian beauty calendar dates
  if (month === 5) {
    results.push({
      dateStr: nthWeekdayOfMonth(year, 5, 0, 2),
      title: "Dia das Mães",
      suggestion: "Vale-presente e pacotes especiais para presentear quem você ama no Dia das Mães.",
    });
  } else if (month === 8) {
    results.push({
      dateStr: nthWeekdayOfMonth(year, 8, 0, 2),
      title: "Dia dos Pais",
      suggestion: "Cuidados masculinos, corte e barba com vale-presente para o Dia dos Pais.",
    });
  } else if (month === 11) {
    results.push({
      dateStr: nthWeekdayOfMonth(year, 11, 5, 4),
      title: "Black Friday",
      suggestion: "Condições imperdíveis em combos e pacotes de sessões na Black Friday do salão.",
    });
  }

  return results.sort((a, b) => a.dateStr.localeCompare(b.dateStr));
}

export function buildPlannerMonthGrid(monthStr: string, todayStr: string = calendarDate()): PlannerCalendarCell[] {
  const safe = parseMonthParam(monthStr);
  const { from, to } = monthStartEnd(safe);

  const firstWeekday = new Date(`${from}T12:00:00Z`).getUTCDay(); // 0 = Sun
  const lastWeekday = new Date(`${to}T12:00:00Z`).getUTCDay();

  const gridStart = shiftCalendarDate(from, -firstWeekday);
  const gridEnd = shiftCalendarDate(to, 6 - lastWeekday);

  const cells: PlannerCalendarCell[] = [];
  let cursor = gridStart;
  while (cursor <= gridEnd && cells.length < 42) {
    cells.push({
      dateStr: cursor,
      day: Number(cursor.slice(8, 10)),
      inCurrentMonth: cursor.slice(0, 7) === safe,
      isToday: cursor === todayStr,
    });
    cursor = shiftCalendarDate(cursor, 1);
  }
  return cells;
}

export function postPlannerDateKey(post: Pick<PlannerPostItem, "scheduledFor" | "publishedAt" | "status">): string | null {
  const raw = post.scheduledFor ?? (post.status === "PUBLISHED" ? post.publishedAt : null);
  if (!raw) return null;
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return null;
  return calendarDate(parsed);
}

export function postPlannerTime(post: Pick<PlannerPostItem, "scheduledFor" | "publishedAt" | "status">): string {
  const raw = post.scheduledFor ?? (post.status === "PUBLISHED" ? post.publishedAt : null);
  if (!raw) return "10:00";
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return "10:00";
  const parts = tzParts(parsed);
  return `${pad(parts.hour)}:${pad(parts.minute)}`;
}

export function combineScheduledDateTime(dateStr: string | null | undefined, timeStr: string | null | undefined): Date | null {
  const cleanDate = String(dateStr ?? "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) return null;
  const rawTime = String(timeStr ?? "10:00").trim();
  const safeTime = /^\d{2}:\d{2}$/.test(rawTime) ? rawTime : "10:00";
  const dt = zonedDateTime(cleanDate, safeTime);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

export function filterPlannerPosts(
  posts: PlannerPostItem[],
  statusFilter: "ALL" | PlannerPostStatus,
  targetFilter: "ALL" | PlannerPublishTarget = "ALL",
): PlannerPostItem[] {
  return posts.filter((post) => {
    if (statusFilter !== "ALL" && post.status !== statusFilter) return false;
    if (targetFilter !== "ALL" && post.publishTarget !== targetFilter) return false;
    return true;
  });
}

export function summarizePlannerMonth(posts: PlannerPostItem[], monthStr: string) {
  const safe = parseMonthParam(monthStr);
  let scheduled = 0;
  let published = 0;
  let failed = 0;
  let unscheduledDrafts = 0;
  let monthDrafts = 0;

  for (const post of posts) {
    const dateKey = postPlannerDateKey(post);
    const inMonth = Boolean(dateKey && dateKey.slice(0, 7) === safe);

    if (!dateKey && post.status === "DRAFT") {
      unscheduledDrafts += 1;
      continue;
    }

    if (!inMonth) continue;

    if (post.status === "SCHEDULED") scheduled += 1;
    else if (post.status === "PUBLISHED") published += 1;
    else if (post.status === "FAILED") failed += 1;
    else if (post.status === "DRAFT") monthDrafts += 1;
  }

  return {
    scheduled,
    published,
    failed,
    monthDrafts,
    unscheduledDrafts,
    totalInMonth: scheduled + published + failed + monthDrafts,
  };
}
