import { describe, expect, it } from "vitest";
import {
  CHECKLIST_STARTER_TEMPLATES,
  checklistPeriodKey,
  checklistPeriodLabel,
  computeChecklistProgress,
  isoWeekKey,
  normalizeChecklistCategory,
  normalizeChecklistFrequency,
} from "@/lib/checklists";
import {
  canAccess,
  canViewAllChecklists,
  PERMISSION_MODULES,
  resolveAccess,
} from "@/lib/permissions";
import {
  defaultPlatformModules,
  parsePlatformModules,
  PLATFORM_MODULES,
} from "@/lib/platform-modules";

describe("checklists domain helpers", () => {
  it("normalizes frequencies and categories safely", () => {
    expect(normalizeChecklistFrequency("weekly")).toBe("WEEKLY");
    expect(normalizeChecklistFrequency("MONTHLY")).toBe("MONTHLY");
    expect(normalizeChecklistFrequency("once")).toBe("ONCE");
    expect(normalizeChecklistFrequency("unknown")).toBe("DAILY");
    expect(normalizeChecklistFrequency(null)).toBe("DAILY");

    expect(normalizeChecklistCategory("abertura")).toBe("ABERTURA");
    expect(normalizeChecklistCategory("HIGIENE")).toBe("HIGIENE");
    expect(normalizeChecklistCategory("atendimento")).toBe("ATENDIMENTO");
    expect(normalizeChecklistCategory("fechamento")).toBe("FECHAMENTO");
    expect(normalizeChecklistCategory("other")).toBe("ROTINA");
    expect(normalizeChecklistCategory(undefined)).toBe("ROTINA");
  });

  it("computes period keys and labels for daily, weekly, monthly, and once recurrences", () => {
    expect(checklistPeriodKey("DAILY", "2026-04-15")).toBe("2026-04-15");
    expect(checklistPeriodLabel("DAILY", "2026-04-15")).toBe("15/04");

    expect(isoWeekKey("2026-04-15")).toBe("2026-W16");
    expect(checklistPeriodKey("WEEKLY", "2026-04-15")).toBe("2026-W16");
    expect(checklistPeriodLabel("WEEKLY", "2026-04-15")).toBe("Semana 16");

    expect(checklistPeriodKey("MONTHLY", "2026-04-15")).toBe("2026-04");
    expect(checklistPeriodLabel("MONTHLY", "2026-04-15")).toBe("Mês 04/2026");

    expect(checklistPeriodKey("ONCE", "2026-04-15")).toBe("ONCE");
    expect(checklistPeriodLabel("ONCE", "2026-04-15")).toBe("Execução única");
  });

  it("computes completion progress respecting required vs optional items", () => {
    const items = [
      { id: "a", required: true },
      { id: "b", required: true },
      { id: "c", required: false },
    ];

    const empty = computeChecklistProgress(items, new Set());
    expect(empty).toEqual({
      done: 0,
      total: 3,
      requiredDone: 0,
      requiredTotal: 2,
      pct: 0,
      isComplete: false,
    });

    // All required items done => complete even if optional item is unchecked
    const requiredOnly = computeChecklistProgress(items, new Set(["a", "b"]));
    expect(requiredOnly).toEqual({
      done: 2,
      total: 3,
      requiredDone: 2,
      requiredTotal: 2,
      pct: 67,
      isComplete: true,
    });

    // Only optional item + 1 required => incomplete
    const partial = computeChecklistProgress(items, new Set(["a", "c"]));
    expect(partial.isComplete).toBe(false);
    expect(partial.requiredDone).toBe(1);

    // Optional-only checklist requires all items checked
    const optionalOnly = computeChecklistProgress(
      [
        { id: "x", required: false },
        { id: "y", required: false },
      ],
      new Set(["x"]),
    );
    expect(optionalOnly.isComplete).toBe(false);
  });

  it("provides valid starter templates", () => {
    expect(CHECKLIST_STARTER_TEMPLATES.length).toBeGreaterThanOrEqual(3);
    for (const tpl of CHECKLIST_STARTER_TEMPLATES) {
      expect(tpl.title.trim().length).toBeGreaterThan(0);
      expect(tpl.items.length).toBeGreaterThanOrEqual(3);
    }
  });

  it("configures RBAC and platform module toggle for checklists", () => {
    expect(PERMISSION_MODULES.some((m) => m.id === "checklists")).toBe(true);
    expect(PLATFORM_MODULES.some((m) => m.key === "checklists")).toBe(true);
    expect(defaultPlatformModules().checklists).toBe(true);
    expect(parsePlatformModules(JSON.stringify({ checklists: false })).checklists).toBe(false);

    const ownerAccess = resolveAccess({ role: "OWNER" });
    const receptionistAccess = resolveAccess({ role: "RECEPTIONIST" });
    const professionalAccess = resolveAccess({ role: "PROFESSIONAL", professionalId: "prof-1" });

    expect(canAccess(ownerAccess, "checklists")).toBe(true);
    expect(canViewAllChecklists(ownerAccess)).toBe(true);
    expect(canAccess(receptionistAccess, "checklists")).toBe(true);
    expect(canViewAllChecklists(receptionistAccess)).toBe(true);
    expect(canAccess(professionalAccess, "checklists")).toBe(true);
    expect(canViewAllChecklists(professionalAccess)).toBe(false);
  });
});
