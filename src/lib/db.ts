import fs from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import { applyTenantIsolation, createTenantPrisma } from "@/lib/prisma-tenant";
import type { TenantScopeKind } from "@/lib/tenant-context";

const globalForPrisma = globalThis as unknown as {
  prismaBase?: PrismaClient;
  prisma?: ReturnType<typeof applyTenantIsolation>;
  commissionRuleTableReady?: Promise<void>;
  planModulesColumnReady?: Promise<void>;
  agendaColorsColumnsReady?: Promise<void>;
  appointmentComandaColumnReady?: Promise<void>;
  seoAndMktWhatsappColumnsReady?: Promise<void>;
  reviewsTablesReady?: Promise<void>;
  pushTablesReady?: Promise<void>;
  bookingCoverColumnReady?: Promise<void>;
};

function resolveDatabaseUrl() {
  const configured = process.env.DATABASE_URL?.trim();
  if (configured) {
    if (configured.startsWith("file:./") || configured.startsWith("file:../")) {
      return `file:${path.resolve(process.cwd(), "prisma", configured.slice("file:".length))}`;
    }
    return configured;
  }
  return `file:${path.resolve(process.cwd(), "prisma/dev.db")}`;
}

/**
 * Returns false only when using a local SQLite file that has not yet been
 * created/migrated (e.g. during the first few seconds of a cold dev boot).
 */
export function isLocalSqliteReady(): boolean {
  const url = resolveDatabaseUrl();
  if (!url.startsWith("file:")) return true;
  const filePath = url.slice("file:".length).split("?")[0];
  try {
    return fs.existsSync(filePath) && fs.statSync(filePath).size >= 4096;
  } catch {
    return false;
  }
}

function createBasePrisma() {
  return new PrismaClient({
    datasourceUrl: resolveDatabaseUrl(),
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });
}

