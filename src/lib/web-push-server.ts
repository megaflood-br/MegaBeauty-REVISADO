import crypto from "node:crypto";
import * as webpush from "web-push";
import { ensurePushNotificationTables, unscopedPrisma } from "@/lib/db";
import { sanitizePushTargetUrl, type PushTargetType } from "@/lib/push-notifications";

export type VapidConfig = {
  publicKey: string;
  privateKey: string;
  subject: string;
};

export type StoredPushSubscription = {
  id: string;
  tenantId: string;
  userId: string;
  professionalId: string | null;
  endpoint: string;
  p256dh: string;
  auth: string;
  deviceLabel: string;
  updatedAt: string;
};

export type PushNotificationLogRow = {
  id: string;
  senderName: string;
  title: string;
  body: string;
  url: string;
  targetType: string;
  targetLabel: string;
  kind: string;
  sentCount: number;
  failedCount: number;
  createdAt: string;
};

const DEFAULT_VAPID_SUBJECT = "mailto:suporte@floody.com.br";

function normalizeVapidSubject(raw: string | undefined): string {
  const value = (raw ?? "").trim();
  if (value.startsWith("mailto:") || value.startsWith("https://")) return value;
  return DEFAULT_VAPID_SUBJECT;
}

export async function getOrCreateVapidConfig(): Promise<VapidConfig> {
  const envPublic = process.env.VAPID_PUBLIC_KEY?.trim();
  const envPrivate = process.env.VAPID_PRIVATE_KEY?.trim();
  const envSubject = normalizeVapidSubject(process.env.VAPID_SUBJECT);

  if (envPublic && envPrivate) {
    return { publicKey: envPublic, privateKey: envPrivate, subject: envSubject };
  }

  await ensurePushNotificationTables();

  const rows = await unscopedPrisma.$queryRaw<
    { publicKey: string; privateKey: string; subject: string }[]
  >`SELECT "publicKey", "privateKey", "subject" FROM "PushVapidConfig" WHERE "id" = 'default' LIMIT 1`;

  if (rows[0]?.publicKey && rows[0]?.privateKey) {
    return {
      publicKey: rows[0].publicKey,
      privateKey: rows[0].privateKey,
      subject: normalizeVapidSubject(rows[0].subject),
    };
  }

  const generated = webpush.generateVAPIDKeys();
  await unscopedPrisma.$executeRaw`
    INSERT OR IGNORE INTO "PushVapidConfig" ("id", "publicKey", "privateKey", "subject", "createdAt")
    VALUES ('default', ${generated.publicKey}, ${generated.privateKey}, ${envSubject}, CURRENT_TIMESTAMP)
  `;

  const stored = await unscopedPrisma.$queryRaw<
    { publicKey: string; privateKey: string; subject: string }[]
  >`SELECT "publicKey", "privateKey", "subject" FROM "PushVapidConfig" WHERE "id" = 'default' LIMIT 1`;

  return {
    publicKey: stored[0]?.publicKey ?? generated.publicKey,
    privateKey: stored[0]?.privateKey ?? generated.privateKey,
    subject: normalizeVapidSubject(stored[0]?.subject ?? envSubject),
  };
}

export async function upsertPushSubscription(input: {
  tenantId: string;
  userId: string;
  professionalId: string | null;
  endpoint: string;
  p256dh: string;
  auth: string;
  deviceLabel: string;
  userAgent: string | null;
}): Promise<void> {
  await ensurePushNotificationTables();
  const id = crypto.randomUUID();
  const ua = input.userAgent ? input.userAgent.slice(0, 300) : null;

  await unscopedPrisma.$executeRaw`
    INSERT INTO "PushSubscription" (
      "id", "tenantId", "userId", "professionalId",
      "endpoint", "p256dh", "auth", "deviceLabel", "userAgent",
      "lastError", "createdAt", "updatedAt"
    )
    VALUES (
      ${id}, ${input.tenantId}, ${input.userId}, ${input.professionalId},
      ${input.endpoint}, ${input.p256dh}, ${input.auth}, ${input.deviceLabel}, ${ua},
      NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
    )
    ON CONFLICT("endpoint") DO UPDATE SET
      "tenantId" = excluded."tenantId",
      "userId" = excluded."userId",
      "professionalId" = excluded."professionalId",
      "p256dh" = excluded."p256dh",
      "auth" = excluded."auth",
      "deviceLabel" = excluded."deviceLabel",
      "userAgent" = excluded."userAgent",
      "lastError" = NULL,
      "updatedAt" = CURRENT_TIMESTAMP
  `;
}

