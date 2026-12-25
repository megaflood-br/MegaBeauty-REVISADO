import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { calendarDate } from "@/lib/dates";
import { matchesClientSearch } from "@/lib/client-search";
import { redactPhone } from "@/lib/utils";
import type { ClientFormValue } from "@/components/clientes/types";

export const CLIENTS_PAGE_SIZE = 50;

export interface ClientListFilters {
  query?: string;
  page?: number;
  pageSize?: number;
  showActive?: boolean;
  showInactive?: boolean;
  withPhone?: boolean;
  withoutPhone?: boolean;
  withDebt?: boolean;
  withoutDebt?: boolean;
  filterTags?: boolean;
  selectedTags?: string[];
  includeUntagged?: boolean;
}

export interface ClientListResult {
  clients: ClientFormValue[];
  totalCount: number;
  filteredCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

function parseBoolParam(value: string | null, fallback = true): boolean {
  if (value === null) return fallback;
  return value !== "0" && value.toLowerCase() !== "false";
}

export function parseClientListParams(params: URLSearchParams): ClientListFilters {
  const rawPage = Number(params.get("page") ?? "1");
  const rawLimit = Number(params.get("limit") ?? String(CLIENTS_PAGE_SIZE));
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
  const pageSize =
    Number.isFinite(rawLimit) && rawLimit >= 1
      ? Math.min(CLIENTS_PAGE_SIZE, Math.floor(rawLimit))
      : CLIENTS_PAGE_SIZE;

  const filterTags = params.get("filterTags") === "1";
  const rawTags = params.get("tags") ?? "";
  const selectedTags = rawTags
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);

  return {
    query: (params.get("q") ?? "").trim(),
    page,
    pageSize,
    showActive: parseBoolParam(params.get("showActive"), true),
    showInactive: parseBoolParam(params.get("showInactive"), true),
    withPhone: parseBoolParam(params.get("withPhone"), true),
    withoutPhone: parseBoolParam(params.get("withoutPhone"), true),
    withDebt: parseBoolParam(params.get("withDebt"), true),
    withoutDebt: parseBoolParam(params.get("withoutDebt"), true),
    filterTags,
    selectedTags,
    includeUntagged: parseBoolParam(params.get("includeUntagged"), true),
  };
}

export function splitClientTags(rawTags: string): string[] {
  return rawTags
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean);
}

export function matchesClientTags(
  rawTags: string,
  selectedTags: readonly string[],
  includeUntagged: boolean,
): boolean {
  const clientTags = splitClientTags(rawTags);
  if (clientTags.length === 0) return includeUntagged;
  if (selectedTags.length === 0) return false;
  return clientTags.some((tag) => selectedTags.includes(tag));
}

export function buildClientsBaseWhere(
  tenantId: string,
  filters: ClientListFilters,
): { empty: boolean; where: Prisma.ClientWhereInput } {
  const showActive = filters.showActive ?? true;
  const showInactive = filters.showInactive ?? true;
  const withPhone = filters.withPhone ?? true;
  const withoutPhone = filters.withoutPhone ?? true;
  const withDebt = filters.withDebt ?? true;
  const withoutDebt = filters.withoutDebt ?? true;
  const filterTags = filters.filterTags ?? false;
  const selectedTags = filters.selectedTags ?? [];
  const includeUntagged = filters.includeUntagged ?? true;

  if (!showActive && !showInactive) return { empty: true, where: { tenantId } };
  if (!withPhone && !withoutPhone) return { empty: true, where: { tenantId } };
  if (!withDebt && !withoutDebt) return { empty: true, where: { tenantId } };
  if (filterTags && selectedTags.length === 0 && !includeUntagged) {
    return { empty: true, where: { tenantId } };
  }

  const where: Prisma.ClientWhereInput = { tenantId };

  if (showActive && !showInactive) {
    where.active = true;
  } else if (!showActive && showInactive) {
    where.active = false;
  }

  if (withPhone && !withoutPhone) {
    where.phone = { not: "" };
  } else if (!withPhone && withoutPhone) {
    where.phone = "";
  }

  if (withDebt && !withoutDebt) {
    where.comandas = { some: { status: "OPEN" } };
  } else if (!withDebt && withoutDebt) {
    where.comandas = { none: { status: "OPEN" } };
  }

  if (filterTags && selectedTags.length === 0 && includeUntagged) {
    where.tags = "";
  }

  return { empty: false, where };
}

const CLIENT_HYDRATE_INCLUDE = {
  appointments: {
    include: { items: { include: { service: { select: { name: true } } } } },
    orderBy: { startAt: "desc" as const },
    take: 1,
  },
  comandas: {
    where: { status: "OPEN" },
    select: { id: true },
    take: 1,
  },
  referredBy: {
    select: { id: true, name: true },
  },
} satisfies Prisma.ClientInclude;

type HydratedClient = Prisma.ClientGetPayload<{ include: typeof CLIENT_HYDRATE_INCLUDE }>;

