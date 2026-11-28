import { calendarDate, tzParts } from "@/lib/dates";
import { formatBRL } from "@/lib/money";

export type InboxFilterTab = "all" | "open" | "unread";

export type TopServiceStat = {
  name: string;
  count: number;
};

export type TopProfessionalStat = {
  name: string;
  visits: number;
};

export type ClientChatInsights = {
  isTopClient: boolean;
  vipLabel: string | null;
  locationLabel: string | null;
  lastVisitLabel: string;
  packagesBought: number;
  packagesRemaining: number;
  closedComandasCount: number;
  totalSpentCents: number;
  topServices: TopServiceStat[];
  topProfessionals: TopProfessionalStat[];
};

export type QuickReplyTemplate = {
  id: string;
  command: string;
  title: string;
  text: string;
};

export type ClientPackageLike = {
  status: string;
  remaining: number;
  expiresAt: Date | string | null;
  items?: { remainingQty: number }[];
};

export type ComandaInsightLike = {
  id: string;
  status: string;
  appointmentId: string | null;
  occurredAt: Date | string;
  closedAt: Date | string | null;
  createdAt: Date | string;
  totalCents: number;
  professional: { id: string; name: string; nickname?: string | null } | null;
  items: {
    type: string;
    description: string;
    quantity: number;
    service: { id: string; name: string } | null;
    professional: { id: string; name: string; nickname?: string | null } | null;
  }[];
};

export type AppointmentInsightLike = {
  id: string;
  startAt: Date | string;
  status: string;
  professional: { id: string; name: string; nickname?: string | null } | null;
  items: {
    service: { id: string; name: string } | null;
    professional: { id: string; name: string; nickname?: string | null } | null;
  }[];
};

function toDate(value: Date | string | null | undefined): Date | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function normalizeKey(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function firstNameOf(fullName: string | null | undefined): string {
  const clean = (fullName ?? "").trim();
  if (!clean) return "";
  return clean.split(/\s+/)[0] ?? "";
}

function shortProfessionalName(prof: { name: string; nickname?: string | null }): string {
  const nick = prof.nickname?.trim();
  if (nick) return nick;
  return firstNameOf(prof.name) || prof.name.trim();
}

export function formatCompactBRL(cents: number): string {
  if (cents % 100 === 0) {
    return (cents / 100).toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL",
      maximumFractionDigits: 0,
    });
  }
  return formatBRL(cents);
}

export function resolveVipBadge(
  tags: string | null | undefined,
  closedComandasCount: number,
  totalSpentCents: number,
): { isTopClient: boolean; vipLabel: string | null } {
  const parsed = (tags ?? "")
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean);

  const explicitVip = parsed.find((tag) =>
    /\b(top|vip|ouro|diamante|premium|fidelidade|estrela)\b/i.test(normalizeKey(tag)),
  );
  if (explicitVip) {
    const norm = normalizeKey(explicitVip);
    const label = norm === "top" || norm === "top clientes" ? "TOP Clientes" : explicitVip;
    return { isTopClient: true, vipLabel: label };
  }

  if (closedComandasCount >= 5 || totalSpentCents >= 150_000) {
    return { isTopClient: true, vipLabel: "TOP Clientes" };
  }

  return { isTopClient: false, vipLabel: null };
}

export function formatLastVisitRelative(lastVisit: Date | null, now: Date = new Date()): string {
  if (!lastVisit) return "sem visitas";

  const visitStr = calendarDate(lastVisit);
  const nowStr = calendarDate(now);
  if (visitStr === nowStr) return "hoje";

  const visitMidnightUtc = Date.parse(`${visitStr}T00:00:00Z`);
  const nowMidnightUtc = Date.parse(`${nowStr}T00:00:00Z`);
  const diffDays = Math.round((nowMidnightUtc - visitMidnightUtc) / 86_400_000);

  if (diffDays <= 0) return "hoje";
  if (diffDays === 1) return "ontem";
  if (diffDays < 30) return `há ${diffDays} dias`;

  const p = tzParts(lastVisit);
  const nowP = tzParts(now);
  const dd = String(p.day).padStart(2, "0");
  const mm = String(p.month).padStart(2, "0");
  if (p.year === nowP.year) return `${dd}/${mm}`;
  return `${dd}/${mm}/${p.year}`;
}

