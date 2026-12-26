import { describe, expect, it } from "vitest";
import {
  buildAgendaFilterCategories,
  countActiveAgendaFilters,
  createDefaultAgendaFilterState,
  isAppointmentVisibleForStatuses,
  sanitizeStoredAgendaFilterState,
  toggleAgendaCategoryFilter,
  toggleAgendaProfessionalFilter,
  toggleAgendaStatusFilter,
} from "@/lib/agenda-filters";

const PROS = [
  { id: "p1", name: "Kedma Holanda", specialty: "Manicure", serviceIds: ["s-maos"] },
  { id: "p2", name: "Aline Alves", specialty: "Manicure", serviceIds: ["s-maos", "s-pes"] },
  { id: "p3", name: "Mateus Preto", specialty: "Cabelo", serviceIds: ["s-cabelo"] },
  { id: "p4", name: "Sandy Alexandrino", specialty: "Depilação", serviceIds: [] },
];

const SERVICES = [
  { id: "s-maos", categoryId: "c-maos", categoryName: "Mãos", categorySortOrder: 1 },
  { id: "s-pes", categoryId: "c-pes", categoryName: "Pés", categorySortOrder: 2 },
  { id: "s-cabelo", categoryId: "c-cabelo", categoryName: "Cabelo", categorySortOrder: 3 },
];

describe("agenda-filters", () => {
  it("groups professionals by linked service categories with accurate counts", () => {
    const categories = buildAgendaFilterCategories(PROS, SERVICES);
    expect(categories).toEqual([
      { id: "c-maos", name: "Mãos", professionalIds: ["p1", "p2"] },
      { id: "c-pes", name: "Pés", professionalIds: ["p2"] },
      { id: "c-cabelo", name: "Cabelo", professionalIds: ["p3"] },
    ]);
  });

  it("falls back to professional specialties when no service categories are linked", () => {
    const categories = buildAgendaFilterCategories(
      [
        { id: "p1", name: "Ana", specialty: "Manicure", serviceIds: [] },
        { id: "p2", name: "Bia", specialty: "Manicure", serviceIds: [] },
        { id: "p3", name: "Cris", specialty: "Cabelo", serviceIds: [] },
      ],
      [],
    );
    expect(categories).toEqual([
      { id: "specialty:cabelo", name: "Cabelo", professionalIds: ["p3"] },
      { id: "specialty:manicure", name: "Manicure", professionalIds: ["p1", "p2"] },
    ]);
  });

  it("syncs selected professionals when toggling categories and restores all when cleared", () => {
    const categories = buildAgendaFilterCategories(PROS, SERVICES);
    const allIds = PROS.map((p) => p.id);
    const initial = createDefaultAgendaFilterState(PROS);

    const onlyMaos = toggleAgendaCategoryFilter(initial, "c-maos", categories, allIds);
    expect(onlyMaos.selectedCategoryIds).toEqual(["c-maos"]);
    expect(onlyMaos.selectedProfessionalIds).toEqual(["p1", "p2"]);
    expect(countActiveAgendaFilters(onlyMaos, allIds)).toBe(1);

    const maosAndCabelo = toggleAgendaCategoryFilter(onlyMaos, "c-cabelo", categories, allIds);
    expect(maosAndCabelo.selectedProfessionalIds).toEqual(["p1", "p2", "p3"]);

    const backToMaos = toggleAgendaCategoryFilter(maosAndCabelo, "c-cabelo", categories, allIds);
    expect(backToMaos.selectedProfessionalIds).toEqual(["p1", "p2"]);

    const cleared = toggleAgendaCategoryFilter(backToMaos, "c-maos", categories, allIds);
    expect(cleared.selectedCategoryIds).toEqual([]);
    expect(cleared.selectedProfessionalIds).toEqual(allIds);
    expect(countActiveAgendaFilters(cleared, allIds)).toBe(0);
  });

  it("toggles individual professionals and statuses cleanly", () => {
    const allIds = PROS.map((p) => p.id);
    const initial = createDefaultAgendaFilterState(PROS);

    const withoutMateus = toggleAgendaProfessionalFilter(initial, "p3", allIds);
    expect(withoutMateus.selectedProfessionalIds).toEqual(["p1", "p2", "p4"]);
    expect(countActiveAgendaFilters(withoutMateus, allIds)).toBe(1);

    const withoutCancelled = toggleAgendaStatusFilter(withoutMateus, "CANCELLED");
    expect(isAppointmentVisibleForStatuses("CANCELLED", withoutCancelled.selectedStatuses)).toBe(false);
    expect(isAppointmentVisibleForStatuses("NO_SHOW", withoutCancelled.selectedStatuses)).toBe(false);
    expect(isAppointmentVisibleForStatuses("CONFIRMED", withoutCancelled.selectedStatuses)).toBe(true);
    expect(isAppointmentVisibleForStatuses("AI_BOOKED", withoutCancelled.selectedStatuses)).toBe(true);
    expect(countActiveAgendaFilters(withoutCancelled, allIds)).toBe(2);
  });

  it("sanitizes stored filter state safely against deleted IDs and preserves empty selections", () => {
    const sanitized = sanitizeStoredAgendaFilterState(
      {
        selectedCategoryIds: ["c-maos", "deleted-cat"],
        selectedProfessionalIds: ["p1", "deleted-pro"],
        selectedStatuses: ["CONFIRMED", "BOGUS"],
      },
      ["p1", "p2", "p3"],
      ["c-maos", "c-pes"],
    );
    expect(sanitized).toEqual({
      selectedCategoryIds: ["c-maos"],
      selectedProfessionalIds: ["p1"],
      selectedStatuses: ["CONFIRMED"],
    });

    const explicitEmpty = sanitizeStoredAgendaFilterState(
      {
        selectedCategoryIds: [],
        selectedProfessionalIds: [],
        selectedStatuses: ["CONFIRMED"],
      },
      ["p1", "p2"],
      [],
    );
    expect(explicitEmpty.selectedProfessionalIds).toEqual([]);
  });
});
