import { prisma } from "@/lib/db";
import { calendarDate, rangeOfCalendarDate } from "@/lib/dates";
import {
  isMarketingWhatsAppConnected,
  isSalonWhatsAppConnected,
  sendSalonWhatsApp,
} from "@/lib/whatsapp-send";
import { spin } from "@/lib/whatsapp-copy";
import {
  computeEffectiveDailyLimit,
  parseMarketingQueueHealth,
  parseMarketingWhatsAppConfig,
  pruneDisconnects24h,
  randomHumanDelayMs,
  serializeMarketingQueueHealth,
  type MarketingQueueHealth,
  type MarketingWhatsAppConfig,
  type WhatsAppLine,
} from "@/lib/whatsapp-marketing-line";
import {
  MARKETING_SEND_MAX,
  marketingPhoneKeys,
  nextCampaignStatus,
  renderMarketingBody,
  summarizeMarketing,
} from "@/lib/marketing";
import { PROMOTIONAL_CAMPAIGN_TRIGGERS } from "@/lib/whatsapp-campaigns";
import { checkPlatformModule } from "@/lib/platform-modules-server";

type RunnerSlot = {
  running: boolean;
  timer: ReturnType<typeof setTimeout> | null;
};

const globalQueueState = globalThis as unknown as {
  __mktQueueRunners?: Map<string, RunnerSlot>;
};

function getRunnerSlot(tenantId: string): RunnerSlot {
  if (!globalQueueState.__mktQueueRunners) {
    globalQueueState.__mktQueueRunners = new Map();
  }
  let slot = globalQueueState.__mktQueueRunners.get(tenantId);
  if (!slot) {
    slot = { running: false, timer: null };
    globalQueueState.__mktQueueRunners.set(tenantId, slot);
  }
  return slot;
}

const DB_LOCK_MS = 2 * 60 * 1000;

export async function sendMarketingRecipient(input: {
  tenantId: string;
  salonName: string;
  clientId: string;
  clientName: string;
  phone: string;
  body: string;
  allowMock: boolean;
  line?: WhatsAppLine;
}) {
  const line: WhatsAppLine = input.line === "marketing" ? "marketing" : "primary";
  const body = spin(renderMarketingBody(input.body, { nome: input.clientName, salao: input.salonName }));
  if (!body) return { error: "Mensagem vazia." };

  const conversation = await prisma.conversation.upsert({
    where: { tenantId_phone: { tenantId: input.tenantId, phone: input.phone } },
    update: { lastMessageAt: new Date(), clientId: input.clientId, whatsappLine: line },
    create: {
      tenantId: input.tenantId,
      phone: input.phone,
      clientId: input.clientId,
      lastMessageAt: new Date(),
      whatsappLine: line,
    },
  });

  const sent = await sendSalonWhatsApp({
    tenantId: input.tenantId,
    phone: input.phone,
    text: body,
    presence: true,
    line,
  });
  if (!sent.sent && !input.allowMock) {
    return { error: sent.error || "Conecte o WhatsApp em Configurações para disparar." };
  }

  await prisma.message.create({
    data: { conversationId: conversation.id, direction: "OUT", body },
  });

  return { ok: true as const, mocked: !sent.sent, conversationId: conversation.id, line };
}

export type MarketingQueueSnapshot = {
  config: MarketingWhatsAppConfig;
  health: MarketingQueueHealth;
  sentToday: number;
  queuedCount: number;
  dailyLimit: number;
  dailyRemaining: number;
  warmupDay: number;
  warmupStageLabel: string | null;
  nextAttemptAt: string | null;
  mktConnected: boolean;
  primaryConnected: boolean;
};

async function countSentToday(tenantId: string, now = new Date()): Promise<number> {
  const todayRange = rangeOfCalendarDate(calendarDate(now));
  const [listSends, autoSends] = await Promise.all([
    prisma.marketingRecipient.count({
      where: {
        tenantId,
        status: { in: ["SENT", "REPLIED", "RESOLVED"] },
        sentAt: { gte: todayRange.start, lt: todayRange.end },
      },
    }),
    prisma.campaignSend.count({
      where: {
        tenantId,
        trigger: { in: [...PROMOTIONAL_CAMPAIGN_TRIGGERS] },
        createdAt: { gte: todayRange.start, lt: todayRange.end },
      },
    }),
  ]);
  return listSends + autoSends;
}