export function formatConversationTimestamp(dateValue: Date | string, now: Date = new Date()): string {
  const date = toDate(dateValue);
  if (!date) return "";
  const msgDay = calendarDate(date);
  const today = calendarDate(now);
  const p = tzParts(date);
  const hh = String(p.hour).padStart(2, "0");
  const min = String(p.minute).padStart(2, "0");

  if (msgDay === today) return `${hh}:${min}`;

  const msgMidnight = Date.parse(`${msgDay}T00:00:00Z`);
  const todayMidnight = Date.parse(`${today}T00:00:00Z`);
  const diffDays = Math.round((todayMidnight - msgMidnight) / 86_400_000);
  if (diffDays === 1) return "Ontem";

  const dd = String(p.day).padStart(2, "0");
  const mm = String(p.month).padStart(2, "0");
  return `${dd}/${mm}`;
}

export function isAutomaticMessageSource(source: string | null | undefined): boolean {
  if (!source) return false;
  return source.trim().toUpperCase() !== "HUMAN";
}

export function computeClientChatInsights({
  client,
  packages,
  comandas,
  appointments,
  now = new Date(),
}: {
  client: {
    tags?: string | null;
    district?: string | null;
    city?: string | null;
  };
  packages: ClientPackageLike[];
  comandas: ComandaInsightLike[];
  appointments: AppointmentInsightLike[];
  now?: Date;
}): ClientChatInsights {
  const validPackages = packages.filter((pkg) => pkg.status.toUpperCase() !== "CANCELLED");
  const packagesBought = validPackages.length;
  const packagesRemaining = validPackages.reduce((sum, pkg) => {
    if (pkg.status.toUpperCase() !== "ACTIVE") return sum;
    const expires = toDate(pkg.expiresAt);
    if (expires && expires.getTime() < now.getTime()) return sum;
    if (pkg.items && pkg.items.length > 0) {
      return sum + pkg.items.reduce((itemSum, item) => itemSum + Math.max(0, item.remainingQty), 0);
    }
    return sum + Math.max(0, pkg.remaining);
  }, 0);

  const closedComandas = comandas.filter((row) => row.status.toUpperCase() === "CLOSED");
  const closedComandasCount = closedComandas.length;
  const totalSpentCents = closedComandas.reduce((sum, row) => sum + Math.max(0, row.totalCents), 0);

  const linkedAppointmentIds = new Set(
    closedComandas.map((row) => row.appointmentId).filter((id): id is string => Boolean(id)),
  );

  // Visit dates for "Última visita"
  let latestVisit: Date | null = null;
  const considerVisitDate = (candidate: Date | null) => {
    if (!candidate) return;
    if (!latestVisit || candidate.getTime() > latestVisit.getTime()) {
      latestVisit = candidate;
    }
  };

  for (const comanda of closedComandas) {
    considerVisitDate(toDate(comanda.closedAt) ?? toDate(comanda.occurredAt) ?? toDate(comanda.createdAt));
  }

  // Service frequency & professional visit counts
  const serviceMap = new Map<string, { name: string; count: number }>();
  const profMap = new Map<string, { name: string; visits: number }>();

  const bumpService = (rawName: string, qty = 1) => {
    const clean = rawName.trim();
    if (!clean) return;
    const key = normalizeKey(clean);
    const weight = Math.max(1, Math.round(qty));
    const current = serviceMap.get(key);
    if (current) {
      current.count += weight;
    } else {
      serviceMap.set(key, { name: clean, count: weight });
    }
  };

  const bumpProfVisit = (
    prof: { id: string; name: string; nickname?: string | null } | null | undefined,
    seenInVisit: Set<string>,
  ) => {
    if (!prof || !prof.id || seenInVisit.has(prof.id)) return;
    seenInVisit.add(prof.id);
    const current = profMap.get(prof.id);
    if (current) {
      current.visits += 1;
    } else {
      profMap.set(prof.id, { name: shortProfessionalName(prof), visits: 1 });
    }
  };

  for (const comanda of closedComandas) {
    const seenProfs = new Set<string>();
    let hasItemProf = false;

    for (const item of comanda.items) {
      if (item.type.toUpperCase() === "SERVICE" || item.service) {
        const serviceName = item.service?.name || item.description;
        bumpService(serviceName, item.quantity);
      }
      if (item.professional) {
        hasItemProf = true;
        bumpProfVisit(item.professional, seenProfs);
      }
    }

    if (!hasItemProf && comanda.professional) {
      bumpProfVisit(comanda.professional, seenProfs);
    }
  }

  for (const appt of appointments) {
    const status = appt.status.toUpperCase();
    if (status === "CANCELLED" || status === "NO_SHOW") continue;

    const start = toDate(appt.startAt);
    if (start && (start.getTime() <= now.getTime() || status === "COMPLETED" || status === "IN_PROGRESS")) {
      considerVisitDate(start);
    }

    if (linkedAppointmentIds.has(appt.id)) continue;

    const seenProfs = new Set<string>();
    let hasItemProf = false;
    for (const item of appt.items) {
      if (item.service?.name) {
        bumpService(item.service.name, 1);
      }
      if (item.professional) {
        hasItemProf = true;
        bumpProfVisit(item.professional, seenProfs);
      }
    }
    if (!hasItemProf && appt.professional) {
      bumpProfVisit(appt.professional, seenProfs);
    }
  }

  const topServices = Array.from(serviceMap.values())
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "pt-BR"))
    .slice(0, 4);

  const topProfessionals = Array.from(profMap.values())
    .sort((a, b) => b.visits - a.visits || a.name.localeCompare(b.name, "pt-BR"))
    .slice(0, 3);

  const { isTopClient, vipLabel } = resolveVipBadge(client.tags, closedComandasCount, totalSpentCents);
  const locationLabel = client.district?.trim() || client.city?.trim() || null;

  return {
    isTopClient,
    vipLabel,
    locationLabel,
    lastVisitLabel: formatLastVisitRelative(latestVisit, now),
    packagesBought,
    packagesRemaining,
    closedComandasCount,
    totalSpentCents,
    topServices,
    topProfessionals,
  };
}

