import { describe, expect, it } from "vitest";
import {
  MAX_AI_MESSAGES_CAP,
  MAX_PROFESSIONALS_CAP,
  currentBillingMonthBounds,
  evaluateMonthlyAiQuota,
  evaluateProfessionalLimit,
  formatAiMessagesLimit,
  formatProfessionalsLimit,
  formatProfessionalsLimitShort,
  parseOptionalPlanLimit,
} from "@/lib/plan-limits";

describe("plan-limits", () => {
  it("interpreta limites opcionais corretamente (vazio = ilimitado, zero permitido só para IA)", () => {
    expect(parseOptionalPlanLimit("", { allowZero: false, max: MAX_PROFESSIONALS_CAP })).toEqual({
      value: null,
    });
    expect(parseOptionalPlanLimit("  ", { allowZero: true, max: MAX_AI_MESSAGES_CAP })).toEqual({
      value: null,
    });
    expect(parseOptionalPlanLimit("3", { allowZero: false, max: MAX_PROFESSIONALS_CAP })).toEqual({
      value: 3,
    });
    expect(parseOptionalPlanLimit("0", { allowZero: false, max: MAX_PROFESSIONALS_CAP }).error).toBeTruthy();
    expect(parseOptionalPlanLimit("0", { allowZero: true, max: MAX_AI_MESSAGES_CAP })).toEqual({
      value: 0,
    });
    expect(parseOptionalPlanLimit("-5", { allowZero: true, max: MAX_AI_MESSAGES_CAP }).error).toBeTruthy();
    expect(parseOptionalPlanLimit("3.5", { allowZero: false, max: MAX_PROFESSIONALS_CAP }).error).toBeTruthy();
    expect(parseOptionalPlanLimit("9999", { allowZero: false, max: MAX_PROFESSIONALS_CAP }).error).toBeTruthy();
  });

  it("avalia limite de profissionais ativos permitindo edição e bloqueando novos ativos ao atingir o teto", () => {
    const unlimited = evaluateProfessionalLimit({
      activeCount: 20,
      maxProfessionals: null,
      planName: "Premium",
      willAddActive: true,
    });
    expect(unlimited.allowed).toBe(true);
    expect(unlimited.reached).toBe(false);

    const hasRoom = evaluateProfessionalLimit({
      activeCount: 2,
      maxProfessionals: 3,
      planName: "Essencial",
      willAddActive: true,
    });
    expect(hasRoom.allowed).toBe(true);
    expect(hasRoom.remaining).toBe(1);

    const blocked = evaluateProfessionalLimit({
      activeCount: 3,
      maxProfessionals: 3,
      planName: "Essencial",
      willAddActive: true,
    });
    expect(blocked.allowed).toBe(false);
    expect(blocked.reached).toBe(true);
    expect(blocked.message).toContain("Essencial");
    expect(blocked.message).toContain("3 profissionais ativos");

    const editingExisting = evaluateProfessionalLimit({
      activeCount: 3,
      maxProfessionals: 3,
      planName: "Essencial",
      willAddActive: false,
    });
    expect(editingExisting.allowed).toBe(true);
  });

  it("avalia franquia mensal de IA (ilimitado, 0 bloqueado, alerta >=80% e esgotado)", () => {
    expect(evaluateMonthlyAiQuota({ used: 500, limit: null, planName: "Premium" }).allowed).toBe(true);

    const zeroPlan = evaluateMonthlyAiQuota({ used: 0, limit: 0, planName: "Solo" });
    expect(zeroPlan.allowed).toBe(false);
    expect(zeroPlan.exhausted).toBe(true);
    expect(zeroPlan.message).toContain("Solo");

    const near = evaluateMonthlyAiQuota({ used: 120, limit: 150, planName: "Essencial" });
    expect(near.allowed).toBe(true);
    expect(near.nearLimit).toBe(true);
    expect(near.remaining).toBe(30);
    expect(near.percent).toBe(80);

    const exhausted = evaluateMonthlyAiQuota({ used: 150, limit: 150, planName: "Essencial" });
    expect(exhausted.allowed).toBe(false);
    expect(exhausted.exhausted).toBe(true);
    expect(exhausted.remaining).toBe(0);
    expect(exhausted.message).toContain("150");
  });

  it("calcula janela mensal correta inclusive na virada de dezembro para janeiro", () => {
    const dec = currentBillingMonthBounds(new Date("2026-12-25T15:00:00Z"));
    expect(dec.monthLabel).toBe("dez/2026");
    expect(dec.start.getTime()).toBeLessThan(dec.end.getTime());
    expect(dec.end.getUTCFullYear()).toBe(2027);
  });

  it("formata rótulos de limites para exibição", () => {
    expect(formatProfessionalsLimit(null)).toBe("Ilimitado");
    expect(formatProfessionalsLimit(1)).toBe("Até 1 profissional");
    expect(formatProfessionalsLimit(5)).toBe("Até 5 profissionais");
    expect(formatProfessionalsLimitShort(3)).toBe("Até 3 prof.");
    expect(formatAiMessagesLimit(null)).toBe("Ilimitado");
    expect(formatAiMessagesLimit(0)).toBe("IA bloqueada (0/mês)");
    expect(formatAiMessagesLimit(150)).toContain("150");
  });
});
