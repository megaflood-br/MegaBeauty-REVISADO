export type WhatsAppLine = "primary" | "marketing";
export type MarketingAiScopeMode = "campaign_only" | "all_services";

export type MarketingWhatsAppConfig = {
  /** Prioriza o Número B (Marketing) nos disparos de campanhas. */
  enabled: boolean;
  /**
   * Permite usar o Número Oficial A como contingência se o Número B estiver desconectado.
   * Por segurança, nasce DESATIVADO (false): se o Número B cair ou sofrer bloqueio,
   * a fila de campanhas pausa automaticamente sem arriscar o Número Oficial A.
   */
  fallbackToPrimary: boolean;
  /** Permite que a Recepcionista IA atenda, tire dúvidas e agende leads que chegam no Número B. */
  aiEnabled: boolean;
  /**
   * campaign_only: IA atende e agenda apenas serviços da campanha; para outros serviços,
   * envia link direto com mensagem pronta para o WhatsApp Oficial A sem perder a cliente.
   * all_services: IA atende e agenda qualquer serviço também no Número B.
   */
  aiScopeMode: MarketingAiScopeMode;
  /** IDs dos serviços cobertos pelas campanhas do Número B (ex.: Depilação, Depilação a Laser). */
  campaignServiceIds: string[];
  /** Palavras-chave/ofertas extras aceitas na campanha (separadas por vírgula). */
  campaignKeywords: string;
  /** Instruções extras da IA exclusivas para leads que chegam pelo Número B (ex.: campanha Meta Ads). */
  campaignInstructions: string;
  /** Sobrescreve o número do WhatsApp Oficial A usado no link wa.me de transferência. */
  officialPhoneOverride: string;
  /** Template opcional da mensagem de transferência ({{servico}}, {{link}}, {{salao}}, {{campanha}}). */
  handoffMessageTemplate: string;
  /** Limite diário conservador de disparos ativos no Número B. */
  dailyLimit: number;
  /** Escalonamento/aquecimento gradual nos primeiros dias do chip de marketing. */
  warmupEnabled: boolean;
  /** Intervalo mínimo humano (em segundos) entre um disparo e o próximo na fila (concorrência 1). */
  minDelaySec: number;
  /** Intervalo máximo humano (em segundos) entre um disparo e o próximo na fila (concorrência 1). */
  maxDelaySec: number;
  /** Quantidade de falhas seguidas que aciona a pausa automática (circuit breaker). */
  maxConsecutiveErrors: number;
  /** Quantidade de quedas em 24h que aciona alerta de risco e pausa preventiva. */
  maxDisconnects24h: number;
  /** Detecta palavras-chave de opt-out ("parar", "não quero", "sair") e bloqueia reenvios globalmente. */
  autoOptOutEnabled: boolean;
  /** Resposta curta enviada quando a cliente solicita opt-out (opcional). */
  optOutConfirmationText: string;
};

export type MarketingQueueHealth = {
  paused: boolean;
  pauseReason: string | null;
  pausedAt: string | null;
  consecutiveErrors: number;
  disconnects24h: string[];
  lastDisconnectAt: string | null;
  lastErrorAt: string | null;
  lastErrorMessage: string | null;
  lastSentAt: string | null;
  lastState: string | null;
  lockedUntil: string | null;
  warmupStartedAt: string | null;
};

export const DEFAULT_MARKETING_HANDOFF_TEMPLATE =
  "Oi! Este número é dedicado às nossas campanhas ({{campanha}}), mas para agendar {{servico}} posso te passar direto para o nosso WhatsApp oficial — já deixei sua mensagem prontinha no link abaixo:\n{{link}}";

export const DEFAULT_OPT_OUT_CONFIRMATION =
  "Tudo certo! Removemos seu contato das nossas campanhas e você não receberá mais mensagens promocionais por aqui. Se precisar agendar algo no futuro, será sempre bem-vinda!";

function clampInt(value: unknown, fallback: number, min: number, max: number): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

export function normalizeWhatsAppLine(value?: string | null): WhatsAppLine {
  return value === "marketing" ? "marketing" : "primary";
}