export async function getMarketingQueueSnapshot(tenantId: string): Promise<MarketingQueueSnapshot> {
  const now = new Date();
  const [tenant, sentToday, queuedCount, nextQueued] = await Promise.all([
    prisma.tenant.findUnique({
      where: { id: tenantId },
      select: {
        plan: true,
        whatsappProvider: true,
        evolutionInstance: true,
        evolutionStatus: true,
        metaPhoneNumberId: true,
        metaAccessToken: true,
        metaStatus: true,
        mktEvolutionInstance: true,
        mktEvolutionStatus: true,
        marketingWhatsappJson: true,
        mktHealthJson: true,
      },
    }),
    countSentToday(tenantId, now),
    prisma.marketingRecipient.count({
      where: { tenantId, status: "QUEUED" },
    }),
    prisma.marketingRecipient.findFirst({
      where: { tenantId, status: "QUEUED" },
      orderBy: [{ nextAttemptAt: "asc" }, { id: "asc" }],
      select: { nextAttemptAt: true },
    }),
  ]);

  const config = parseMarketingWhatsAppConfig(tenant?.marketingWhatsappJson);
  const health = parseMarketingQueueHealth(tenant?.mktHealthJson, now);
  const { limit, warmupDay, warmupStageLabel } = computeEffectiveDailyLimit(config, health.warmupStartedAt, now);
  const mktLineAllowed = tenant ? (await checkPlatformModule("marketingWhatsappLine", tenant.plan)).ok : false;

  return {
    config,
    health,
    sentToday,
    queuedCount,
    dailyLimit: limit,
    dailyRemaining: Math.max(0, limit - sentToday),
    warmupDay,
    warmupStageLabel,
    nextAttemptAt: nextQueued?.nextAttemptAt?.toISOString() ?? null,
    mktConnected: mktLineAllowed && isMarketingWhatsAppConnected(tenant),
    primaryConnected: isSalonWhatsAppConnected(tenant),
  };
}

async function saveHealth(tenantId: string, health: MarketingQueueHealth, now = new Date()) {
  await prisma.tenant.update({
    where: { id: tenantId },
    data: { mktHealthJson: serializeMarketingQueueHealth(health, now) },
  });
}

export async function pauseMarketingQueue(tenantId: string, reason?: string) {
  const now = new Date();
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: { mktHealthJson: true },
  });
  if (!tenant) return { error: "Salão não encontrado." };
  const health = parseMarketingQueueHealth(tenant.mktHealthJson, now);
  health.paused = true;
  health.pausedAt = now.toISOString();
  health.pauseReason =
    (reason ?? "").trim() || "Fila pausada manualmente pelo salão. Retome quando estiver pronto.";
  health.lockedUntil = null;
  await saveHealth(tenantId, health, now);

  const slot = getRunnerSlot(tenantId);
  if (slot.timer) {
    clearTimeout(slot.timer);
    slot.timer = null;
  }
  return { ok: true as const, health };
}