export async function removePushSubscription(input: {
  tenantId: string;
  userId: string;
  endpoint?: string | null;
}): Promise<void> {
  await ensurePushNotificationTables();
  const endpoint = (input.endpoint ?? "").trim();
  if (endpoint) {
    await unscopedPrisma.$executeRaw`
      DELETE FROM "PushSubscription"
      WHERE "tenantId" = ${input.tenantId}
        AND "userId" = ${input.userId}
        AND "endpoint" = ${endpoint}
    `;
    return;
  }
  await unscopedPrisma.$executeRaw`
    DELETE FROM "PushSubscription"
    WHERE "tenantId" = ${input.tenantId}
      AND "userId" = ${input.userId}
  `;
}

export async function countUserPushDevices(tenantId: string, userId: string): Promise<number> {
  await ensurePushNotificationTables();
  const rows = await unscopedPrisma.$queryRaw<{ count: number | bigint }[]>`
    SELECT COUNT(*) AS "count"
    FROM "PushSubscription"
    WHERE "tenantId" = ${tenantId} AND "userId" = ${userId}
  `;
  return Number(rows[0]?.count ?? 0);
}

export async function loadSubscriptionsForTarget(input: {
  tenantId: string;
  targetType: PushTargetType;
  targetUserId?: string | null;
  currentUserId?: string | null;
  professionalIds?: string[];
}): Promise<StoredPushSubscription[]> {
  await ensurePushNotificationTables();

  if (input.professionalIds && input.professionalIds.length > 0) {
    const allTenantSubs = await unscopedPrisma.$queryRaw<StoredPushSubscription[]>`
      SELECT "id", "tenantId", "userId", "professionalId", "endpoint", "p256dh", "auth", "deviceLabel", "updatedAt"
      FROM "PushSubscription"
      WHERE "tenantId" = ${input.tenantId}
    `;
    const profSet = new Set(input.professionalIds);
    return allTenantSubs.filter((sub) => sub.professionalId && profSet.has(sub.professionalId));
  }

  if (input.targetType === "SELF" && input.currentUserId) {
    return unscopedPrisma.$queryRaw<StoredPushSubscription[]>`
      SELECT "id", "tenantId", "userId", "professionalId", "endpoint", "p256dh", "auth", "deviceLabel", "updatedAt"
      FROM "PushSubscription"
      WHERE "tenantId" = ${input.tenantId} AND "userId" = ${input.currentUserId}
    `;
  }

  if (input.targetType === "USER" && input.targetUserId) {
    return unscopedPrisma.$queryRaw<StoredPushSubscription[]>`
      SELECT "id", "tenantId", "userId", "professionalId", "endpoint", "p256dh", "auth", "deviceLabel", "updatedAt"
      FROM "PushSubscription"
      WHERE "tenantId" = ${input.tenantId} AND "userId" = ${input.targetUserId}
    `;
  }

  return unscopedPrisma.$queryRaw<StoredPushSubscription[]>`
    SELECT "id", "tenantId", "userId", "professionalId", "endpoint", "p256dh", "auth", "deviceLabel", "updatedAt"
    FROM "PushSubscription"
    WHERE "tenantId" = ${input.tenantId}
  `;
}

export async function listTenantPushOverview(tenantId: string, currentUserId: string) {
  await ensurePushNotificationTables();

  const [subs, logs] = await Promise.all([
    unscopedPrisma.$queryRaw<{ userId: string; deviceLabel: string }[]>`
      SELECT "userId", "deviceLabel"
      FROM "PushSubscription"
      WHERE "tenantId" = ${tenantId}
    `,
    unscopedPrisma.$queryRaw<PushNotificationLogRow[]>`
      SELECT
        "id", "senderName", "title", "body", "url",
        "targetType", "targetLabel", "kind",
        "sentCount", "failedCount", "createdAt"
      FROM "PushNotificationLog"
      WHERE "tenantId" = ${tenantId}
      ORDER BY "createdAt" DESC
      LIMIT 20
    `,
  ]);

  const devicesByUserId: Record<string, number> = {};
  let myDeviceCount = 0;
  for (const row of subs) {
    devicesByUserId[row.userId] = (devicesByUserId[row.userId] ?? 0) + 1;
    if (row.userId === currentUserId) myDeviceCount += 1;
  }

  return {
    totalDevices: subs.length,
    myDeviceCount,
    devicesByUserId,
    recentLogs: logs.map((row) => {
      const rawCreated = row.createdAt as unknown;
      return {
        ...row,
        sentCount: Number(row.sentCount ?? 0),
        failedCount: Number(row.failedCount ?? 0),
        createdAt:
          rawCreated instanceof Date ? rawCreated.toISOString() : String(rawCreated ?? ""),
      };
    }),
  };
}