export function defaultMarketingWhatsAppConfig(): MarketingWhatsAppConfig {
  return {
    enabled: true,
    fallbackToPrimary: false,
    aiEnabled: true,
    aiScopeMode: "campaign_only",
    campaignServiceIds: [],
    campaignKeywords: "",
    campaignInstructions: "",
    officialPhoneOverride: "",
    handoffMessageTemplate: "",
    dailyLimit: 30,
    warmupEnabled: true,
    minDelaySec: 25,
    maxDelaySec: 75,
    maxConsecutiveErrors: 3,
    maxDisconnects24h: 3,
    autoOptOutEnabled: true,
    optOutConfirmationText: "",
  };
}

export function normalizeMarketingWhatsAppConfig(
  input?: Partial<MarketingWhatsAppConfig> | null,
): MarketingWhatsAppConfig {
  const base = defaultMarketingWhatsAppConfig();
  if (!input) return base;
  const serviceIds = Array.isArray(input.campaignServiceIds)
    ? [...new Set(input.campaignServiceIds.map((id) => String(id ?? "").trim()).filter(Boolean))].slice(0, 60)
    : [];
  const minDelaySec = clampInt(input.minDelaySec, base.minDelaySec, 10, 300);
  const maxDelaySec = Math.max(minDelaySec, clampInt(input.maxDelaySec, base.maxDelaySec, 15, 600));
  return {
    enabled: input.enabled !== false,
    fallbackToPrimary: input.fallbackToPrimary === true,
    aiEnabled: input.aiEnabled !== false,
    aiScopeMode: input.aiScopeMode === "all_services" ? "all_services" : "campaign_only",
    campaignServiceIds: serviceIds,
    campaignKeywords: String(input.campaignKeywords ?? "").trim().slice(0, 300),
    campaignInstructions: String(input.campaignInstructions ?? "").trim().slice(0, 600),
    officialPhoneOverride: String(input.officialPhoneOverride ?? "").replace(/\D/g, "").slice(0, 15),
    handoffMessageTemplate: String(input.handoffMessageTemplate ?? "").trim().slice(0, 600),
    dailyLimit: clampInt(input.dailyLimit, base.dailyLimit, 5, 500),
    warmupEnabled: input.warmupEnabled !== false,
    minDelaySec,
    maxDelaySec,
    maxConsecutiveErrors: clampInt(input.maxConsecutiveErrors, base.maxConsecutiveErrors, 1, 10),
    maxDisconnects24h: clampInt(input.maxDisconnects24h, base.maxDisconnects24h, 1, 10),
    autoOptOutEnabled: input.autoOptOutEnabled !== false,
    optOutConfirmationText: String(input.optOutConfirmationText ?? "").trim().slice(0, 320),
  };
}

export function parseMarketingWhatsAppConfig(raw?: string | null): MarketingWhatsAppConfig {
  if (!raw || typeof raw !== "string") return defaultMarketingWhatsAppConfig();
  try {
    return normalizeMarketingWhatsAppConfig(JSON.parse(raw) as Partial<MarketingWhatsAppConfig>);
  } catch {
    return defaultMarketingWhatsAppConfig();
  }
}

export function serializeMarketingWhatsAppConfig(input: Partial<MarketingWhatsAppConfig>): string {
  return JSON.stringify(normalizeMarketingWhatsAppConfig(input));
}

export function defaultMarketingQueueHealth(): MarketingQueueHealth {
  return {
    paused: false,
    pauseReason: null,
    pausedAt: null,
    consecutiveErrors: 0,
    disconnects24h: [],
    lastDisconnectAt: null,
    lastErrorAt: null,
    lastErrorMessage: null,
    lastSentAt: null,
    lastState: null,
    lockedUntil: null,
    warmupStartedAt: null,
  };
}

export function pruneDisconnects24h(timestamps: string[], now = new Date()): string[] {
  const cutoff = now.getTime() - 24 * 60 * 60 * 1000;
  return timestamps
    .filter((iso) => {
      const ms = Date.parse(iso);
      return Number.isFinite(ms) && ms >= cutoff;
    })
    .slice(-20);
}

