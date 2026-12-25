"use server";

import { revalidatePath } from "next/cache";
import { ensureProfessionalCommissionRuleTable, prisma } from "@/lib/db";
import { requireTenant } from "@/lib/tenant";
import { hashPassword } from "@/lib/auth";
import { canAccess, canManageCommissions } from "@/lib/permissions";
import { ROLES, type Role } from "@/lib/constants";
import { digitsOnly } from "@/lib/utils";
import { zonedDateTime } from "@/lib/dates";
import { DEFAULT_WORK_DAYS, parseStrictWorkDays, serializeWorkDays } from "@/lib/work-days";
import { resolveTenantProfessionalOrder } from "@/lib/team-order";
import { evaluateProfessionalLimit } from "@/lib/plan-limits";
import { loadTenantTeamQuota } from "@/lib/plan-limits-server";
import {
  clampCommissionValueCents,
  defaultProfessionalCommissionSettings,
  normalizeAssistantBasis,
  normalizeAssistantDiscountFrom,
  normalizeCommissionDeductionMode,
  normalizeCommissionValueType,
  parseAdminFeePctToBps,
  serializeProfessionalCommissionSettings,
} from "@/lib/commissions";

function extractCommissionSettingsJson(formData: FormData): string | null {
  const hasSettings =
    formData.get("hasCommissionSettings") === "1" ||
    formData.has("discountConsumedProducts") ||
    formData.has("discountCardFee") ||
    formData.has("discountExtraCost") ||
    formData.has("adminFeePct");
  if (!hasSettings) return null;
  const defaults = defaultProfessionalCommissionSettings();
  return serializeProfessionalCommissionSettings({
    discountConsumedProducts: normalizeCommissionDeductionMode(
      formData.get("discountConsumedProducts"),
      defaults.discountConsumedProducts,
    ),
    discountCardFee: normalizeCommissionDeductionMode(
      formData.get("discountCardFee"),
      defaults.discountCardFee,
    ),
    discountExtraCost: normalizeCommissionDeductionMode(
      formData.get("discountExtraCost"),
      defaults.discountExtraCost,
    ),
    adminFeeBps: parseAdminFeePctToBps(formData.get("adminFeePct")),
  });
}

function toInt(raw: FormDataEntryValue | null, fallback: number) {
  const value = Number(String(raw ?? "").replace(",", ".").replace("%", ""));
  return Number.isFinite(value) ? Math.round(value) : fallback;
}

function flag(formData: FormData, key: string, fallback = true) {
  const raw = formData.get(key);
  if (raw == null) return fallback;
  return String(raw) !== "0";
}

