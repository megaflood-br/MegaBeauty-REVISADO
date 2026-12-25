import { describe, expect, it } from "vitest";
import {
  buildClientsBaseWhere,
  CLIENTS_PAGE_SIZE,
  matchesClientTags,
  parseClientListParams,
} from "@/lib/clients-list";

describe("clients-list pagination and filtering", () => {
  it("defaults page size to 50 and clamps limit to at most 50", () => {
    expect(CLIENTS_PAGE_SIZE).toBe(50);

    const defaults = parseClientListParams(new URLSearchParams());
    expect(defaults.page).toBe(1);
    expect(defaults.pageSize).toBe(50);
    expect(defaults.showActive).toBe(true);
    expect(defaults.showInactive).toBe(true);

    const clamped = parseClientListParams(new URLSearchParams("page=3&limit=999&q=Maria"));
    expect(clamped.page).toBe(3);
    expect(clamped.pageSize).toBe(50);
    expect(clamped.query).toBe("Maria");

    const invalid = parseClientListParams(new URLSearchParams("page=-5&limit=0"));
    expect(invalid.page).toBe(1);
    expect(invalid.pageSize).toBe(50);
  });

  it("builds tenant-scoped Prisma where clauses and short-circuits impossible filters", () => {
    const base = buildClientsBaseWhere("tenant-1", {});
    expect(base.empty).toBe(false);
    expect(base.where).toEqual({ tenantId: "tenant-1" });

    const activeWithDebt = buildClientsBaseWhere("tenant-1", {
      showActive: true,
      showInactive: false,
      withPhone: true,
      withoutPhone: false,
      withDebt: true,
      withoutDebt: false,
    });
    expect(activeWithDebt.empty).toBe(false);
    expect(activeWithDebt.where).toEqual({
      tenantId: "tenant-1",
      active: true,
      phone: { not: "" },
      comandas: { some: { status: "OPEN" } },
    });

    const impossible = buildClientsBaseWhere("tenant-1", {
      showActive: false,
      showInactive: false,
    });
    expect(impossible.empty).toBe(true);
  });

  it("matches hashtag filters accurately for tagged and untagged clients", () => {
    expect(matchesClientTags("vip, loira", ["vip"], false)).toBe(true);
    expect(matchesClientTags("coloracao", ["vip"], false)).toBe(false);
    expect(matchesClientTags("", ["vip"], true)).toBe(true);
    expect(matchesClientTags("", ["vip"], false)).toBe(false);
  });
});