export type FilterableConversation = {
  id: string;
  phone: string;
  unread: number;
  clientName: string | null;
  locationLabel: string | null;
  vipLabel: string | null;
  lastMessageBody: string;
  lastMessageDirection: string | null;
};

export function isConversationOpen(conversation: Pick<FilterableConversation, "unread" | "lastMessageDirection">): boolean {
  return conversation.unread > 0 || conversation.lastMessageDirection === "IN";
}

export function filterInboxConversations<T extends FilterableConversation>(
  conversations: T[],
  tab: InboxFilterTab,
  query: string,
): T[] {
  const byTab = conversations.filter((item) => {
    if (tab === "unread") return item.unread > 0;
    if (tab === "open") return isConversationOpen(item);
    return true;
  });

  const cleanQuery = normalizeKey(query);
  if (!cleanQuery) return byTab;

  return byTab.filter((item) => {
    const haystack = normalizeKey(
      [item.clientName, item.phone, item.locationLabel, item.vipLabel, item.lastMessageBody]
        .filter(Boolean)
        .join(" "),
    );
    return haystack.includes(cleanQuery);
  });
}

export function buildQuickReplies({
  salonName,
  salonAddress,
  openTime = "09:00",
  closeTime = "19:00",
  bookingUrl,
  clientName,
}: {
  salonName: string;
  salonAddress?: string | null;
  openTime?: string | null;
  closeTime?: string | null;
  bookingUrl?: string | null;
  clientName?: string | null;
}): QuickReplyTemplate[] {
  const first = firstNameOf(clientName);
  const hi = first ? `Oi ${first}!` : "Oi!";
  const addressPart = salonAddress?.trim()
    ? `Nosso endereço é ${salonAddress.trim()}.`
    : `Estamos te esperando aqui no ${salonName}.`;
  const bookingPart = bookingUrl?.trim()
    ? `Você pode escolher o melhor horário direto pelo link: ${bookingUrl.trim()}`
    : "Qual dia e período ficam melhores para você?";

  return [
    {
      id: "horario",
      command: "/horario",
      title: "Horário de funcionamento",
      text: `${hi} Estamos abertos hoje das ${openTime || "09:00"} às ${closeTime || "19:00"}. Quer que eu reserve um horário para você?`,
    },
    {
      id: "confirmar",
      command: "/confirmar",
      title: "Confirmar agendamento",
      text: `${hi} Passando para confirmar o seu horário aqui no ${salonName}. Podemos manter tudo certinho?`,
    },
    {
      id: "agendar",
      command: "/agendar",
      title: "Enviar agendamento",
      text: `${hi} Vamos reservar o seu próximo atendimento no ${salonName}? ${bookingPart}`,
    },
    {
      id: "endereco",
      command: "/endereco",
      title: "Endereço e localização",
      text: `${hi} ${addressPart} Qualquer dúvida para chegar, é só chamar por aqui.`,
    },
    {
      id: "posvenda",
      command: "/posvenda",
      title: "Pesquisa pós-atendimento",
      text: `${hi} Foi um prazer receber você hoje no ${salonName}. Quando puder, conta pra gente como foi a sua experiência!`,
    },
    {
      id: "reagendar",
      command: "/reagendar",
      title: "Reagendar horário",
      text: `${hi} Sem problemas! Posso ajustar o seu horário. Qual dia e horário ficam mais confortáveis para você?`,
    },
  ];
}