export async function dispatchPushNotifications(input: {
  tenantId: string;
  subscriptions: StoredPushSubscription[];
  title: string;
  body: string;
  url?: string;
  tag?: string;
  senderUserId?: string | null;
  senderName?: string;
  targetType: PushTargetType | "PROFESSIONAL";
  targetLabel: string;
  kind?: "MANUAL" | "AUTO" | "TEST";
  recordLog?: boolean;
}): Promise<{ sentCount: number; failedCount: number; totalDevices: number }> {
  await ensurePushNotificationTables();
  const safeUrl = sanitizePushTargetUrl(input.url, "/avisos");
  const totalDevices = input.subscriptions.length;

  let sentCount = 0;
  let failedCount = 0;

  if (totalDevices > 0) {
    const vapid = await getOrCreateVapidConfig();
    webpush.setVapidDetails(vapid.subject, vapid.publicKey, vapid.privateKey);

    const payload = JSON.stringify({
      title: input.title,
      body: input.body,
      url: safeUrl,
      tag: input.tag,
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
    });

    await Promise.allSettled(
      input.subscriptions.map(async (sub) => {
        try {
          await webpush.sendNotification(
            {
              endpoint: sub.endpoint,
              keys: { p256dh: sub.p256dh, auth: sub.auth },
            },
            payload,
            {
              TTL: 60 * 60 * 12,
              urgency: "high",
            },
          );
          sentCount += 1;
          await unscopedPrisma.$executeRaw`
            UPDATE "PushSubscription"
            SET "lastSuccessAt" = CURRENT_TIMESTAMP, "lastError" = NULL
            WHERE "id" = ${sub.id}
          `;
        } catch (err: unknown) {
          failedCount += 1;
          const statusCode =
            typeof err === "object" && err !== null && "statusCode" in err
              ? Number((err as { statusCode?: unknown }).statusCode)
              : 0;
          const message = err instanceof Error ? err.message.slice(0, 200) : "Falha no envio";
          if (statusCode === 404 || statusCode === 410) {
            await unscopedPrisma.$executeRaw`
              DELETE FROM "PushSubscription" WHERE "id" = ${sub.id}
            `;
          } else {
            await unscopedPrisma.$executeRaw`
              UPDATE "PushSubscription"
              SET "lastError" = ${message}
              WHERE "id" = ${sub.id}
            `;
          }
        }
      }),
    );
  }

  if (input.recordLog !== false) {
    const logId = crypto.randomUUID();
    await unscopedPrisma.$executeRaw`
      INSERT INTO "PushNotificationLog" (
        "id", "tenantId", "senderUserId", "senderName",
        "title", "body", "url", "targetType", "targetLabel", "kind",
        "sentCount", "failedCount", "createdAt"
      )
      VALUES (
        ${logId}, ${input.tenantId}, ${input.senderUserId ?? null}, ${input.senderName ?? "Sistema"},
        ${input.title}, ${input.body}, ${safeUrl}, ${input.targetType}, ${input.targetLabel},
        ${input.kind ?? "MANUAL"}, ${sentCount}, ${failedCount}, CURRENT_TIMESTAMP
      )
    `;
  }

  return { sentCount, failedCount, totalDevices };
}

/**
 * Fire-and-forget push alert to professionals (e.g. when a new appointment is scheduled).
 */
export function safeSendAppointmentPush(input: {
  tenantId: string;
  professionalIds: string[];
  title: string;
  body: string;
  url?: string;
  tag?: string;
}): void {
  void (async () => {
    try {
      const subs = await loadSubscriptionsForTarget({
        tenantId: input.tenantId,
        targetType: "ALL",
        professionalIds: input.professionalIds,
      });
      if (subs.length === 0) return;
      await dispatchPushNotifications({
        tenantId: input.tenantId,
        subscriptions: subs,
        title: input.title,
        body: input.body,
        url: input.url ?? "/agenda",
        tag: input.tag,
        senderName: "Agenda",
        targetType: "PROFESSIONAL",
        targetLabel: "Profissional agendada",
        kind: "AUTO",
        recordLog: true,
      });
    } catch (err) {
      console.warn("[push] Failed to send automatic appointment push:", err);
    }
  })();
}