export function parseMarketingQueueHealth(raw?: string | null, now = new Date()): MarketingQueueHealth {
  const base = defaultMarketingQueueHealth();
  if (!raw || typeof raw !== "string") return base;
  try {
    const parsed = JSON.parse(raw) as Partial<MarketingQueueHealth>;
    return {
      paused: parsed.paused === true,
      pauseReason: typeof parsed.pauseReason === "string" && parsed.pauseReason.trim() ? parsed.pauseReason.trim() : null,
      pausedAt: typeof parsed.pausedAt === "string" ? parsed.pausedAt : null,
      consecutiveErrors: clampInt(parsed.consecutiveErrors, 0, 0, 100),
      disconnects24h: Array.isArray(parsed.disconnects24h)
        ? pruneDisconnects24h(parsed.disconnects24h.map(String), now)
        : [],
      lastDisconnectAt: typeof parsed.lastDisconnectAt === "string" ? parsed.lastDisconnectAt : null,
      lastErrorAt: typeof parsed.lastErrorAt === "string" ? parsed.lastErrorAt : null,
      lastErrorMessage:
        typeof parsed.lastErrorMessage === "string" && parsed.lastErrorMessage.trim()
          ? parsed.lastErrorMessage.trim().slice(0, 240)
          : null,
      lastSentAt: typeof parsed.lastSentAt === "string" ? parsed.lastSentAt : null,
      lastState: typeof parsed.lastState === "string" ? parsed.lastState : null,
      lockedUntil: typeof parsed.lockedUntil === "string" ? parsed.lockedUntil : null,
      warmupStartedAt: typeof parsed.warmupStartedAt === "string" ? parsed.warmupStartedAt : null,
    };
  } catch {
    return base;
  }
}

export function serializeMarketingQueueHealth(health: MarketingQueueHealth, now = new Date()): string {
  return JSON.stringify({
    ...health,
    disconnects24h: pruneDisconnects24h(health.disconnects24h, now),
  });
}

/**
 * Computes the effective daily dispatch cap for Marketing line B, applying
 * conservative ramp-up stages during the chip's first 14 days when warmup is enabled.
 */
export function computeEffectiveDailyLimit(
  config: Pick<MarketingWhatsAppConfig, "dailyLimit" | "warmupEnabled">,
  warmupStartedAt?: string | null,
  now = new Date(),
): { limit: number; warmupDay: number; warmupStageLabel: string | null } {
  const configured = clampInt(config.dailyLimit, 30, 5, 500);
  if (!config.warmupEnabled) {
    return { limit: configured, warmupDay: 0, warmupStageLabel: null };
  }
  const startMs = warmupStartedAt ? Date.parse(warmupStartedAt) : NaN;
  const elapsedDays = Number.isFinite(startMs)
    ? Math.max(1, Math.floor((now.getTime() - startMs) / (24 * 60 * 60 * 1000)) + 1)
    : 1;

  if (elapsedDays <= 3) {
    return {
      limit: Math.min(configured, 20),
      warmupDay: elapsedDays,
      warmupStageLabel: `Aquecimento dia ${elapsedDays}/14 (teto inicial conservador)`,
    };
  }
  if (elapsedDays <= 7) {
    return {
      limit: Math.min(configured, 40),
      warmupDay: elapsedDays,
      warmupStageLabel: `Aquecimento dia ${elapsedDays}/14 (escala moderada)`,
    };
  }
  if (elapsedDays <= 14) {
    return {
      limit: Math.min(configured, 70),
      warmupDay: elapsedDays,
      warmupStageLabel: `Aquecimento dia ${elapsedDays}/14 (escala progressiva)`,
    };
  }
  return {
    limit: configured,
    warmupDay: elapsedDays,
    warmupStageLabel: null,
  };
}

/**
 * Picks a variable human-like interval (in ms) between consecutive queued dispatches.
 */
export function randomHumanDelayMs(
  minDelaySec: number,
  maxDelaySec: number,
  random: () => number = Math.random,
): number {
  const min = clampInt(minDelaySec, 25, 10, 300);
  const max = Math.max(min, clampInt(maxDelaySec, 75, 15, 600));
  const jitter = Math.min(1, Math.max(0, random()));
  const seconds = min + Math.round((max - min) * jitter);
  return seconds * 1000;
}

/**
 * Normalizes a Brazilian or international WhatsApp number into clean digits for `https://wa.me/<digits>`.
 */
export function normalizeWhatsAppLinkDigits(raw?: string | null): string {
  const digits = String(raw ?? "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.length === 10 || digits.length === 11) {
    return `55${digits}`;
  }
  if (digits.length >= 12 && digits.length <= 15) {
    return digits;
  }
  return "";
}