export async function resumeMarketingQueue(tenantId: string, allowMock = false) {
  const now = new Date();
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: {
      plan: true,
      whatsappProvider: true,
      evolutionInstance: true,
      evolutionStatus: true,
      metaPhoneNumberId: true,
      metaAccessToken: true,
      metaStatus: true,
      mktEvolutionInstance: true,
      mktEvolutionStatus: true,
      marketingWhatsappJson: true,
      mktHealthJson: true,
    },
  });
  if (!tenant) return { error: "Salão não encontrado." };

  const config = parseMarketingWhatsAppConfig(tenant.marketingWhatsappJson);
  const mktLineAllowed = (await checkPlatformModule("marketingWhatsappLine", tenant.plan)).ok;
  const mktEnabled = mktLineAllowed && config.enabled;
  const mktConnected = mktLineAllowed && isMarketingWhatsAppConnected(tenant);
  const primaryConnected = isSalonWhatsAppConnected(tenant);
  if (mktEnabled && !mktConnected && !config.fallbackToPrimary && !allowMock) {
    return {
      error:
        "Conecte o WhatsApp de Marketing (Número B) em Configurações → WhatsApp antes de retomar a fila.",
    };
  }
  if (!mktConnected && !primaryConnected && !allowMock) {
    return { error: "Conecte o WhatsApp antes de retomar a fila." };
  }

  const health = parseMarketingQueueHealth(tenant.mktHealthJson, now);
  health.paused = false;
  health.pauseReason = null;
  health.pausedAt = null;
  health.consecutiveErrors = 0;
  health.lockedUntil = null;
  await saveHealth(tenantId, health, now);

  // Re-stagger any pending QUEUED items cleanly from now so they never burst simultaneously
  const queued = await prisma.marketingRecipient.findMany({
    where: { tenantId, status: "QUEUED" },
    orderBy: [{ nextAttemptAt: "asc" }, { id: "asc" }],
    select: { id: true },
  });
  let cursorMs = now.getTime();
  for (const [index, row] of queued.entries()) {
    if (index > 0) {
      cursorMs += randomHumanDelayMs(config.minDelaySec, config.maxDelaySec);
    }
    await prisma.marketingRecipient.update({
      where: { id: row.id },
      data: { nextAttemptAt: new Date(cursorMs) },
    });
  }

  if (queued.length > 0) {
    scheduleMarketingQueueTick(tenantId, allowMock, 150);
  }
  return { ok: true as const, queued: queued.length };
}

export async function cancelQueuedMarketingRecipients(tenantId: string, campaignId?: string) {
  const result = await prisma.marketingRecipient.updateMany({
    where: {
      tenantId,
      status: "QUEUED",
      ...(campaignId ? { campaignId } : {}),
    },
    data: {
      status: "PENDING",
      queuedAt: null,
      nextAttemptAt: null,
      dispatchLine: null,
      error: null,
    },
  });
  return { ok: true as const, cancelled: result.count };
}

/**
 * Called by Evolution `connection.update` webhook for `line === "marketing"`.
 * Monitors drops, auto-pauses queued campaigns if the chip disconnects, and keeps Official A untouched.
 */
export async function recordMarketingConnectionUpdate(tenantId: string, state: "open" | "connecting" | "close") {
  const now = new Date();
  const [tenant, queuedCount] = await Promise.all([
    prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { marketingWhatsappJson: true, mktHealthJson: true },
    }),
    prisma.marketingRecipient.count({
      where: { tenantId, status: "QUEUED" },
    }),
  ]);
  if (!tenant) return null;

  const config = parseMarketingWhatsAppConfig(tenant.marketingWhatsappJson);
  const health = parseMarketingQueueHealth(tenant.mktHealthJson, now);
  const prevState = health.lastState;
  health.lastState = state;

  if (state === "open") {
    if (!health.warmupStartedAt) {
      health.warmupStartedAt = now.toISOString();
    }
    await saveHealth(tenantId, health, now);
    return health;
  }

  if (state === "close") {
    if (prevState !== "close") {
      health.disconnects24h = pruneDisconnects24h([...health.disconnects24h, now.toISOString()], now);
      health.lastDisconnectAt = now.toISOString();
    }
    if (health.disconnects24h.length >= config.maxDisconnects24h) {
      health.paused = true;
      health.pausedAt = now.toISOString();
      health.pauseReason = `Alerta: o WhatsApp de Marketing (Número B) desconectou ${health.disconnects24h.length} vezes nas últimas 24h. Fila pausada preventivamente para proteger o chip — o WhatsApp Oficial (A) segue operando normalmente.`;
    } else if (queuedCount > 0) {
      health.paused = true;
      health.pausedAt = now.toISOString();
      health.pauseReason =
        "WhatsApp de Marketing (Número B) desconectou durante o envio. A fila foi pausada automaticamente e o WhatsApp Oficial (A) continua operando normalmente.";
    }
    await saveHealth(tenantId, health, now);

    const slot = getRunnerSlot(tenantId);
    if (slot.timer) {
      clearTimeout(slot.timer);
      slot.timer = null;
    }
    return health;
  }

  await saveHealth(tenantId, health, now);
  return health;
}

/**
 * Global instant opt-out: sets `notifications = false` & `marketingOptOutAt = now`
 * across all matching clients in the tenant and cancels any PENDING/QUEUED marketing recipients.
 * Blocks future campaigns on BOTH Marketing B and Official A.
 */