function isCurrentClient(client: PrismaClient | undefined): client is PrismaClient {
  if (typeof client?.supplierProduct?.findMany !== "function") return false;
  if (typeof (client as { supplierPromotion?: { findMany?: unknown } }).supplierPromotion?.findMany !== "function") {
    return false;
  }
  if (typeof (client as { marketingCampaign?: { findMany?: unknown } }).marketingCampaign?.findMany !== "function") {
    return false;
  }
  if (typeof (client as { salonPop?: { findMany?: unknown } }).salonPop?.findMany !== "function") {
    return false;
  }
  if (typeof (client as { salonDocument?: { findMany?: unknown } }).salonDocument?.findMany !== "function") {
    return false;
  }
  if (typeof (client as { partner?: { findUnique?: unknown } }).partner?.findUnique !== "function") {
    return false;
  }
  if (typeof (client as { permissionProfile?: { findMany?: unknown } }).permissionProfile?.findMany !== "function") {
    return false;
  }
  if (typeof (client as { receptionist?: { findUnique?: unknown } }).receptionist?.findUnique !== "function") {
    return false;
  }
  if (typeof (client as { clientPackageItem?: { findMany?: unknown } }).clientPackageItem?.findMany !== "function") {
    return false;
  }
  if (typeof (client as { scheduleBlock?: { findMany?: unknown } }).scheduleBlock?.findMany !== "function") {
    return false;
  }
  if (
    typeof (client as { partnerMarketingAsset?: { findMany?: unknown } }).partnerMarketingAsset?.findMany !==
    "function"
  ) {
    return false;
  }
  if (
    typeof (client as { salonMarketingPost?: { findMany?: unknown } }).salonMarketingPost?.findMany !==
    "function"
  ) {
    return false;
  }
  if (
    typeof (client as { checklist?: { findMany?: unknown } }).checklist?.findMany !==
    "function"
  ) {
    return false;
  }
  if (
    typeof (client as { professionalCommissionRule?: { findMany?: unknown } }).professionalCommissionRule?.findMany !==
    "function"
  ) {
    return false;
  }
  if (
    typeof (client as { reviewInvite?: { findMany?: unknown } }).reviewInvite?.findMany !==
    "function"
  ) {
    return false;
  }
  if (
    typeof (client as { professionalReview?: { findMany?: unknown } }).professionalReview?.findMany !==
    "function"
  ) {
    return false;
  }
  const models = (
    client as unknown as {
      _runtimeDataModel?: { models?: Record<string, { fields?: { name?: string }[] }> };
    }
  )._runtimeDataModel?.models;
  const productFields = models?.SupplierProduct?.fields;
  const tenantFields = models?.Tenant?.fields;
  const campaignFields = models?.MarketingCampaign?.fields;
  const popFields = models?.SalonPop?.fields;
  const documentFields = models?.SalonDocument?.fields;
  const conversationFields = models?.Conversation?.fields;
  const messageFields = models?.Message?.fields;
  const comandaItemFields = models?.ComandaItem?.fields;
  const userFields = models?.User?.fields;
  const platformPlanFields = models?.PlatformPlan?.fields;
  const appointmentFields = models?.Appointment?.fields;
  const professionalFields = models?.Professional?.fields;
  const clientFields = models?.Client?.fields;
  const marketingRecipientFields = models?.MarketingRecipient?.fields;
  const serviceFields = models?.Service?.fields;
  return Boolean(
    productFields?.some((field) => field.name === "imageUrl") &&
      tenantFields?.some((field) => field.name === "servedCities") &&
      tenantFields?.some((field) => field.name === "logoUrl") &&
      tenantFields?.some((field) => field.name === "logoDarkUrl") &&
      tenantFields?.some((field) => field.name === "faviconUrl") &&
      tenantFields?.some((field) => field.name === "technicalResponsible") &&
      tenantFields?.some((field) => field.name === "partnerId") &&
      campaignFields?.some((field) => field.name === "serviceId") &&
      popFields?.some((field) => field.name === "registry") &&
      documentFields?.some((field) => field.name === "kind") &&
      conversationFields?.some((field) => field.name === "botPaused") &&
      conversationFields?.some((field) => field.name === "botPausedUntil") &&
      messageFields?.some((field) => field.name === "source") &&
      comandaItemFields?.some((field) => field.name === "clientPackageItemId") &&
      userFields?.some((field) => field.name === "onboardingTourStatus") &&
      platformPlanFields?.some((field) => field.name === "modulesJson") &&
      platformPlanFields?.some((field) => field.name === "maxProfessionals") &&
      platformPlanFields?.some((field) => field.name === "monthlyAiMessagesLimit") &&
      tenantFields?.some((field) => field.name === "whatsappProvider") &&
      tenantFields?.some((field) => field.name === "metaPhoneNumberId") &&
      tenantFields?.some((field) => field.name === "evolutionQr") &&
      tenantFields?.some((field) => field.name === "platformModulesJson") &&
      tenantFields?.some((field) => field.name === "agendaColorsJson") &&
      appointmentFields?.some((field) => field.name === "colorId") &&
      appointmentFields?.some((field) => field.name === "comandaId") &&
      professionalFields?.some((field) => field.name === "commissionSettingsJson") &&
      tenantFields?.some((field) => field.name === "metaAppId") &&
      tenantFields?.some((field) => field.name === "instagramUserId") &&
      tenantFields?.some((field) => field.name === "seoSettingsJson") &&
      tenantFields?.some((field) => field.name === "mktEvolutionInstance") &&
      tenantFields?.some((field) => field.name === "marketingWhatsappJson") &&
      tenantFields?.some((field) => field.name === "mktHealthJson") &&
      conversationFields?.some((field) => field.name === "whatsappLine") &&
      clientFields?.some((field) => field.name === "marketingOptOutAt") &&
      marketingRecipientFields?.some((field) => field.name === "nextAttemptAt") &&
      serviceFields?.some((field) => field.name === "aiKnowledgeJson") &&
      tenantFields?.some((field) => field.name === "workDays") &&
      tenantFields?.some((field) => field.name === "reviewSettingsJson"),
  );
}

const currentBase = isCurrentClient(globalForPrisma.prismaBase)
  ? globalForPrisma.prismaBase
  : createBasePrisma();

/**
 * Unscoped base PrismaClient for platform-wide operations or migrations.
 * Prefer `prisma` (automatically tenant-isolated) or `withoutTenantScope(...)`.
 */
export const unscopedPrisma = currentBase;

/**
 * Default Prisma client with automatic `tenantId` isolation across all
 * tenant-scoped models whenever an active request or AsyncLocalStorage
 * tenant context is present.
 */
