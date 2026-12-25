import { describe, expect, it } from "vitest";
import {
  moveIdByStep,
  reorderIdsByDrop,
  resolveTenantProfessionalOrder,
} from "@/lib/team-order";

describe("team-order", () => {
  it("reordena profissionais ao soltar antes ou depois de outro item", () => {
    const ids = ["p1", "p2", "p3", "p4"];

    expect(reorderIdsByDrop(ids, "p4", "p1", "before")).toEqual(["p4", "p1", "p2", "p3"]);
    expect(reorderIdsByDrop(ids, "p1", "p3", "after")).toEqual(["p2", "p3", "p1", "p4"]);
    expect(reorderIdsByDrop(ids, "p2", "p4", "before")).toEqual(["p1", "p3", "p2", "p4"]);
  });

  it("retorna null quando a posição final não muda ou IDs são inválidos", () => {
    const ids = ["p1", "p2", "p3"];

    expect(reorderIdsByDrop(ids, "p1", "p1", "before")).toBeNull();
    expect(reorderIdsByDrop(ids, "p1", "p2", "before")).toBeNull();
    expect(reorderIdsByDrop(ids, "p2", "p1", "after")).toBeNull();
    expect(reorderIdsByDrop(ids, "inexistente", "p1", "before")).toBeNull();
  });

  it("move um profissional uma posição acima ou abaixo respeitando limites", () => {
    const ids = ["p1", "p2", "p3"];

    expect(moveIdByStep(ids, "p1", -1)).toBeNull();
    expect(moveIdByStep(ids, "p3", 1)).toBeNull();
    expect(moveIdByStep(ids, "p2", -1)).toEqual(["p2", "p1", "p3"]);
    expect(moveIdByStep(ids, "p2", 1)).toEqual(["p1", "p3", "p2"]);
  });

  it("filtra IDs de outros tenants, remove duplicados e preserva restantes", () => {
    const tenantIds = ["p1", "p2", "p3", "p4"];
    const requested = ["p3", "foreign-id", "p1", "p3", "  "];

    expect(resolveTenantProfessionalOrder(requested, tenantIds)).toEqual([
      "p3",
      "p1",
      "p2",
      "p4",
    ]);
  });
});