export async function applyGlobalMarketingOptOut(tenantId: string, rawPhone: string) {
  const now = new Date();
  const keys = marketingPhoneKeys(rawPhone);
  const digits = rawPhone.replace(/\D/g, "");
  const candidateSet = new Set<string>(keys);
  if (digits) candidateSet.add(digits);
  const local = digits.startsWith("55") && digits.length >= 12 ? digits.slice(2) : digits;
  if (local.length === 11 && local[2] === "9") {
    const withoutNine = `${local.slice(0, 2)}${local.slice(3)}`;
    candidateSet.add(withoutNine);
    candidateSet.add(`55${withoutNine}`);
  } else if (local.length === 10) {
    const withNine = `${local.slice(0, 2)}9${local.slice(2)}`;
    candidateSet.add(withNine);
    candidateSet.add(`55${withNine}`);
  }
  const phoneCandidates = [...candidateSet].filter(Boolean);
  if (!phoneCandidates.length) return { clientsUpdated: 0, recipientsCancelled: 0 };

  const [clientsRes, recipientsRes] = await Promise.all([
    prisma.client.updateMany({
      where: { tenantId, phone: { in: phoneCandidates } },
      data: { notifications: false, marketingOptOutAt: now },
    }),
    prisma.marketingRecipient.updateMany({
      where: {
        tenantId,
        phone: { in: phoneCandidates },
        status: { in: ["PENDING", "QUEUED"] },
      },
      data: {
        status: "OPTED_OUT",
        queuedAt: null,
        nextAttemptAt: null,
        error: "Cliente solicitou não receber mais campanhas (opt-out global).",
      },
    }),
  ]);

  return {
    clientsUpdated: clientsRes.count,
    recipientsCancelled: recipientsRes.count,
  };
}

export type MarketingBatchResult =
  | {
      ok: true;
      queued: number;
      sent: number;
      failed: number;
      pending: number;
      mocked: number;
      optedOut: number;
      skippedByQuota: number;
      usedLine: WhatsAppLine;
      dailyUsed: number;
      dailyLimit: number;
      minDelaySec: number;
      maxDelaySec: number;
    }
  | { error: string };

/**
 * Enqueues selected recipients into the strict concurrency-1 DB queue with variable human delays,
 * daily conservative cap + warmup, global opt-out revalidation, and automatic Official A isolation.
 */