export const prisma =
  globalForPrisma.prismaBase === currentBase && globalForPrisma.prisma
    ? globalForPrisma.prisma
    : applyTenantIsolation(currentBase);

/**
 * Returns a Prisma client permanently locked to a single `tenantId`.
 */
export function prismaForTenant(tenantId: string, kind: TenantScopeKind = "SALON") {
  return createTenantPrisma(unscopedPrisma, tenantId, kind);
}

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prismaBase = currentBase;
  globalForPrisma.prisma = prisma;
}

/**
 * Ensures the `ProfessionalCommissionRule` table (and `Professional.workDays`
 * column) exist on existing SQLite production databases even if the host boots
 * directly via `next start` without running `prisma db push`.
 */
export async function ensureProfessionalCommissionRuleTable(): Promise<void> {
  if (!resolveDatabaseUrl().startsWith("file:")) return;
  if (!globalForPrisma.commissionRuleTableReady) {
    globalForPrisma.commissionRuleTableReady = (async () => {
      try {
        const profCols = await unscopedPrisma.$queryRawUnsafe<{ name: string }[]>(
          `PRAGMA table_info("Professional")`,
        );
        if (profCols.length > 0 && !profCols.some((c) => c.name === "workDays")) {
          await unscopedPrisma.$executeRawUnsafe(
            `ALTER TABLE "Professional" ADD COLUMN "workDays" TEXT NOT NULL DEFAULT '1,2,3,4,5,6'`,
          );
        }
        if (profCols.length > 0 && !profCols.some((c) => c.name === "commissionSettingsJson")) {
          await unscopedPrisma.$executeRawUnsafe(
            `ALTER TABLE "Professional" ADD COLUMN "commissionSettingsJson" TEXT NOT NULL DEFAULT '{}'`,
          );
        }
      } catch (err) {
        console.warn("[db] Could not verify Professional columns:", err);
      }

      await unscopedPrisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS "ProfessionalCommissionRule" (
          "id" TEXT NOT NULL PRIMARY KEY,
          "tenantId" TEXT NOT NULL,
          "professionalId" TEXT NOT NULL,
          "itemType" TEXT NOT NULL DEFAULT 'SERVICE',
          "serviceId" TEXT,
          "productId" TEXT,
          "commissionType" TEXT NOT NULL DEFAULT 'PERCENT',
          "commissionValueCents" INTEGER NOT NULL DEFAULT 0,
          "assistantDiscountFrom" TEXT NOT NULL DEFAULT 'ESTABLISHMENT',
          "assistantValueType" TEXT NOT NULL DEFAULT 'PERCENT',
          "assistantValueCents" INTEGER NOT NULL DEFAULT 0,
          "assistantBasis" TEXT NOT NULL DEFAULT 'GROSS',
          "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" DATETIME NOT NULL,
          CONSTRAINT "ProfessionalCommissionRule_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
          CONSTRAINT "ProfessionalCommissionRule_professionalId_fkey" FOREIGN KEY ("professionalId") REFERENCES "Professional" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
          CONSTRAINT "ProfessionalCommissionRule_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "Service" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
          CONSTRAINT "ProfessionalCommissionRule_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product" ("id") ON DELETE CASCADE ON UPDATE CASCADE
        )
      `);
      await unscopedPrisma.$executeRawUnsafe(
        `CREATE INDEX IF NOT EXISTS "ProfessionalCommissionRule_tenantId_professionalId_idx" ON "ProfessionalCommissionRule"("tenantId", "professionalId")`,
      );
      await unscopedPrisma.$executeRawUnsafe(
        `CREATE INDEX IF NOT EXISTS "ProfessionalCommissionRule_professionalId_serviceId_idx" ON "ProfessionalCommissionRule"("professionalId", "serviceId")`,
      );
      await unscopedPrisma.$executeRawUnsafe(
        `CREATE INDEX IF NOT EXISTS "ProfessionalCommissionRule_professionalId_productId_idx" ON "ProfessionalCommissionRule"("professionalId", "productId")`,
      );
    })().catch((err) => {
      globalForPrisma.commissionRuleTableReady = undefined;
      console.error("[db] Failed to ensure ProfessionalCommissionRule table:", err);
    });
  }
  await globalForPrisma.commissionRuleTableReady;
}

/**
 * Ensures the `PlatformPlan.modulesJson` column exists on existing SQLite
 * production databases even if the host boots directly via `next start`.
 */
export async function ensurePlatformPlanModulesColumn(): Promise<void> {
  if (!resolveDatabaseUrl().startsWith("file:")) return;
  if (!globalForPrisma.planModulesColumnReady) {
    globalForPrisma.planModulesColumnReady = (async () => {
      const cols = await unscopedPrisma.$queryRawUnsafe<{ name: string }[]>(
        `PRAGMA table_info("PlatformPlan")`,
      );
      if (cols.length > 0) {
        if (!cols.some((c) => c.name === "modulesJson")) {
          await unscopedPrisma.$executeRawUnsafe(
            `ALTER TABLE "PlatformPlan" ADD COLUMN "modulesJson" TEXT NOT NULL DEFAULT '{}'`,
          );
        }
        if (!cols.some((c) => c.name === "maxProfessionals")) {
          await unscopedPrisma.$executeRawUnsafe(
            `ALTER TABLE "PlatformPlan" ADD COLUMN "maxProfessionals" INTEGER`,
          );
        }
        if (!cols.some((c) => c.name === "monthlyAiMessagesLimit")) {
          await unscopedPrisma.$executeRawUnsafe(
            `ALTER TABLE "PlatformPlan" ADD COLUMN "monthlyAiMessagesLimit" INTEGER`,
          );
        }
      }
    })().catch((err) => {
      globalForPrisma.planModulesColumnReady = undefined;
      console.error("[db] Failed to ensure PlatformPlan columns:", err);
    });
  }
  await globalForPrisma.planModulesColumnReady;
}

/**
 * Ensures `Tenant.agendaColorsJson` and `Appointment.colorId` columns exist
 * on existing SQLite production databases even if booted directly via `next start`.
 */
export async function ensureAgendaColorColumns(): Promise<void> {
  if (!resolveDatabaseUrl().startsWith("file:")) return;
  if (!globalForPrisma.agendaColorsColumnsReady) {
    globalForPrisma.agendaColorsColumnsReady = (async () => {
      const tenantCols = await unscopedPrisma.$queryRawUnsafe<{ name: string }[]>(
        `PRAGMA table_info("Tenant")`,
      );
      if (tenantCols.length > 0 && !tenantCols.some((c) => c.name === "agendaColorsJson")) {
        await unscopedPrisma.$executeRawUnsafe(
          `ALTER TABLE "Tenant" ADD COLUMN "agendaColorsJson" TEXT NOT NULL DEFAULT '{}'`,
        );
      }
      if (tenantCols.length > 0 && !tenantCols.some((c) => c.name === "workDays")) {
        await unscopedPrisma.$executeRawUnsafe(
          `ALTER TABLE "Tenant" ADD COLUMN "workDays" TEXT NOT NULL DEFAULT '0,1,2,3,4,5,6'`,
        );
      }

      const apptCols = await unscopedPrisma.$queryRawUnsafe<{ name: string }[]>(
        `PRAGMA table_info("Appointment")`,
      );
      if (apptCols.length > 0 && !apptCols.some((c) => c.name === "colorId")) {
        await unscopedPrisma.$executeRawUnsafe(
          `ALTER TABLE "Appointment" ADD COLUMN "colorId" TEXT`,
        );
      }
    })().catch((err) => {
      globalForPrisma.agendaColorsColumnsReady = undefined;
      console.error("[db] Failed to ensure agenda color columns:", err);
    });
  }
  await globalForPrisma.agendaColorsColumnsReady;
}

/**
 * Ensures `Appointment.comandaId` column and index exist on existing SQLite
 * production databases so multiple same-day appointments can share one comanda.
 */
export async function ensureAppointmentComandaColumn(): Promise<void> {
  if (!resolveDatabaseUrl().startsWith("file:")) return;
  if (!globalForPrisma.appointmentComandaColumnReady) {
    globalForPrisma.appointmentComandaColumnReady = (async () => {
      const apptCols = await unscopedPrisma.$queryRawUnsafe<{ name: string }[]>(
        `PRAGMA table_info("Appointment")`,
      );
      if (apptCols.length > 0 && !apptCols.some((c) => c.name === "comandaId")) {
        await unscopedPrisma.$executeRawUnsafe(
          `ALTER TABLE "Appointment" ADD COLUMN "comandaId" TEXT`,
        );
      }
      await unscopedPrisma.$executeRawUnsafe(
        `CREATE INDEX IF NOT EXISTS "Appointment_comandaId_idx" ON "Appointment"("comandaId")`,
      );
    })().catch((err) => {
      globalForPrisma.appointmentComandaColumnReady = undefined;
      console.error("[db] Failed to ensure Appointment.comandaId column:", err);
    });
  }
  await globalForPrisma.appointmentComandaColumnReady;
}

/**
 * Ensures SEO settings and Marketing WhatsApp line columns exist on existing
 * SQLite production databases even if booted directly via `next start`.
 */
export async function ensureSeoAndMarketingWhatsAppColumns(): Promise<void> {
  if (!resolveDatabaseUrl().startsWith("file:")) return;
  if (!globalForPrisma.seoAndMktWhatsappColumnsReady) {
    globalForPrisma.seoAndMktWhatsappColumnsReady = (async () => {
      const tenantCols = await unscopedPrisma.$queryRawUnsafe<{ name: string }[]>(
        `PRAGMA table_info("Tenant")`,
      );
      if (tenantCols.length > 0) {
        const missingTenantCols: { name: string; ddl: string }[] = [
          { name: "seoSettingsJson", ddl: `ALTER TABLE "Tenant" ADD COLUMN "seoSettingsJson" TEXT NOT NULL DEFAULT '{}'` },
          { name: "mktEvolutionInstance", ddl: `ALTER TABLE "Tenant" ADD COLUMN "mktEvolutionInstance" TEXT` },
          { name: "mktEvolutionStatus", ddl: `ALTER TABLE "Tenant" ADD COLUMN "mktEvolutionStatus" TEXT` },
          { name: "mktEvolutionNumber", ddl: `ALTER TABLE "Tenant" ADD COLUMN "mktEvolutionNumber" TEXT` },
          { name: "mktEvolutionQr", ddl: `ALTER TABLE "Tenant" ADD COLUMN "mktEvolutionQr" TEXT` },
          { name: "marketingWhatsappJson", ddl: `ALTER TABLE "Tenant" ADD COLUMN "marketingWhatsappJson" TEXT NOT NULL DEFAULT '{}'` },
          { name: "mktHealthJson", ddl: `ALTER TABLE "Tenant" ADD COLUMN "mktHealthJson" TEXT NOT NULL DEFAULT '{}'` },
        ];
        for (const col of missingTenantCols) {
          if (!tenantCols.some((c) => c.name === col.name)) {
            await unscopedPrisma.$executeRawUnsafe(col.ddl);
          }
        }
      }

      const convCols = await unscopedPrisma.$queryRawUnsafe<{ name: string }[]>(
        `PRAGMA table_info("Conversation")`,
      );
      if (convCols.length > 0 && !convCols.some((c) => c.name === "whatsappLine")) {
        await unscopedPrisma.$executeRawUnsafe(
          `ALTER TABLE "Conversation" ADD COLUMN "whatsappLine" TEXT NOT NULL DEFAULT 'primary'`,
        );
      }

      const clientCols = await unscopedPrisma.$queryRawUnsafe<{ name: string }[]>(
        `PRAGMA table_info("Client")`,
      );
      if (clientCols.length > 0 && !clientCols.some((c) => c.name === "marketingOptOutAt")) {
        await unscopedPrisma.$executeRawUnsafe(
          `ALTER TABLE "Client" ADD COLUMN "marketingOptOutAt" DATETIME`,
        );
      }

      const recipientCols = await unscopedPrisma.$queryRawUnsafe<{ name: string }[]>(
        `PRAGMA table_info("MarketingRecipient")`,
      );
      if (recipientCols.length > 0) {
        const missingRecipientCols: { name: string; ddl: string }[] = [
          { name: "queuedAt", ddl: `ALTER TABLE "MarketingRecipient" ADD COLUMN "queuedAt" DATETIME` },
          { name: "nextAttemptAt", ddl: `ALTER TABLE "MarketingRecipient" ADD COLUMN "nextAttemptAt" DATETIME` },
          { name: "dispatchLine", ddl: `ALTER TABLE "MarketingRecipient" ADD COLUMN "dispatchLine" TEXT` },
        ];
        for (const col of missingRecipientCols) {
          if (!recipientCols.some((c) => c.name === col.name)) {
            await unscopedPrisma.$executeRawUnsafe(col.ddl);
          }
        }
        await unscopedPrisma.$executeRawUnsafe(
          `CREATE INDEX IF NOT EXISTS "MarketingRecipient_tenantId_status_nextAttemptAt_idx" ON "MarketingRecipient"("tenantId", "status", "nextAttemptAt")`,
        );
      }

      const serviceCols = await unscopedPrisma.$queryRawUnsafe<{ name: string }[]>(
        `PRAGMA table_info("Service")`,
      );
      if (serviceCols.length > 0 && !serviceCols.some((c) => c.name === "aiKnowledgeJson")) {
        await unscopedPrisma.$executeRawUnsafe(
          `ALTER TABLE "Service" ADD COLUMN "aiKnowledgeJson" TEXT NOT NULL DEFAULT '{}'`,
        );
      }
    })().catch((err) => {
      globalForPrisma.seoAndMktWhatsappColumnsReady = undefined;
      console.error("[db] Failed to ensure SEO & Marketing WhatsApp columns:", err);
    });
  }
  await globalForPrisma.seoAndMktWhatsappColumnsReady;
}

/**
 * Ensures `Tenant.reviewSettingsJson`, `ReviewInvite`, and `ProfessionalReview`
 * exist on existing SQLite production databases even if booted directly via `next start`.
 */
export async function ensureReviewsTables(): Promise<void> {
  if (!resolveDatabaseUrl().startsWith("file:")) return;
  if (!globalForPrisma.reviewsTablesReady) {
    globalForPrisma.reviewsTablesReady = (async () => {
      const tenantCols = await unscopedPrisma.$queryRawUnsafe<{ name: string }[]>(
        `PRAGMA table_info("Tenant")`,
      );
      if (tenantCols.length > 0 && !tenantCols.some((c) => c.name === "reviewSettingsJson")) {
        await unscopedPrisma.$executeRawUnsafe(
          `ALTER TABLE "Tenant" ADD COLUMN "reviewSettingsJson" TEXT NOT NULL DEFAULT '{}'`,
        );
      }

      await unscopedPrisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS "ReviewInvite" (
          "id" TEXT NOT NULL PRIMARY KEY,
          "tenantId" TEXT NOT NULL,
          "comandaId" TEXT NOT NULL,
          "clientId" TEXT NOT NULL,
          "token" TEXT NOT NULL,
          "status" TEXT NOT NULL DEFAULT 'PENDING',
          "channel" TEXT NOT NULL DEFAULT 'WHATSAPP',
          "sentAt" DATETIME,
          "openedAt" DATETIME,
          "submittedAt" DATETIME,
          "googleOffered" BOOLEAN NOT NULL DEFAULT false,
          "googleClickedAt" DATETIME,
          "lastError" TEXT,
          "professionalsJson" TEXT NOT NULL DEFAULT '[]',
          "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" DATETIME NOT NULL,
          CONSTRAINT "ReviewInvite_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
          CONSTRAINT "ReviewInvite_comandaId_fkey" FOREIGN KEY ("comandaId") REFERENCES "Comanda" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
          CONSTRAINT "ReviewInvite_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client" ("id") ON DELETE CASCADE ON UPDATE CASCADE
        )
      `);
      await unscopedPrisma.$executeRawUnsafe(
        `CREATE UNIQUE INDEX IF NOT EXISTS "ReviewInvite_comandaId_key" ON "ReviewInvite"("comandaId")`,
      );
      await unscopedPrisma.$executeRawUnsafe(
        `CREATE UNIQUE INDEX IF NOT EXISTS "ReviewInvite_token_key" ON "ReviewInvite"("token")`,
      );
      await unscopedPrisma.$executeRawUnsafe(
        `CREATE INDEX IF NOT EXISTS "ReviewInvite_tenantId_createdAt_idx" ON "ReviewInvite"("tenantId", "createdAt")`,
      );
      await unscopedPrisma.$executeRawUnsafe(
        `CREATE INDEX IF NOT EXISTS "ReviewInvite_tenantId_status_idx" ON "ReviewInvite"("tenantId", "status")`,
      );
      await unscopedPrisma.$executeRawUnsafe(
        `CREATE INDEX IF NOT EXISTS "ReviewInvite_clientId_idx" ON "ReviewInvite"("clientId")`,
      );

      await unscopedPrisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS "ProfessionalReview" (
          "id" TEXT NOT NULL PRIMARY KEY,
          "tenantId" TEXT NOT NULL,
          "inviteId" TEXT NOT NULL,
          "comandaId" TEXT NOT NULL,
          "clientId" TEXT NOT NULL,
          "professionalId" TEXT NOT NULL,
          "rating" INTEGER NOT NULL,
          "comment" TEXT,
          "serviceSummary" TEXT,
          "googleOffered" BOOLEAN NOT NULL DEFAULT false,
          "googleClickedAt" DATETIME,
          "followUpStatus" TEXT NOT NULL DEFAULT 'NONE',
          "followUpNotes" TEXT,
          "followUpAt" DATETIME,
          "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "ProfessionalReview_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
          CONSTRAINT "ProfessionalReview_inviteId_fkey" FOREIGN KEY ("inviteId") REFERENCES "ReviewInvite" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
          CONSTRAINT "ProfessionalReview_comandaId_fkey" FOREIGN KEY ("comandaId") REFERENCES "Comanda" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
          CONSTRAINT "ProfessionalReview_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
          CONSTRAINT "ProfessionalReview_professionalId_fkey" FOREIGN KEY ("professionalId") REFERENCES "Professional" ("id") ON DELETE CASCADE ON UPDATE CASCADE
        )
      `);
      await unscopedPrisma.$executeRawUnsafe(
        `CREATE UNIQUE INDEX IF NOT EXISTS "ProfessionalReview_inviteId_professionalId_key" ON "ProfessionalReview"("inviteId", "professionalId")`,
      );
      await unscopedPrisma.$executeRawUnsafe(
        `CREATE INDEX IF NOT EXISTS "ProfessionalReview_tenantId_createdAt_idx" ON "ProfessionalReview"("tenantId", "createdAt")`,
      );
      await unscopedPrisma.$executeRawUnsafe(
        `CREATE INDEX IF NOT EXISTS "ProfessionalReview_tenantId_professionalId_createdAt_idx" ON "ProfessionalReview"("tenantId", "professionalId", "createdAt")`,
      );
      await unscopedPrisma.$executeRawUnsafe(
        `CREATE INDEX IF NOT EXISTS "ProfessionalReview_tenantId_rating_idx" ON "ProfessionalReview"("tenantId", "rating")`,
      );
    })().catch((err) => {
      globalForPrisma.reviewsTablesReady = undefined;
      console.error("[db] Failed to ensure reviews tables:", err);
    });
  }
  await globalForPrisma.reviewsTablesReady;
}

/**
 * Ensures the Web Push tables (`PushVapidConfig`, `PushSubscription`,
 * `PushNotificationLog`) exist on SQLite databases without requiring a manual migration.
 */
export async function ensurePushNotificationTables(): Promise<void> {
  if (!resolveDatabaseUrl().startsWith("file:")) return;
  if (!globalForPrisma.pushTablesReady) {
    globalForPrisma.pushTablesReady = (async () => {
      await unscopedPrisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS "PushVapidConfig" (
          "id" TEXT NOT NULL PRIMARY KEY,
          "publicKey" TEXT NOT NULL,
          "privateKey" TEXT NOT NULL,
          "subject" TEXT NOT NULL DEFAULT 'mailto:suporte@floody.com.br',
          "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
        )
      `);
      await unscopedPrisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS "PushSubscription" (
          "id" TEXT NOT NULL PRIMARY KEY,
          "tenantId" TEXT NOT NULL,
          "userId" TEXT NOT NULL,
          "professionalId" TEXT,
          "endpoint" TEXT NOT NULL,
          "p256dh" TEXT NOT NULL,
          "auth" TEXT NOT NULL,
          "deviceLabel" TEXT NOT NULL DEFAULT 'Dispositivo',
          "userAgent" TEXT,
          "lastSuccessAt" DATETIME,
          "lastError" TEXT,
          "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
        )
      `);
      await unscopedPrisma.$executeRawUnsafe(
        `CREATE UNIQUE INDEX IF NOT EXISTS "PushSubscription_endpoint_key" ON "PushSubscription"("endpoint")`,
      );
      await unscopedPrisma.$executeRawUnsafe(
        `CREATE INDEX IF NOT EXISTS "PushSubscription_tenantId_userId_idx" ON "PushSubscription"("tenantId", "userId")`,
      );
      await unscopedPrisma.$executeRawUnsafe(
        `CREATE INDEX IF NOT EXISTS "PushSubscription_tenantId_professionalId_idx" ON "PushSubscription"("tenantId", "professionalId")`,
      );
      await unscopedPrisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS "PushNotificationLog" (
          "id" TEXT NOT NULL PRIMARY KEY,
          "tenantId" TEXT NOT NULL,
          "senderUserId" TEXT,
          "senderName" TEXT NOT NULL DEFAULT 'Sistema',
          "title" TEXT NOT NULL,
          "body" TEXT NOT NULL,
          "url" TEXT NOT NULL DEFAULT '/avisos',
          "targetType" TEXT NOT NULL DEFAULT 'ALL',
          "targetLabel" TEXT NOT NULL DEFAULT 'Toda a equipe',
          "kind" TEXT NOT NULL DEFAULT 'MANUAL',
          "sentCount" INTEGER NOT NULL DEFAULT 0,
          "failedCount" INTEGER NOT NULL DEFAULT 0,
          "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
        )
      `);
      await unscopedPrisma.$executeRawUnsafe(
        `CREATE INDEX IF NOT EXISTS "PushNotificationLog_tenantId_createdAt_idx" ON "PushNotificationLog"("tenantId", "createdAt")`,
      );
    })().catch((err) => {
      globalForPrisma.pushTablesReady = undefined;
      console.error("[db] Failed to ensure push notification tables:", err);
    });
  }
  await globalForPrisma.pushTablesReady;
}