export function resolveOfficialWhatsAppDigits(input: {
  override?: string | null;
  primaryProvider?: string | null;
  primaryEvolutionNumber?: string | null;
  primaryMetaNumber?: string | null;
  tenantPhone?: string | null;
}): string {
  const candidates =
    input.primaryProvider === "official"
      ? [input.override, input.primaryMetaNumber, input.primaryEvolutionNumber, input.tenantPhone]
      : [input.override, input.primaryEvolutionNumber, input.primaryMetaNumber, input.tenantPhone];
  for (const candidate of candidates) {
    const normalized = normalizeWhatsAppLinkDigits(candidate);
    if (normalized) return normalized;
  }
  return "";
}

export function buildOfficialWhatsAppHandoffLink(officialPhone: string, prefilledMessage: string): string {
  const digits = normalizeWhatsAppLinkDigits(officialPhone);
  if (!digits) return "";
  const text = prefilledMessage.trim();
  return text ? `https://wa.me/${digits}?text=${encodeURIComponent(text)}` : `https://wa.me/${digits}`;
}

function fold(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const EXACT_OPT_OUT_WORDS = new Set([
  "parar",
  "pare",
  "sair",
  "stop",
  "descadastrar",
  "remover",
  "chega",
  "optout",
  "opt out",
  "nao quero",
  "nao quero mais",
  "nao tenho interesse",
  "sem interesse",
  "bloquear",
]);

const OPT_OUT_PHRASES = [
  "parar de receber",
  "pare de mandar",
  "para de mandar",
  "pare de enviar",
  "para de enviar",
  "nao mande mais",
  "nao manda mais",
  "nao envie mais",
  "nao enviar mais",
  "nao quero receber",
  "nao quero mais receber",
  "nao quero mensagens",
  "nao quero propaganda",
  "nao quero promocao",
  "nao quero promocoes",
  "cancelar mensagens",
  "cancelar campanha",
  "cancelar campanhas",
  "cancelar cadastro",
  "tirar da lista",
  "tire da lista",
  "tira da lista",
  "me tira da lista",
  "me tire da lista",
  "remover meu numero",
  "remova meu numero",
  "remover da lista",
  "remova da lista",
  "descadastrar meu numero",
  "nao tenho interesse",
  "nao quero mais contato",
];

const OPT_OUT_FALSE_POSITIVE_HINTS = [
  "meu horario",
  "meu agendamento",
  "agendar",
  "remarcar",
  "cancelar horario",
  "cancelar meu",
  "desmarcar",
  "quanto custa",
  "valor",
];

/**
 * Detects instant marketing opt-out intent in Portuguese/English messages
 * without false positives on normal appointment cancellation or booking inquiries.
 */
export function isMarketingOptOutMessage(rawText: string): boolean {
  const trimmed = String(rawText ?? "").trim();
  if (!trimmed || trimmed.length > 140) return false;
  const folded = fold(trimmed);
  if (!folded) return false;

  if (OPT_OUT_FALSE_POSITIVE_HINTS.some((hint) => folded.includes(hint))) {
    return false;
  }
  if (EXACT_OPT_OUT_WORDS.has(folded)) {
    return true;
  }
  if (OPT_OUT_PHRASES.some((phrase) => folded.includes(phrase))) {
    return true;
  }
  // Short standalone "nao quero" / "parar" with polite suffix (e.g. "parar por favor", "nao quero obrigado")
  if (
    folded.split(" ").length <= 5 &&
    /^(parar|pare|sair|stop|descadastrar|nao quero)(\s+(por favor|pfv|obrigado|obrigada|vlw|valeu|mais))+$/.test(folded)
  ) {
    return true;
  }
  return false;
}

const STOP_WORDS = new Set([
  "de",
  "da",
  "do",
  "das",
  "dos",
  "em",
  "no",
  "na",
  "para",
  "por",
  "com",
  "sem",
  "e",
  "ou",
  "a",
  "o",
  "os",
  "as",
  "um",
  "uma",
  "sessao",
  "completo",
  "completa",
  "simples",
  "feminino",
  "masculino",
  "servico",
  "procedimento",
]);

function serviceMatchesText(textFolded: string, serviceName: string): boolean {
  const svcFold = fold(serviceName);
  if (!svcFold || !textFolded) return false;
  if (new RegExp(`(^|\\s)${escapeRegex(svcFold)}(\\s|$)`).test(textFolded)) {
    return true;
  }
  const tokens = svcFold.split(" ").filter((token) => token.length >= 4 && !STOP_WORDS.has(token));
  if (!tokens.length) return false;
  if (tokens.length === 1) {
    return new RegExp(`(^|\\s)${escapeRegex(tokens[0])}(\\s|$)`).test(textFolded);
  }
  const matched = tokens.filter((token) => new RegExp(`(^|\\s)${escapeRegex(token)}(\\s|$)`).test(textFolded));
  return matched.length >= Math.min(2, tokens.length);
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export type MarketingScopeCatalogService = {
  id?: string;
  name: string;
};

export type MarketingScopeDecision =
  | { decision: "allow"; matchedCampaignServices: string[] }
  | { decision: "handoff_official"; requestedServices: string[]; campaignServices: string[] };

/**
 * Evaluates whether an inbound message on Marketing WhatsApp B should be handled
 * on line B or warmly handed off to Official WhatsApp A.
 */
export function evaluateMarketingLineScope(input: {
  incoming: string;
  catalogServices: MarketingScopeCatalogService[];
  config: MarketingWhatsAppConfig;
}): MarketingScopeDecision {
  const { config, catalogServices } = input;
  if (config.aiScopeMode !== "campaign_only" || !config.campaignServiceIds.length) {
    return { decision: "allow", matchedCampaignServices: [] };
  }

  const campaignIdSet = new Set(config.campaignServiceIds);
  const campaignServices = catalogServices.filter((svc) => svc.id && campaignIdSet.has(svc.id));
  if (!campaignServices.length) {
    return { decision: "allow", matchedCampaignServices: [] };
  }

  const textFold = fold(input.incoming);
  if (!textFold) return { decision: "allow", matchedCampaignServices: [] };

  const matchedCampaign = campaignServices.filter((svc) => serviceMatchesText(textFold, svc.name));
  if (matchedCampaign.length > 0) {
    return { decision: "allow", matchedCampaignServices: matchedCampaign.map((s) => s.name) };
  }

  const keywords = config.campaignKeywords
    .split(/[,;\n]+/)
    .map((item) => fold(item))
    .filter((item) => item.length >= 3);
  if (keywords.some((kw) => textFold.includes(kw))) {
    return { decision: "allow", matchedCampaignServices: campaignServices.map((s) => s.name) };
  }

  const otherServices = catalogServices.filter((svc) => !svc.id || !campaignIdSet.has(svc.id));
  const matchedOther = otherServices.filter((svc) => serviceMatchesText(textFold, svc.name));

  const campaignTokens = new Set(
    campaignServices.flatMap((svc) =>
      fold(svc.name)
        .split(" ")
        .filter((token) => token.length >= 4 && !STOP_WORDS.has(token)),
    ),
  );
  const mentionsCampaignStem = [...campaignTokens].some((token) =>
    new RegExp(`(^|\\s)${escapeRegex(token)}(\\s|$)`).test(textFold),
  );
  if (mentionsCampaignStem) {
    return { decision: "allow", matchedCampaignServices: campaignServices.map((s) => s.name) };
  }

  if (matchedOther.length > 0) {
    return {
      decision: "handoff_official",
      requestedServices: [...new Set(matchedOther.map((s) => s.name))],
      campaignServices: campaignServices.map((s) => s.name),
    };
  }

  return { decision: "allow", matchedCampaignServices: [] };
}

/**
 * Checks whether any service names passed to `create_appointment` are outside the Marketing B campaign scope.
 */
export function findOutOfScopeMarketingServices(
  requestedNames: string[],
  catalogServices: MarketingScopeCatalogService[],
  config: MarketingWhatsAppConfig,
): { outOfScope: string[]; campaignServices: string[] } {
  if (config.aiScopeMode !== "campaign_only" || !config.campaignServiceIds.length) {
    return { outOfScope: [], campaignServices: [] };
  }
  const campaignIdSet = new Set(config.campaignServiceIds);
  const campaignServices = catalogServices.filter((svc) => svc.id && campaignIdSet.has(svc.id));
  if (!campaignServices.length) return { outOfScope: [], campaignServices: [] };

  const outOfScope: string[] = [];
  for (const name of requestedNames) {
    const clean = fold(name);
    if (!clean) continue;
    const matchedCampaign = campaignServices.some((svc) => fold(svc.name) === clean || serviceMatchesText(clean, svc.name));
    if (!matchedCampaign) {
      outOfScope.push(name);
    }
  }
  return {
    outOfScope,
    campaignServices: campaignServices.map((s) => s.name),
  };
}

export function buildMarketingHandoffReply(input: {
  salonName: string;
  requestedServices: string[];
  campaignServices: string[];
  officialDigits: string;
  config: Pick<MarketingWhatsAppConfig, "handoffMessageTemplate">;
}): string {
  const requestedLabel = input.requestedServices.length
    ? input.requestedServices.join(" e ")
    : "esse atendimento";
  const campaignLabel = input.campaignServices.length
    ? input.campaignServices.slice(0, 4).join(", ")
    : "nossas campanhas";

  const prefilled = `Oi! Vim pelo WhatsApp de campanhas do ${input.salonName} e gostaria de agendar ${requestedLabel}.`;
  const link = buildOfficialWhatsAppHandoffLink(input.officialDigits, prefilled);

  if (!link) {
    return `Oi! Este número é dedicado às nossas campanhas (${campaignLabel}). Para agendar ${requestedLabel}, fale com nosso WhatsApp oficial do ${input.salonName} — já deixei a equipe avisada para te atender por lá!`;
  }

  const template = input.config.handoffMessageTemplate.trim() || DEFAULT_MARKETING_HANDOFF_TEMPLATE;
  return template
    .replace(/\{\{\s*servico\s*\}\}/gi, requestedLabel)
    .replace(/\{\{\s*campanha\s*\}\}/gi, campaignLabel)
    .replace(/\{\{\s*salao\s*\}\}/gi, input.salonName)
    .replace(/\{\{\s*link\s*\}\}/gi, link);
}

export function buildMarketingLineSystemPromptAddon(input: {
  salonName: string;
  config: MarketingWhatsAppConfig;
  catalogServices: MarketingScopeCatalogService[];
  officialDigits: string;
}): string {
  const campaignIdSet = new Set(input.config.campaignServiceIds);
  const campaignServices = input.catalogServices
    .filter((svc) => svc.id && campaignIdSet.has(svc.id))
    .map((svc) => svc.name);

  const lines: string[] = [
    "CANAL ATIVO: Você está respondendo no WhatsApp de MARKETING / CAMPANHAS (Número B) do salão.",
    "ESTILO ANTI-BLOQUEIO E JANELA DE RESPOSTA: Quando o lead responder à campanha ou mandar a primeira mensagem, responda de forma BEM CURTA, natural e humana (1 a 3 frases curtas por mensagem, como uma recepcionista real no WhatsApp). NUNCA envie textões promocionais, listas enormes ou links que o cliente não pediu na primeira resposta. Primeiro acolha, responda a dúvida direta e faça uma pergunta simples para avançar o agendamento.",
  ];

  if (input.config.campaignInstructions) {
    lines.push(`Instruções da campanha ativa no Número B: ${input.config.campaignInstructions}`);
  }

  if (input.config.aiScopeMode === "campaign_only" && campaignServices.length > 0) {
    const sampleLink = buildOfficialWhatsAppHandoffLink(
      input.officialDigits,
      `Oi! Vim pelo WhatsApp de campanhas do ${input.salonName} e gostaria de agendar outro serviço.`,
    );
    lines.push(
      `ESCOPO PERMITIDO NO NÚMERO B: Você PODE tirar dúvidas, informar valores e agendar normalmente SOMENTE os serviços da campanha: ${campaignServices.join(", ")}.`,
    );
    lines.push(
      sampleLink
        ? `TRANSFERÊNCIA SEM PERDER A CLIENTE: SOMENTE quando a cliente pedir explicitamente um serviço fora dessa lista (por exemplo manicure, corte ou escova), NÃO tente agendar neste número. Responda de forma breve e simpática explicando que este WhatsApp é exclusivo da campanha (${campaignServices.join(", ")}) e envie o link direto do nosso WhatsApp oficial já com mensagem pronta: ${sampleLink}`
        : `TRANSFERÊNCIA SEM PERDER A CLIENTE: SOMENTE quando a cliente pedir explicitamente um serviço fora dessa lista (${campaignServices.join(", ")}), NÃO agende neste número e oriente de forma breve para falar no WhatsApp oficial do ${input.salonName}.`,
    );
  } else {
    lines.push(
      "ESCOPO NO NÚMERO B: Você pode tirar dúvidas e agendar qualquer serviço ativo do catálogo normalmente por este número de campanhas.",
    );
  }

  return lines.join("\n");
}
