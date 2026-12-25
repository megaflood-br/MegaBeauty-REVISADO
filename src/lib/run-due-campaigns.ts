import { prisma } from "@/lib/db";
import { calendarDate, shiftCalendarDate, zonedDateTime } from "@/lib/dates";
import { bookingLink } from "@/lib/whatsapp-campaigns";
import { resolvePlatformIntegrations } from "@/lib/integrations";
import { appointmentCampaignVars, dispatchCampaign, moneyVar } from "@/lib/dispatch-whatsapp-campaign";
import {
  parseMarketingQueueHealth,
  parseMarketingWhatsAppConfig,
  randomHumanDelayMs,
} from "@/lib/whatsapp-marketing-line";
import { isMarketingWhatsAppConnected } from "@/lib/whatsapp-send";
import { checkPlatformModule } from "@/lib/platform-modules-server";

const TRANSACTIONAL_LIMIT = 25;
const PROMOTIONAL_PASS_LIMIT = 5;

const globalDueRuns = globalThis as unknown as {
  __dueCampaignLocks?: Set<string>;
};

function getDueLocks() {
  if (!globalDueRuns.__dueCampaignLocks) {
    globalDueRuns.__dueCampaignLocks = new Set();
  }
  return globalDueRuns.__dueCampaignLocks;
}

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function runDueCampaigns(tenantId: string) {
  const locks = getDueLocks();
  if (locks.has(tenantId)) {
    return { sent: 0, transactionalSent: 0, promotionalSent: 0, skippedBusy: true as const };
  }
  locks.add(tenantId);

  try {
    const today = calendarDate();
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: {
        slug: true,
        plan: true,
        reminderHours: true,
        mktEvolutionInstance: true,
        mktEvolutionStatus: true,
        marketingWhatsappJson: true,
        mktHealthJson: true,
      },
    });
    if (!tenant) return { sent: 0, transactionalSent: 0, promotionalSent: 0 };

    const server = await resolvePlatformIntegrations();
    const link = bookingLink(server.publicAppUrl, tenant.slug);
    let transactionalSent = 0;
    let promotionalSent = 0;

    // 1. TRANSAÇÕES (SEMPRE NO WHATSAPP OFICIAL — NÚMERO A)
    // Nunca são bloqueadas por pausa/queda/cota do Número B nem por opt-out promocional.
    const tomorrow = shiftCalendarDate(today, 1);
    const start = zonedDateTime(tomorrow, "00:00");
    const end = zonedDateTime(shiftCalendarDate(tomorrow, 1), "00:00");
    const upcomingAppointments = await prisma.appointment.findMany({
      where: { tenantId, startAt: { gte: start, lt: end }, status: { notIn: ["CANCELLED", "NO_SHOW"] } },
      include: {
        client: { select: { id: true, name: true, phone: true } },
        professional: { select: { name: true } },
        items: { include: { service: { select: { name: true } } } },
      },
      take: TRANSACTIONAL_LIMIT,
    });
    for (const appointment of upcomingAppointments) {
      if (!appointment.client) continue;
      const result = await dispatchCampaign({
        tenantId,
        trigger: "REMINDER",
        client: appointment.client,
        sentOn: appointment.id,
        vars: appointmentCampaignVars(appointment),
      }).catch(() => null);
      if (result && "ok" in result) transactionalSent += 1;
    }

    const open = await prisma.comanda.findMany({
      where: { tenantId, status: "OPEN", createdAt: { lte: zonedDateTime(shiftCalendarDate(today, -2), "00:00") } },
      include: { client: { select: { id: true, name: true, phone: true } }, items: true },
      take: TRANSACTIONAL_LIMIT,
    });
    for (const comanda of open) {
      if (!comanda.client) continue;
      const total = comanda.items.reduce(
        (sum, item) => sum + Math.round(item.quantity * item.priceCents) - item.discountCents,
        0,
      );
      const result = await dispatchCampaign({
        tenantId,
        trigger: "CHARGE",
        client: comanda.client,
        sentOn: comanda.id,
        vars: { valor: moneyVar(Math.max(0, total - comanda.discountCents)) },
      }).catch(() => null);
      if (result && "ok" in result) transactionalSent += 1;
    }

    // 2. PROMOCIONAIS E REATIVAÇÃO (WHATSAPP MARKETING — NÚMERO B COM TRAVAS ANTI-BAN)
    // Respeita opt-out global, pausa automática, isolamento do Oficial A, limite diário e delay humano.
    const mktConfig = parseMarketingWhatsAppConfig(tenant.marketingWhatsappJson);
    const mktHealth = parseMarketingQueueHealth(tenant.mktHealthJson);
    const mktLineAllowed = (await checkPlatformModule("marketingWhatsappLine", tenant.plan)).ok;
    const mktEnabled = mktLineAllowed && mktConfig.enabled;
    const mktConnected = mktLineAllowed && isMarketingWhatsAppConnected(tenant);
    const canRunPromotional =
      !mktHealth.paused &&
      ((mktEnabled && mktConnected) || !mktEnabled || mktConfig.fallbackToPrimary);

    if (!canRunPromotional) {
      return { sent: transactionalSent, transactionalSent, promotionalSent: 0 };
    }

    let stopPromotional = false;
    async function sendPromotionalWithPacing(input: Parameters<typeof dispatchCampaign>[0]) {
      if (stopPromotional || promotionalSent >= PROMOTIONAL_PASS_LIMIT) return;
      if (promotionalSent > 0) {
        const delayMs = randomHumanDelayMs(mktConfig.minDelaySec, mktConfig.maxDelaySec);
        await wait(delayMs);
      }
      const result = await dispatchCampaign(input).catch(() => null);
      if (result && "ok" in result) {
        promotionalSent += 1;
        return;
      }
      if (
        result &&
        "skipped" in result &&
        /Limite diário|pausada|desconectado/i.test(result.reason ?? "")
      ) {
        stopPromotional = true;
      }
    }

    const birthClients = await prisma.client.findMany({
      where: {
        tenantId,
        active: true,
        notifications: true,
        marketingOptOutAt: null,
        birthDate: { not: null },
        phone: { not: "" },
      },
      select: { id: true, name: true, phone: true, birthDate: true },
    });
    for (const client of birthClients) {
      if (stopPromotional || promotionalSent >= PROMOTIONAL_PASS_LIMIT) break;
      if (!client.birthDate) continue;
      const stamp = calendarDate(client.birthDate);
      if (stamp.slice(5) !== today.slice(5)) continue;
      await sendPromotionalWithPacing({
        tenantId,
        trigger: "BIRTHDAY",
        client,
        sentOn: today,
      });
    }

    const yesterday = shiftCalendarDate(today, -1);
    const yStart = zonedDateTime(yesterday, "00:00");
    const yEnd = zonedDateTime(today, "00:00");
    if (!stopPromotional && promotionalSent < PROMOTIONAL_PASS_LIMIT) {
      const done = await prisma.appointment.findMany({
        where: {
          tenantId,
          startAt: { gte: yStart, lt: yEnd },
          status: { in: ["CONFIRMED", "COMPLETED"] },
          client: { active: true, notifications: true, marketingOptOutAt: null },
        },
        include: {
          client: { select: { id: true, name: true, phone: true } },
          professional: { select: { name: true } },
          items: { include: { service: { select: { name: true } } } },
        },
        take: PROMOTIONAL_PASS_LIMIT,
      });
      for (const appointment of done) {
        if (stopPromotional || promotionalSent >= PROMOTIONAL_PASS_LIMIT) break;
        if (!appointment.client) continue;
        await sendPromotionalWithPacing({
          tenantId,
          trigger: "NURTURE",
          client: appointment.client,
          sentOn: appointment.id,
          vars: appointmentCampaignVars(appointment),
        });
      }
    }

    const cutoff30 = zonedDateTime(shiftCalendarDate(today, -30), "00:00");
    const cutoff21 = zonedDateTime(shiftCalendarDate(today, -21), "00:00");
    if (!stopPromotional && promotionalSent < PROMOTIONAL_PASS_LIMIT) {
      const inactive = await prisma.client.findMany({
        where: {
          tenantId,
          active: true,
          notifications: true,
          marketingOptOutAt: null,
          phone: { not: "" },
          appointments: { none: { startAt: { gte: cutoff30 }, status: { notIn: ["CANCELLED", "NO_SHOW"] } } },
        },
        select: { id: true, name: true, phone: true },
        take: PROMOTIONAL_PASS_LIMIT,
      });
      for (const client of inactive) {
        if (stopPromotional || promotionalSent >= PROMOTIONAL_PASS_LIMIT) break;
        await sendPromotionalWithPacing({
          tenantId,
          trigger: "WINBACK",
          client,
          sentOn: today,
          vars: { link },
        });
      }
    }

    if (!stopPromotional && promotionalSent < PROMOTIONAL_PASS_LIMIT) {
      const returners = await prisma.client.findMany({
        where: {
          tenantId,
          active: true,
          notifications: true,
          marketingOptOutAt: null,
          phone: { not: "" },
          appointments: {
            some: { startAt: { gte: cutoff30, lt: cutoff21 }, status: { notIn: ["CANCELLED", "NO_SHOW"] } },
            none: { startAt: { gte: cutoff21 }, status: { notIn: ["CANCELLED", "NO_SHOW"] } },
          },
        },
        select: { id: true, name: true, phone: true },
        take: PROMOTIONAL_PASS_LIMIT,
      });
      for (const client of returners) {
        if (stopPromotional || promotionalSent >= PROMOTIONAL_PASS_LIMIT) break;
        await sendPromotionalWithPacing({
          tenantId,
          trigger: "RETURN",
          client,
          sentOn: today,
        });
      }
    }

    if (!stopPromotional && promotionalSent < PROMOTIONAL_PASS_LIMIT) {
      const packs = await prisma.clientPackage.findMany({
        where: {
          tenantId,
          status: "ACTIVE",
          remaining: { gt: 0, lte: 1 },
          client: { active: true, notifications: true, marketingOptOutAt: null },
        },
        include: {
          client: { select: { id: true, name: true, phone: true } },
          package: { select: { name: true } },
        },
        take: PROMOTIONAL_PASS_LIMIT,
      });
      for (const row of packs) {
        if (stopPromotional || promotionalSent >= PROMOTIONAL_PASS_LIMIT) break;
        await sendPromotionalWithPacing({
          tenantId,
          trigger: "PACKAGE_EXPIRING",
          client: row.client,
          sentOn: today,
          vars: { servico: row.name || row.package?.name || "Pacote" },
        });
      }
    }

    return {
      sent: transactionalSent + promotionalSent,
      transactionalSent,
      promotionalSent,
    };
  } finally {
    locks.delete(tenantId);
  }
}