export async function sendMarketingRecipients(
  tenantId: string,
  campaignId: string,
  allowMock: boolean,
  recipientIds: string[],
): Promise<MarketingBatchResult> {
  const ids = [...new Set(recipientIds.filter(Boolean))].slice(0, MARKETING_SEND_MAX);
  if (!ids.length) return { error: "Selecione ao menos um cliente para enviar." };

  const now = new Date();
  const [tenant, campaign, sentToday, existingQueued] = await Promise.all([
    prisma.tenant.findUnique({
      where: { id: tenantId },
      select: {
        name: true,
        plan: true,
        whatsappProvider: true,
        evolutionInstance: true,
        evolutionStatus: true,
        metaPhoneNumberId: true,
        metaAccessToken: true,
        metaStatus: true,
        mktEvolutionInstance: true,
        mktEvolutionStatus: true,
        marketingWhatsappJson: true,
        mktHealthJson: true,
      },
    }),
    prisma.marketingCampaign.findFirst({
      where: { id: campaignId, tenantId },
      include: { recipients: { select: { status: true } } },
    }),
    countSentToday(tenantId, now),
    prisma.marketingRecipient.findMany({
      where: { tenantId, status: "QUEUED" },
      orderBy: [{ nextAttemptAt: "desc" }, { id: "desc" }],
      take: 1,
      select: { nextAttemptAt: true },
    }),
  ]);

  if (!tenant || !campaign) return { error: "Lista não encontrada." };

  const config = parseMarketingWhatsAppConfig(tenant.marketingWhatsappJson);
  const health = parseMarketingQueueHealth(tenant.mktHealthJson, now);
  if (health.paused) {
    return {
      error:
        health.pauseReason ||
        "A fila de campanhas está pausada. Verifique a conexão do Número B e clique em Retomar fila.",
    };
  }

  const mktLineAllowed = (await checkPlatformModule("marketingWhatsappLine", tenant.plan)).ok;
  const mktEnabled = mktLineAllowed && config.enabled;
  const mktConnected = mktLineAllowed && isMarketingWhatsAppConnected(tenant);
  const primaryConnected = isSalonWhatsAppConnected(tenant);

  let dispatchLine: WhatsAppLine = "primary";
  if (mktEnabled && mktConnected) {
    dispatchLine = "marketing";
  } else if (mktEnabled && !mktConnected && !config.fallbackToPrimary) {
    if (!allowMock) {
      return {
        error:
          "O WhatsApp de Marketing (Número B) está desconectado. Por segurança, o envio no Número Oficial (A) fica bloqueado para proteger seu chip principal. Reconecte o Número B em Configurações → WhatsApp.",
      };
    }
    dispatchLine = "marketing";
  } else if (!primaryConnected && !allowMock) {
    return { error: "Conecte o WhatsApp em Configurações para disparar a campanha." };
  }

  const totalQueuedNow = await prisma.marketingRecipient.count({
    where: { tenantId, status: "QUEUED" },
  });
  const { limit: dailyLimit, warmupStageLabel } = computeEffectiveDailyLimit(
    config,
    health.warmupStartedAt,
    now,
  );
  const dailyRemaining = Math.max(0, dailyLimit - sentToday - totalQueuedNow);
  if (dailyRemaining <= 0) {
    return {
      error: `Limite diário conservador atingido (${sentToday + totalQueuedNow}/${dailyLimit} hoje${warmupStageLabel ? ` · ${warmupStageLabel}` : ""}). Aguarde até amanhã ou ajuste em Configurações → WhatsApp.`,
    };
  }

  const candidates = await prisma.marketingRecipient.findMany({
    where: { campaignId, tenantId, id: { in: ids }, status: { in: ["PENDING", "FAILED"] } },
    include: {
      client: {
        select: { id: true, name: true, notifications: true, marketingOptOutAt: true },
      },
    },
    orderBy: { id: "asc" },
  });
  if (!candidates.length) {
    const summary = summarizeMarketing(campaign.recipients);
    const status = nextCampaignStatus(
      summary.pending + summary.queued,
      Boolean(campaign.sentAt) || summary.sent + summary.failed + summary.replied + summary.resolved > 0,
    );
    if (campaign.status !== status) {
      await prisma.marketingCampaign.update({ where: { id: campaignId }, data: { status } });
    }
    return { error: "Nenhum dos selecionados está pendente." };
  }

  const optedOutRows = candidates.filter(
    (row) => row.client.notifications === false || Boolean(row.client.marketingOptOutAt),
  );
  if (optedOutRows.length > 0) {
    await prisma.marketingRecipient.updateMany({
      where: { id: { in: optedOutRows.map((r) => r.id) } },
      data: {
        status: "OPTED_OUT",
        queuedAt: null,
        nextAttemptAt: null,
        error: "Cliente com opt-out global de campanhas.",
      },
    });
  }

  const eligible = candidates.filter(
    (row) => row.client.notifications !== false && !row.client.marketingOptOutAt,
  );
  if (!eligible.length) {
    return { error: "Todos os clientes selecionados solicitaram não receber campanhas (opt-out)." };
  }

  const toQueue = eligible.slice(0, dailyRemaining);
  const skippedByQuota = Math.max(0, eligible.length - toQueue.length);

  // Determine start time respecting both existing queue tail and lastSentAt spacing
  const tailMs = existingQueued[0]?.nextAttemptAt?.getTime() ?? 0;
  const lastSentMs = health.lastSentAt ? Date.parse(health.lastSentAt) : 0;
  const minGapFromLast =
    Number.isFinite(lastSentMs) && lastSentMs > 0
      ? lastSentMs + randomHumanDelayMs(config.minDelaySec, config.maxDelaySec)
      : 0;
  let cursorMs = Math.max(now.getTime(), tailMs, minGapFromLast);
  if (tailMs >= now.getTime()) {
    cursorMs += randomHumanDelayMs(config.minDelaySec, config.maxDelaySec);
  }

  for (const [index, row] of toQueue.entries()) {
    if (index > 0) {
      cursorMs += randomHumanDelayMs(config.minDelaySec, config.maxDelaySec);
    }
    await prisma.marketingRecipient.update({
      where: { id: row.id },
      data: {
        status: "QUEUED",
        queuedAt: now,
        nextAttemptAt: new Date(cursorMs),
        dispatchLine,
        error: null,
      },
    });
  }

  if (!health.warmupStartedAt && dispatchLine === "marketing") {
    health.warmupStartedAt = now.toISOString();
    await saveHealth(tenantId, health, now);
  }

  await prisma.marketingCampaign.update({
    where: { id: campaignId },
    data: { status: "SENDING" },
  });

  // Process first due item immediately (if ready) or arm the serial worker timer
  let sentNow = 0;
  let failedNow = 0;
  let mockedNow = 0;
  if (toQueue.length > 0 && cursorMs - (toQueue.length - 1) * config.minDelaySec * 1000 <= now.getTime() + 500) {
    const firstTick = await processNextMarketingQueueItem(tenantId, allowMock);
    if (firstTick.processed) {
      if (firstTick.outcome === "sent") sentNow = 1;
      if (firstTick.outcome === "failed") failedNow = 1;
      if (firstTick.mocked) mockedNow = 1;
    }
  } else {
    scheduleMarketingQueueTick(tenantId, allowMock, 200);
  }

  const remainingPending = await prisma.marketingRecipient.count({
    where: { campaignId, tenantId, status: { in: ["PENDING", "QUEUED"] } },
  });

  return {
    ok: true as const,
    queued: Math.max(0, toQueue.length - sentNow - failedNow),
    sent: sentNow,
    failed: failedNow,
    pending: remainingPending,
    mocked: mockedNow,
    optedOut: optedOutRows.length,
    skippedByQuota,
    usedLine: dispatchLine,
    dailyUsed: sentToday + totalQueuedNow + toQueue.length,
    dailyLimit,
    minDelaySec: config.minDelaySec,
    maxDelaySec: config.maxDelaySec,
  };
}