/**
 * Ensures `Tenant.bookingCoverUrl` exists on SQLite databases without requiring a manual migration.
 */
export async function ensureBookingCoverColumn(): Promise<void> {
  if (!resolveDatabaseUrl().startsWith("file:")) return;
  if (!globalForPrisma.bookingCoverColumnReady) {
    globalForPrisma.bookingCoverColumnReady = (async () => {
      const tenantCols = await unscopedPrisma.$queryRawUnsafe<{ name: string }[]>(
        `PRAGMA table_info("Tenant")`,
      );
      if (tenantCols.length > 0 && !tenantCols.some((c) => c.name === "bookingCoverUrl")) {
        await unscopedPrisma.$executeRawUnsafe(
          `ALTER TABLE "Tenant" ADD COLUMN "bookingCoverUrl" TEXT`,
        );
      }
    })().catch((err) => {
      globalForPrisma.bookingCoverColumnReady = undefined;
      console.error("[db] Failed to ensure Tenant.bookingCoverUrl column:", err);
    });
  }
  await globalForPrisma.bookingCoverColumnReady;
}

export async function getTenantBookingCover(tenantId: string): Promise<string | null> {
  await ensureBookingCoverColumn();
  try {
    const rows = await unscopedPrisma.$queryRaw<{ bookingCoverUrl: string | null }[]>`
      SELECT "bookingCoverUrl" FROM "Tenant" WHERE "id" = ${tenantId} LIMIT 1
    `;
    const value = rows[0]?.bookingCoverUrl;
    return typeof value === "string" && value.trim() ? value.trim() : null;
  } catch {
    return null;
  }
}

export async function setTenantBookingCover(tenantId: string, coverUrl: string | null): Promise<void> {
  await ensureBookingCoverColumn();
  await unscopedPrisma.$executeRaw`
    UPDATE "Tenant" SET "bookingCoverUrl" = ${coverUrl} WHERE "id" = ${tenantId}
  `;
}

/**
 * Runs all idempotent runtime SQLite schema guards once per server process
 * so production deployments booted without `prisma db push` never fail with P2021/P2022.
 */
export async function ensureRuntimeSchema(): Promise<void> {
  await Promise.all([
    ensureProfessionalCommissionRuleTable(),
    ensurePlatformPlanModulesColumn(),
    ensureAgendaColorColumns(),
    ensureAppointmentComandaColumn(),
    ensureSeoAndMarketingWhatsAppColumns(),
    ensureReviewsTables(),
    ensurePushNotificationTables(),
    ensureBookingCoverColumn(),
  ]);
}




