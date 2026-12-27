"use server";

import { revalidatePath } from "next/cache";
import { getTenantBookingCover, prisma, setTenantBookingCover } from "@/lib/db";
import { requireTenant } from "@/lib/tenant";
import { canAccess } from "@/lib/permissions";
import { parseBRLToCents } from "@/lib/money";
import { normalizeCentsPerPoint } from "@/lib/cashback";
import { resolveCityLabel } from "@/lib/br-cities";
import { saveTenantBookingCover, saveTenantLogo } from "@/lib/product-upload";
import {
  normalizeAgendaColorsConfig,
  parseAgendaColorsConfig,
  serializeAgendaColorsConfig,
  type AgendaColorsConfig,
} from "@/lib/agenda-colors";
import { normalizeSlotMinutes } from "@/lib/appointments";
import { parseStrictWorkDays, serializeWorkDays } from "@/lib/work-days";

function toInt(raw: FormDataEntryValue | null, fallback: number) {
  const value = Number(String(raw ?? "").replace(",", "."));
  return Number.isFinite(value) ? Math.round(value) : fallback;
}

function checked(formData: FormData, key: string) {
  return formData.getAll(key).map(String).includes("1");
}

export async function saveSettings(formData: FormData) {
  const { session, tenant, access } = await requireTenant();
  if (!canAccess(access, "settings", "edit")) return { error: "Sem permissão." };
  const logoRaw = String(formData.get("logoUrl") ?? "").trim();
  const logoUrl = await saveTenantLogo(session.tenantId, logoRaw || null, tenant.logoUrl);
  const workDaysEntry = formData.get("workDays");
  let nextWorkDays = tenant.workDays;
  if (workDaysEntry != null) {
    const parsedDays = parseStrictWorkDays(String(workDaysEntry));
    if (parsedDays.length === 0) {
      return { error: "Selecione ao menos um dia de funcionamento do salão." };
    }
    nextWorkDays = serializeWorkDays(parsedDays);
  }
  await prisma.tenant.update({
    where: { id: session.tenantId },
    data: {
      name: String(formData.get("name") ?? "").trim() || undefined,
      tradeName: String(formData.get("tradeName") ?? "") || null,
      phone: String(formData.get("phone") ?? "") || null,
      email: String(formData.get("email") ?? "") || null,
      address: String(formData.get("address") ?? "") || null,
      city: resolveCityLabel(String(formData.get("city") ?? "")) || null,
      openTime: String(formData.get("openTime") ?? "08:00"),
      closeTime: String(formData.get("closeTime") ?? "20:00"),
      workDays: nextWorkDays,
      slotMinutes: normalizeSlotMinutes(formData.get("slotMinutes"), tenant.slotMinutes),
      reminderHours: Number(formData.get("reminderHours") ?? 24),
      technicalResponsible: String(formData.get("technicalResponsible") ?? "").trim(),
      technicalRegistry: String(formData.get("technicalRegistry") ?? "").trim(),
      logoUrl,
    },
  });
  if (formData.has("bookingCoverUrl")) {
    const previousCover = await getTenantBookingCover(session.tenantId);
    const coverRaw = String(formData.get("bookingCoverUrl") ?? "").trim();
    const nextCover = await saveTenantBookingCover(session.tenantId, coverRaw || null, previousCover);
    await setTenantBookingCover(session.tenantId, nextCover);
  }
  revalidatePath("/configuracoes");
  revalidatePath("/agenda");
  revalidatePath("/app");
  revalidatePath(`/agendar/${tenant.slug}`);
  revalidatePath("/fornecedores");
  revalidatePath("/pops");
  revalidatePath("/documentacao");
  revalidatePath("/pop", "layout");
  return { ok: true };
}

export async function saveBookingCover(rawCoverUrl: string | null) {
  const { session, tenant, access } = await requireTenant();
  if (!canAccess(access, "settings", "edit")) {
    return { error: "Sem permissão para alterar a foto de capa." };
  }
  const previousCover = await getTenantBookingCover(session.tenantId);
  const trimmed = typeof rawCoverUrl === "string" ? rawCoverUrl.trim() : "";
  const nextCover = await saveTenantBookingCover(session.tenantId, trimmed || null, previousCover);
  if (trimmed && !nextCover) {
    return { error: "Imagem inválida ou muito grande. Use JPG, PNG ou WebP." };
  }
  await setTenantBookingCover(session.tenantId, nextCover);
  revalidatePath(`/agendar/${tenant.slug}`);
  revalidatePath("/configuracoes");
  return { ok: true as const, bookingCoverUrl: nextCover };
}

export async function saveCashbackSettings(formData: FormData) {
  const { session, access } = await requireTenant();
  if (!canAccess(access, "settings", "edit")) return { error: "Sem permissão." };
  const earnPct = Math.min(100, Math.max(0, toInt(formData.get("cashbackEarnPct"), 5)));
  const maxRedeemPct = Math.min(100, Math.max(0, toInt(formData.get("cashbackMaxRedeemPct"), 100)));
  const expireDays = Math.max(0, toInt(formData.get("cashbackExpireDays"), 0));
  const centsPerPoint = normalizeCentsPerPoint(parseBRLToCents(String(formData.get("cashbackPointValue") ?? "1")));
  const minSpendCents = Math.max(0, parseBRLToCents(String(formData.get("cashbackMinSpend") ?? "0")));

  await prisma.tenant.update({
    where: { id: session.tenantId },
    data: {
      cashbackEnabled: checked(formData, "cashbackEnabled"),
      cashbackEarnPct: earnPct,
      cashbackUseItemPct: checked(formData, "cashbackUseItemPct"),
      cashbackOnServices: checked(formData, "cashbackOnServices"),
      cashbackOnProducts: checked(formData, "cashbackOnProducts"),
      cashbackMinSpendCents: minSpendCents,
      cashbackMaxRedeemPct: maxRedeemPct,
      cashbackExpireDays: expireDays,
      cashbackCentsPerPoint: centsPerPoint,
    },
  });
  revalidatePath("/configuracoes");
  revalidatePath("/clientes");
  revalidatePath("/comandas");
  return { ok: true };
}

export async function saveAgendaColors(input: AgendaColorsConfig) {
  const { session, tenant, access } = await requireTenant();
  if (!canAccess(access, "settings", "edit") && !canAccess(access, "agenda", "edit")) {
    return { error: "Sem permissão para alterar as cores da agenda." };
  }

  const prev = parseAgendaColorsConfig(tenant.agendaColorsJson);
  const next = normalizeAgendaColorsConfig(input);
  const nextIds = new Set(next.custom.map((item) => item.id));
  const removedIds = prev.custom.filter((item) => !nextIds.has(item.id)).map((item) => item.id);

  await prisma.tenant.update({
    where: { id: session.tenantId },
    data: { agendaColorsJson: serializeAgendaColorsConfig(next) },
  });

  if (removedIds.length > 0) {
    await prisma.appointment.updateMany({
      where: { tenantId: session.tenantId, colorId: { in: removedIds } },
      data: { colorId: null },
    });
  }

  revalidatePath("/agenda");
  revalidatePath("/configuracoes");
  revalidatePath("/dashboard");
  revalidatePath("/app");
  return { ok: true as const, config: next };
}