export type QueueTickResult = {
  processed: boolean;
  outcome?: "sent" | "failed" | "opted_out" | "paused" | "waiting" | "idle" | "busy";
  mocked?: boolean;
  nextAttemptAt?: string | null;
  pauseReason?: string | null;
};

export function scheduleMarketingQueueTick(tenantId: string, allowMock: boolean, delayMs: number) {
  const slot = getRunnerSlot(tenantId);
  if (slot.timer) {
    clearTimeout(slot.timer);
    slot.timer = null;
  }
  const boundedDelay = Math.min(Math.max(100, delayMs), 60_000);
  slot.timer = setTimeout(() => {
    slot.timer = null;
    void processNextMarketingQueueItem(tenantId, allowMock).catch((err) => {
      console.error("[marketing-queue] tick failed:", err);
    });
  }, boundedDelay);
  if (typeof slot.timer.unref === "function") {
    slot.timer.unref();
  }
}

/**
 * Processes STRICTLY ONE due queued message for `tenantId` (concurrency = 1).
 * Automatically enforces daily caps, global opt-out, connection check, circuit breaker,
 * and reschedules the next queued item with variable human delay.
 */
export async function processNextMarketingQueueItem(
  tenantId: string,
  allowMock: boolean,
): Promise<QueueTickResult> {
  const slot = getRunnerSlot(tenantId);
  if (slot.running) {
    return { processed: false, outcome: "busy" };
  }
  slot.running = true;

  try {
    const now = new Date();
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: {
        name: true,
        plan: true,
        whatsappProvider: true,
        evolutionInstance: true,
        evolutionStatus: true,
        metaPhoneNumberId: true,
        metaAccessToken: true,
        metaStatus: true,
        mktEvolutionInstance: true,
        mktEvolutionStatus: true,
        marketingWhatsappJson: true,
        mktHealthJson: true,
      },
    });
    if (!tenant) return { processed: false, outcome: "idle" };

    const config = parseMarketingWhatsAppConfig(tenant.marketingWhatsappJson);
    const health = parseMarketingQueueHealth(tenant.mktHealthJson, now);
    if (health.paused) {
      return { processed: false, outcome: "paused", pauseReason: health.pauseReason };
    }

    // DB-level concurrency-1 lease check
    const lockUntilMs = health.lockedUntil ? Date.parse(health.lockedUntil) : 0;
    if (Number.isFinite(lockUntilMs) && lockUntilMs > now.getTime()) {
      return { processed: false, outcome: "busy" };
    }

    const nextItem = await prisma.marketingRecipient.findFirst({
      where: { tenantId, status: "QUEUED" },
      orderBy: [{ nextAttemptAt: "asc" }, { id: "asc" }],
      include: {
        campaign: { select: { id: true, body: true, sentAt: true } },
        client: { select: { id: true, name: true, notifications: true, marketingOptOutAt: true } },
      },
    });
    if (!nextItem) {
      return { processed: false, outcome: "idle" };
    }

    const dueMs = nextItem.nextAttemptAt?.getTime() ?? 0;
    if (dueMs > now.getTime()) {
      scheduleMarketingQueueTick(tenantId, allowMock, dueMs - now.getTime());
      return {
        processed: false,
        outcome: "waiting",
        nextAttemptAt: nextItem.nextAttemptAt?.toISOString() ?? null,
      };
    }

    // Acquire DB lease
    health.lockedUntil = new Date(now.getTime() + DB_LOCK_MS).toISOString();
    await saveHealth(tenantId, health, now);

    // Re-check daily quota right before sending
    const sentToday = await countSentToday(tenantId, now);
    const { limit: dailyLimit } = computeEffectiveDailyLimit(config, health.warmupStartedAt, now);
    if (sentToday >= dailyLimit) {
      health.paused = true;
      health.pausedAt = now.toISOString();
      health.pauseReason = `Limite diário conservador (${sentToday}/${dailyLimit}) atingido. A fila foi pausada automaticamente para proteger o chip.`;
      health.lockedUntil = null;
      await saveHealth(tenantId, health, now);
      return { processed: false, outcome: "paused", pauseReason: health.pauseReason };
    }

    // Re-check global opt-out right before sending
    if (nextItem.client.notifications === false || Boolean(nextItem.client.marketingOptOutAt)) {
      await prisma.marketingRecipient.update({
        where: { id: nextItem.id },
        data: {
          status: "OPTED_OUT",
          queuedAt: null,
          nextAttemptAt: null,
          error: "Cliente solicitou opt-out antes do disparo.",
        },
      });
      health.lockedUntil = null;
      await saveHealth(tenantId, health, now);
      await refreshCampaignStatus(tenantId, nextItem.campaignId, nextItem.campaign.sentAt);
      scheduleMarketingQueueTick(tenantId, allowMock, 300);
      return { processed: true, outcome: "opted_out" };
    }

    const dispatchLine: WhatsAppLine = nextItem.dispatchLine === "marketing" ? "marketing" : "primary";
    if (dispatchLine === "marketing") {
      const mktMod = await checkPlatformModule("marketingWhatsappLine", tenant.plan);
      if (!mktMod.ok) {
        health.paused = true;
        health.pausedAt = now.toISOString();
        health.pauseReason = mktMod.error;
        health.lockedUntil = null;
        await saveHealth(tenantId, health, now);
        return { processed: false, outcome: "paused", pauseReason: health.pauseReason };
      }
    }
    const lineConnected =
      dispatchLine === "marketing"
        ? isMarketingWhatsAppConnected(tenant)
        : isSalonWhatsAppConnected(tenant);

    if (!lineConnected && !allowMock) {
      health.paused = true;
      health.pausedAt = now.toISOString();
      health.pauseReason =
        dispatchLine === "marketing"
          ? "WhatsApp de Marketing (Número B) desconectou. A fila foi pausada automaticamente sem afetar o Número Oficial (A)."
          : "WhatsApp desconectado. A fila foi pausada automaticamente.";
      health.lockedUntil = null;
      await saveHealth(tenantId, health, now);
      return { processed: false, outcome: "paused", pauseReason: health.pauseReason };
    }

    const result = await sendMarketingRecipient({
      tenantId,
      salonName: tenant.name,
      clientId: nextItem.clientId,
      clientName: nextItem.client.name,
      phone: nextItem.phone,
      body: nextItem.campaign.body,
      allowMock,
      line: dispatchLine,
    });

    const finishedAt = new Date();
    if ("error" in result) {
      const errMsg = result.error || "Erro ao enviar mensagem.";
      await prisma.marketingRecipient.update({
        where: { id: nextItem.id },
        data: {
          status: "FAILED",
          error: errMsg,
          sentAt: finishedAt,
          nextAttemptAt: null,
        },
      });
      health.consecutiveErrors += 1;
      health.lastErrorAt = finishedAt.toISOString();
      health.lastErrorMessage = errMsg;
      health.lockedUntil = null;

      if (health.consecutiveErrors >= config.maxConsecutiveErrors) {
        health.paused = true;
        health.pausedAt = finishedAt.toISOString();
        health.pauseReason = `Fila pausada automaticamente após ${health.consecutiveErrors} falhas seguidas (${errMsg}). Verifique o chip antes de retomar.`;
        await saveHealth(tenantId, health, finishedAt);
        await refreshCampaignStatus(tenantId, nextItem.campaignId, nextItem.campaign.sentAt);
        return { processed: true, outcome: "failed", pauseReason: health.pauseReason };
      }

      await saveHealth(tenantId, health, finishedAt);
      await refreshCampaignStatus(tenantId, nextItem.campaignId, nextItem.campaign.sentAt);
      const nextDelayMs = await scheduleNextAfterSend(tenantId, config, finishedAt, allowMock);
      return {
        processed: true,
        outcome: "failed",
        nextAttemptAt: nextDelayMs ? new Date(finishedAt.getTime() + nextDelayMs).toISOString() : null,
      };
    }

    await prisma.marketingRecipient.update({
      where: { id: nextItem.id },
      data: {
        status: "SENT",
        error: null,
        sentAt: finishedAt,
        nextAttemptAt: null,
        conversationId: result.conversationId,
      },
    });
    health.consecutiveErrors = 0;
    health.lastSentAt = finishedAt.toISOString();
    if (!health.warmupStartedAt && dispatchLine === "marketing") {
      health.warmupStartedAt = finishedAt.toISOString();
    }
    health.lockedUntil = null;
    await saveHealth(tenantId, health, finishedAt);
    await refreshCampaignStatus(tenantId, nextItem.campaignId, nextItem.campaign.sentAt ?? finishedAt);

    const nextDelayMs = await scheduleNextAfterSend(tenantId, config, finishedAt, allowMock);
    return {
      processed: true,
      outcome: "sent",
      mocked: result.mocked,
      nextAttemptAt: nextDelayMs ? new Date(finishedAt.getTime() + nextDelayMs).toISOString() : null,
    };
  } finally {
    slot.running = false;
  }
}