export async function upsertProfessional(formData: FormData) {
  const { session, tenant, access } = await requireTenant();
  if (!canAccess(access, "team", "edit")) return { error: "Sem permissão." };

  const id = String(formData.get("id") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  const nickname = String(formData.get("nickname") ?? "").trim() || null;
  const specialty = String(formData.get("specialty") ?? "").trim() || null;
  const color = String(formData.get("color") ?? "#2563EB");
  const commissionPct = Math.min(100, Math.max(0, toInt(formData.get("commissionPct"), 40)));
  const phoneRaw = String(formData.get("phone") ?? "").trim();
  const phone = phoneRaw ? digitsOnly(phoneRaw) || null : null;
  const workStart = String(formData.get("workStart") ?? "09:00") || "09:00";
  const workEnd = String(formData.get("workEnd") ?? "19:00") || "19:00";
  const workDaysEntry = formData.get("workDays");
  const workDayEntries = formData.getAll("workDay").map(String).filter(Boolean);
  const parsedWorkDays =
    workDaysEntry != null
      ? parseStrictWorkDays(String(workDaysEntry))
      : workDayEntries.length
        ? parseStrictWorkDays(workDayEntries.join(","))
        : DEFAULT_WORK_DAYS;
  if (!parsedWorkDays.length) {
    return { error: "Selecione ao menos um dia da semana no expediente." };
  }
  const workDays = serializeWorkDays(parsedWorkDays);
  const imageUrl = String(formData.get("imageUrl") ?? "").trim() || null;
  const birthRaw = String(formData.get("birthDate") ?? "");
  const birthDate = /^\d{4}-\d{2}-\d{2}$/.test(birthRaw) ? zonedDateTime(birthRaw, "12:00") : null;
  const document = String(formData.get("document") ?? "").trim() || null;
  const rg = String(formData.get("rg") ?? "").trim() || null;
  const notes = String(formData.get("notes") ?? "").trim() || null;
  const zip = String(formData.get("zip") ?? "").trim() || null;
  const address = String(formData.get("address") ?? "").trim() || null;
  const addressNumber = String(formData.get("addressNumber") ?? "").trim() || null;
  const complement = String(formData.get("complement") ?? "").trim() || null;
  const district = String(formData.get("district") ?? "").trim() || null;
  const city = String(formData.get("city") ?? "").trim() || null;
  const state = String(formData.get("state") ?? "").trim() || null;
  const active = flag(formData, "active");
  const onlineBooking = flag(formData, "onlineBooking");
  const generateAgenda = flag(formData, "generateAgenda");
  const receivesCommission = flag(formData, "receivesCommission");
  const isStockist = flag(formData, "isStockist", false);
  const salonPartner = flag(formData, "salonPartner", false);
  const serviceIds = formData.getAll("serviceId").map(String).filter(Boolean);

  if (!name) return { error: "Nome é obrigatório." };
  if (!phone) return { error: "Celular é obrigatório." };
  if (imageUrl && imageUrl.length > 400_000) {
    return { error: "Imagem muito grande. Use uma foto menor." };
  }

  const commissionSettingsJson = extractCommissionSettingsJson(formData);

  const data = {
    name,
    nickname,
    specialty,
    color,
    commissionPct,
    phone,
    workStart,
    workEnd,
    workDays,
    imageUrl,
    birthDate,
    document,
    rg,
    notes,
    zip,
    address,
    addressNumber,
    complement,
    district,
    city,
    state,
    active,
    onlineBooking,
    generateAgenda,
    receivesCommission,
    isStockist,
    salonPartner,
    ...(commissionSettingsJson !== null ? { commissionSettingsJson } : {}),
  };

  try {
    await ensureProfessionalCommissionRuleTable();
    let professionalId = id;
    if (id) {
      const existing = await prisma.professional.findFirst({ where: { id, tenantId: session.tenantId } });
      if (!existing) return { error: "Profissional não encontrado." };
      if (!existing.active && active) {
        const quota = await loadTenantTeamQuota(session.tenantId, tenant.plan);
        const check = evaluateProfessionalLimit({
          activeCount: quota.activeCount,
          maxProfessionals: quota.maxProfessionals,
          planName: quota.planName,
          willAddActive: true,
        });
        if (!check.allowed && check.message) {
          return { error: check.message };
        }
      }
      await prisma.professional.update({ where: { id }, data });
    } else {
      if (active) {
        const quota = await loadTenantTeamQuota(session.tenantId, tenant.plan);
        const check = evaluateProfessionalLimit({
          activeCount: quota.activeCount,
          maxProfessionals: quota.maxProfessionals,
          planName: quota.planName,
          willAddActive: true,
        });
        if (!check.allowed && check.message) {
          return { error: check.message };
        }
      }
      const last = await prisma.professional.aggregate({
        where: { tenantId: session.tenantId },
        _max: { sortOrder: true },
      });
      const created = await prisma.professional.create({
        data: {
          tenantId: session.tenantId,
          sortOrder: (last._max.sortOrder ?? 0) + 1,
          ...data,
        },
      });
      professionalId = created.id;
    }

    await prisma.professionalService.deleteMany({ where: { professionalId } });
    if (serviceIds.length) {
      await prisma.professionalService.createMany({
        data: serviceIds.map((serviceId) => ({ professionalId, serviceId })),
      });
    }

    if (formData.has("commissionRulesJson")) {
      await ensureProfessionalCommissionRuleTable();
      const rawRulesJson = String(formData.get("commissionRulesJson") ?? "[]");
      let parsedRules: unknown[] = [];
      try {
        const candidate = JSON.parse(rawRulesJson);
        if (Array.isArray(candidate)) parsedRules = candidate;
      } catch {
        parsedRules = [];
      }

      const [validServices, validProducts] = await Promise.all([
        prisma.service.findMany({
          where: { tenantId: session.tenantId },
          select: { id: true },
        }),
        prisma.product.findMany({
          where: { tenantId: session.tenantId },
          select: { id: true },
        }),
      ]);
      const validServiceIds = new Set(validServices.map((s) => s.id));
      const validProductIds = new Set(validProducts.map((p) => p.id));

      const deduped = new Map<
        string,
        {
          tenantId: string;
          professionalId: string;
          itemType: "SERVICE" | "PRODUCT";
          serviceId: string | null;
          productId: string | null;
          commissionType: "PERCENT" | "FIXED";
          commissionValueCents: number;
          assistantDiscountFrom: "ESTABLISHMENT" | "PROFESSIONAL" | "SPLIT";
          assistantValueType: "PERCENT" | "FIXED";
          assistantValueCents: number;
          assistantBasis: "GROSS" | "NET" | "PROFESSIONAL_COMMISSION";
        }
      >();

      for (const entry of parsedRules) {
        if (!entry || typeof entry !== "object") continue;
        const row = entry as Record<string, unknown>;
        const itemType = String(row.itemType ?? "").toUpperCase() === "PRODUCT" ? "PRODUCT" : "SERVICE";
        const serviceId = itemType === "SERVICE" ? String(row.serviceId ?? "").trim() : "";
        const productId = itemType === "PRODUCT" ? String(row.productId ?? "").trim() : "";
        if (itemType === "SERVICE" && !validServiceIds.has(serviceId)) continue;
        if (itemType === "PRODUCT" && !validProductIds.has(productId)) continue;

        const commissionType = normalizeCommissionValueType(row.commissionType);
        const commissionValueCents = clampCommissionValueCents(
          commissionType,
          Number(row.commissionValueCents ?? 0),
        );
        const assistantDiscountFrom = normalizeAssistantDiscountFrom(row.assistantDiscountFrom);
        const assistantValueType = normalizeCommissionValueType(row.assistantValueType);
        const assistantValueCents = clampCommissionValueCents(
          assistantValueType,
          Number(row.assistantValueCents ?? 0),
        );
        const assistantBasis = normalizeAssistantBasis(row.assistantBasis);

        const key = `${itemType}:${itemType === "SERVICE" ? serviceId : productId}`;
        deduped.set(key, {
          tenantId: session.tenantId,
          professionalId,
          itemType,
          serviceId: itemType === "SERVICE" ? serviceId : null,
          productId: itemType === "PRODUCT" ? productId : null,
          commissionType,
          commissionValueCents,
          assistantDiscountFrom,
          assistantValueType,
          assistantValueCents,
          assistantBasis,
        });
      }

      await prisma.professionalCommissionRule.deleteMany({
        where: { tenantId: session.tenantId, professionalId },
      });
      if (deduped.size > 0) {
        await prisma.professionalCommissionRule.createMany({
          data: [...deduped.values()],
        });
      }
    }

    const userEmail = String(formData.get("userEmail") ?? "").trim().toLowerCase();
    const userRole = String(formData.get("userRole") ?? "PROFESSIONAL") as Role;
    const userPassword = String(formData.get("userPassword") ?? "").trim();
    if (!ROLES.includes(userRole) || userRole === "SUPER_ADMIN" || userRole === "SUPPLIER" || userRole === "PARTNER") return { error: "Perfil de acesso inválido." };

    const linkedUser = await prisma.user.findFirst({ where: { professionalId } });
    if (linkedUser) {
      await prisma.user.update({
        where: { id: linkedUser.id },
        data: { name, role: userRole },
      });
    } else if (userEmail) {
      const existingUser = await prisma.user.findUnique({ where: { email: userEmail } });
      if (existingUser) return { error: "E-mail já cadastrado." };
      await prisma.user.create({
        data: {
          tenantId: session.tenantId,
          name,
          email: userEmail,
          role: userRole,
          professionalId,
          passwordHash: await hashPassword(userPassword || "demo1234"),
        },
      });
    }
  } catch (err) {
    console.error("upsertProfessional", err);
    return { error: "Não foi possível salvar o profissional. Confira os campos e tente de novo." };
  }

  revalidatePath("/equipe");
  revalidatePath("/agenda");
  revalidatePath("/comissoes");
  revalidatePath("/agendar", "layout");
  return { ok: true };
}

export async function updateCommissionRule(formData: FormData) {
  const { session, access } = await requireTenant();
  if (!canManageCommissions(access)) return { error: "Só o administrador pode alterar a configuração de comissões." };
  await ensureProfessionalCommissionRuleTable();
  const id = String(formData.get("id") ?? "");
  const commissionPct = Math.min(100, Math.max(0, toInt(formData.get("commissionPct"), 40)));
  const receivesCommission = String(formData.get("receivesCommission") ?? "") === "1";
  const commissionSettingsJson = extractCommissionSettingsJson(formData);
  const existing = await prisma.professional.findFirst({ where: { id, tenantId: session.tenantId } });
  if (!existing) return { error: "Profissional não encontrado." };
  await prisma.professional.update({
    where: { id },
    data: {
      commissionPct,
      receivesCommission,
      ...(commissionSettingsJson !== null ? { commissionSettingsJson } : {}),
    },
  });
  revalidatePath("/equipe");
  revalidatePath("/comissoes");
  return { ok: true };
}

export async function inviteTeamUser(formData: FormData) {
  const { session, access } = await requireTenant();
  if (!canAccess(access, "team", "edit")) return { error: "Sem permissão." };

  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "")
    .trim()
    .toLowerCase();
  const role = String(formData.get("role") ?? "RECEPTIONIST") as Role;
  const professionalId = String(formData.get("professionalId") ?? "") || null;
  const password = String(formData.get("password") ?? "demo1234");

  if (!name || !email) return { error: "Nome e e-mail são obrigatórios." };
  if (!ROLES.includes(role) || role === "SUPER_ADMIN" || role === "SUPPLIER" || role === "PARTNER") return { error: "Perfil inválido." };
  const exists = await prisma.user.findUnique({ where: { email } });
  if (exists) return { error: "E-mail já cadastrado." };

  await prisma.user.create({
    data: {
      tenantId: session.tenantId,
      name,
      email,
      role,
      professionalId,
      passwordHash: await hashPassword(password),
    },
  });
  revalidatePath("/equipe");
  return { ok: true };
}