function serializeClient(c: HydratedClient, hidePhones: boolean): ClientFormValue {
  return {
    id: c.id,
    name: c.name,
    nickname: c.nickname,
    phone: redactPhone(c.phone, hidePhones),
    landline: hidePhones ? null : c.landline,
    email: c.email,
    birthDate: c.birthDate ? calendarDate(c.birthDate) : null,
    notes: c.notes,
    tags: c.tags,
    instagram: c.instagram,
    facebook: c.facebook,
    cnpj: c.cnpj,
    cpf: c.cpf,
    rg: c.rg,
    imageUrl: c.imageUrl,
    referredById: c.referredById,
    referredByName: c.referredBy?.name ?? null,
    zip: c.zip,
    address: c.address,
    addressNumber: c.addressNumber,
    complement: c.complement,
    district: c.district,
    city: c.city,
    state: c.state,
    defaultDiscountPct: c.defaultDiscountPct,
    discountTarget: c.discountTarget,
    active: c.active,
    notifications: c.notifications,
    blockAccess: c.blockAccess,
    lastService: c.appointments[0]?.items.map((i) => i.service.name).join(", ") || null,
    hasDebt: c.comandas.length > 0,
    hasPhone: Boolean(c.phone),
  };
}

export async function listTenantClientTags(tenantId: string): Promise<string[]> {
  const rows = await prisma.client.findMany({
    where: { tenantId, tags: { not: "" } },
    select: { tags: true },
  });
  return [...new Set(rows.flatMap((row) => splitClientTags(row.tags)))].sort((a, b) =>
    a.localeCompare(b),
  );
}

/**
 * Loads a bounded page (default 50, max 50) of clients for a tenant.
 * Uses direct indexed pagination when no free-text search or hashtag subset is active,
 * and a lightweight ID scan before hydrating <=50 records when searching or filtering tags.
 */
export async function queryTenantClientsPage({
  tenantId,
  hidePhones,
  filters = {},
}: {
  tenantId: string;
  hidePhones: boolean;
  filters?: ClientListFilters;
}): Promise<ClientListResult> {
  const pageSize = Math.max(1, Math.min(CLIENTS_PAGE_SIZE, filters.pageSize ?? CLIENTS_PAGE_SIZE));
  const requestedPage = Math.max(1, Math.floor(filters.page ?? 1));
  const totalCount = await prisma.client.count({ where: { tenantId } });

  const { empty, where } = buildClientsBaseWhere(tenantId, filters);
  if (empty || totalCount === 0) {
    return {
      clients: [],
      totalCount,
      filteredCount: 0,
      page: 1,
      pageSize,
      totalPages: 1,
    };
  }

  const query = (filters.query ?? "").trim();
  const filterTags = filters.filterTags ?? false;
  const selectedTags = filters.selectedTags ?? [];
  const includeUntagged = filters.includeUntagged ?? true;
  const needsTagScan = filterTags && selectedTags.length > 0;
  const needsScan = Boolean(query) || needsTagScan;

  if (!needsScan) {
    const filteredCount = await prisma.client.count({ where });
    const totalPages = Math.max(1, Math.ceil(filteredCount / pageSize));
    const page = Math.min(requestedPage, totalPages);
    const skip = (page - 1) * pageSize;

    if (filteredCount === 0) {
      return {
        clients: [],
        totalCount,
        filteredCount: 0,
        page: 1,
        pageSize,
        totalPages: 1,
      };
    }

    const rows = await prisma.client.findMany({
      where,
      include: CLIENT_HYDRATE_INCLUDE,
      orderBy: [{ name: "asc" }, { id: "asc" }],
      skip,
      take: pageSize,
    });

    return {
      clients: rows.map((row) => serializeClient(row, hidePhones)),
      totalCount,
      filteredCount,
      page,
      pageSize,
      totalPages,
    };
  }

  const candidates = await prisma.client.findMany({
    where,
    select: {
      id: true,
      name: true,
      nickname: true,
      phone: true,
      landline: true,
      email: true,
      tags: true,
      cpf: true,
      rg: true,
      city: true,
    },
    orderBy: [{ name: "asc" }, { id: "asc" }],
  });

  const matchingIds: string[] = [];
  for (const row of candidates) {
    if (query && !matchesClientSearch(row, query)) continue;
    if (needsTagScan && !matchesClientTags(row.tags, selectedTags, includeUntagged)) continue;
    matchingIds.push(row.id);
  }

  const filteredCount = matchingIds.length;
  const totalPages = Math.max(1, Math.ceil(filteredCount / pageSize));
  const page = Math.min(requestedPage, totalPages);
  const skip = (page - 1) * pageSize;
  const pageIds = matchingIds.slice(skip, skip + pageSize);

  if (pageIds.length === 0) {
    return {
      clients: [],
      totalCount,
      filteredCount,
      page,
      pageSize,
      totalPages,
    };
  }

  const hydrated = await prisma.client.findMany({
    where: { tenantId, id: { in: pageIds } },
    include: CLIENT_HYDRATE_INCLUDE,
  });
  const byId = new Map(hydrated.map((row) => [row.id, row]));
  const ordered = pageIds
    .map((id) => byId.get(id))
    .filter((row): row is HydratedClient => Boolean(row));

  return {
    clients: ordered.map((row) => serializeClient(row, hidePhones)),
    totalCount,
    filteredCount,
    page,
    pageSize,
    totalPages,
  };
}