async function scheduleNextAfterSend(
  tenantId: string,
  config: MarketingWhatsAppConfig,
  now: Date,
  allowMock: boolean,
): Promise<number | null> {
  const following = await prisma.marketingRecipient.findFirst({
    where: { tenantId, status: "QUEUED" },
    orderBy: [{ nextAttemptAt: "asc" }, { id: "asc" }],
    select: { id: true, nextAttemptAt: true },
  });
  if (!following) return null;

  const humanDelayMs = randomHumanDelayMs(config.minDelaySec, config.maxDelaySec);
  const earliestMs = now.getTime() + humanDelayMs;
  const existingMs = following.nextAttemptAt?.getTime() ?? 0;
  const targetMs = Math.max(earliestMs, existingMs);
  if (targetMs !== existingMs) {
    await prisma.marketingRecipient.update({
      where: { id: following.id },
      data: { nextAttemptAt: new Date(targetMs) },
    });
  }
  const waitMs = Math.max(1000, targetMs - now.getTime());
  scheduleMarketingQueueTick(tenantId, allowMock, waitMs);
  return waitMs;
}

async function refreshCampaignStatus(tenantId: string, campaignId: string, currentSentAt: Date | null) {
  const remaining = await prisma.marketingRecipient.count({
    where: { campaignId, tenantId, status: { in: ["PENDING", "QUEUED"] } },
  });
  await prisma.marketingCampaign.update({
    where: { id: campaignId },
    data: {
      status: nextCampaignStatus(remaining, true),
      sentAt: currentSentAt ?? new Date(),
    },
  });
}