export async function reorderProfessionals(orderedIds: string[]) {
  const { session, access } = await requireTenant();
  if (!canAccess(access, "team", "edit")) {
    return { error: "Sem permissão para reordenar profissionais." };
  }

  if (!Array.isArray(orderedIds) || orderedIds.length === 0 || orderedIds.length > 500) {
    return { error: "Lista de ordenação inválida." };
  }

  const sanitizedInput = orderedIds
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.trim())
    .filter(Boolean);

  if (sanitizedInput.length === 0) {
    return { error: "Lista de ordenação inválida." };
  }

  try {
    const existing = await prisma.professional.findMany({
      where: { tenantId: session.tenantId },
      select: { id: true, sortOrder: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    });

    if (existing.length === 0) {
      return { ok: true };
    }

    const existingIds = existing.map((item) => item.id);
    const currentOrderById = new Map(existing.map((item) => [item.id, item.sortOrder]));
    const resolvedIds = resolveTenantProfessionalOrder(sanitizedInput, existingIds);

    const updates = resolvedIds
      .map((id, index) => ({ id, nextOrder: index + 1 }))
      .filter(({ id, nextOrder }) => currentOrderById.get(id) !== nextOrder);

    if (updates.length > 0) {
      await prisma.$transaction(
        updates.map(({ id, nextOrder }) =>
          prisma.professional.updateMany({
            where: { id, tenantId: session.tenantId },
            data: { sortOrder: nextOrder },
          }),
        ),
      );
    }
  } catch (err) {
    console.error("reorderProfessionals", err);
    return { error: "Não foi possível salvar a nova ordem dos profissionais." };
  }

  revalidatePath("/equipe");
  revalidatePath("/agenda");
  revalidatePath("/comissoes");
  revalidatePath("/agendar", "layout");
  return { ok: true };
}
