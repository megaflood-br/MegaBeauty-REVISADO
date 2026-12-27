import { describe, expect, it } from "vitest";
import {
  groupAppointmentItemsByProfessional,
  partitionProfessionalGroupsForEdit,
  projectAppointmentsForBoard,
  resolveBusyWindowForProfessional,
} from "@/lib/appointments";

function utc(hhmm: string): Date {
  return new Date(`2026-12-01T${hhmm}:00.000Z`);
}

describe("multi-professional appointment grouping & board projection", () => {
  it("splits 2 services assigned to different professionals into separate professional groups with exact time windows", () => {
    const groups = groupAppointmentItemsByProfessional([
      {
        serviceId: "svc-nails",
        professionalId: "pro-kelly",
        start: utc("14:30"),
        end: utc("16:30"),
      },
      {
        serviceId: "svc-hair",
        professionalId: "pro-bianca",
        start: utc("16:30"),
        end: utc("17:30"),
      },
    ]);

    expect(groups).toHaveLength(2);
    expect(groups[0]).toMatchObject({
      professionalId: "pro-kelly",
      startAt: utc("14:30"),
      endAt: utc("16:30"),
    });
    expect(groups[0].items.map((i) => i.serviceId)).toEqual(["svc-nails"]);

    expect(groups[1]).toMatchObject({
      professionalId: "pro-bianca",
      startAt: utc("16:30"),
      endAt: utc("17:30"),
    });
    expect(groups[1].items.map((i) => i.serviceId)).toEqual(["svc-hair"]);
  });

  it("keeps multiple services for the same professional in a single group", () => {
    const groups = groupAppointmentItemsByProfessional([
      { serviceId: "svc-1", professionalId: "pro-kelly", start: utc("14:30"), end: utc("15:30") },
      { serviceId: "svc-2", professionalId: "pro-kelly", start: utc("15:30"), end: utc("16:15") },
    ]);

    expect(groups).toHaveLength(1);
    expect(groups[0].professionalId).toBe("pro-kelly");
    expect(groups[0].startAt).toEqual(utc("14:30"));
    expect(groups[0].endAt).toEqual(utc("16:15"));
    expect(groups[0].items).toHaveLength(2);
  });

  it("merges interleaved items of the same professional while preserving first-appearance order", () => {
    const groups = groupAppointmentItemsByProfessional([
      { serviceId: "svc-1", professionalId: "pro-kelly", start: utc("15:00"), end: utc("16:00") },
      { serviceId: "svc-2", professionalId: "pro-bianca", start: utc("16:30"), end: utc("17:30") },
      { serviceId: "svc-3", professionalId: "pro-kelly", start: utc("14:00"), end: utc("15:00") },
    ]);

    expect(groups.map((g) => g.professionalId)).toEqual(["pro-kelly", "pro-bianca"]);
    expect(groups[0].startAt).toEqual(utc("14:00"));
    expect(groups[0].endAt).toEqual(utc("16:00"));
    expect(groups[0].items.map((i) => i.serviceId)).toEqual(["svc-1", "svc-3"]);
  });

  it("preserves the existing appointment's professional as primary when editing and adding another professional", () => {
    const groups = [
      { professionalId: "pro-bianca", items: ["hair"] },
      { professionalId: "pro-kelly", items: ["nails"] },
      { professionalId: "pro-kedma", items: ["feet"] },
    ];

    const partitioned = partitionProfessionalGroupsForEdit(groups, "pro-kelly");
    expect(partitioned.primary.professionalId).toBe("pro-kelly");
    expect(partitioned.additional.map((g) => g.professionalId)).toEqual(["pro-bianca", "pro-kedma"]);
  });

  it("promotes the first group to primary if the original professional was removed during edit", () => {
    const groups = [
      { professionalId: "pro-bianca", items: ["hair"] },
      { professionalId: "pro-kedma", items: ["feet"] },
    ];

    const partitioned = partitionProfessionalGroupsForEdit(groups, "pro-kelly");
    expect(partitioned.primary.professionalId).toBe("pro-bianca");
    expect(partitioned.additional.map((g) => g.professionalId)).toEqual(["pro-kedma"]);
  });

  it("expands legacy single-row multi-professional appointments on the agenda board into per-professional blocks", () => {
    const legacyAppt = {
      id: "appt-legacy",
      professionalId: "pro-kelly",
      startAt: utc("14:30").toISOString(),
      endAt: utc("17:30").toISOString(),
      items: [
        {
          serviceId: "svc-nails",
          professionalId: "pro-kelly",
          startAt: utc("14:30").toISOString(),
          durationMin: 120,
          service: { name: "Alongamento de Unhas" },
        },
        {
          serviceId: "svc-hair",
          professionalId: "pro-bianca",
          startAt: utc("16:30").toISOString(),
          durationMin: 60,
          service: { name: "Alinhamento Capilar" },
        },
      ],
    };

    const projected = projectAppointmentsForBoard([legacyAppt]);
    expect(projected).toHaveLength(2);

    expect(projected[0]).toMatchObject({
      key: "appt-legacy:pro-kelly",
      professionalId: "pro-kelly",
      startAt: utc("14:30").toISOString(),
      endAt: utc("16:30").toISOString(),
    });
    expect(projected[0].items.map((i) => i.service.name)).toEqual(["Alongamento de Unhas"]);

    expect(projected[1]).toMatchObject({
      key: "appt-legacy:pro-bianca",
      professionalId: "pro-bianca",
      startAt: utc("16:30").toISOString(),
      endAt: utc("17:30").toISOString(),
    });
    expect(projected[1].items.map((i) => i.service.name)).toEqual(["Alinhamento Capilar"]);
  });

  it("passes normal single-professional appointments through untouched on the board", () => {
    const normalAppt = {
      id: "appt-normal",
      professionalId: "pro-kelly",
      startAt: utc("14:30").toISOString(),
      endAt: utc("16:30").toISOString(),
      items: [
        {
          serviceId: "svc-nails",
          professionalId: "pro-kelly",
          startAt: utc("14:30").toISOString(),
          durationMin: 120,
          service: { name: "Alongamento de Unhas" },
        },
      ],
    };

    const projected = projectAppointmentsForBoard([normalAppt]);
    expect(projected).toHaveLength(1);
    expect(projected[0].key).toBe("appt-normal");
    expect(projected[0].professionalId).toBe("pro-kelly");
  });

  it("slices legacy mixed-professional busy windows accurately per professional", () => {
    const legacyRow = {
      id: "appt-legacy",
      professionalId: "pro-kelly",
      startAt: utc("14:30"),
      endAt: utc("17:30"),
      client: { name: "Mari" },
      items: [
        {
          professionalId: "pro-kelly",
          startAt: utc("14:30"),
          durationMin: 120,
          service: { name: "Alongamento" },
        },
        {
          professionalId: "pro-bianca",
          startAt: utc("16:30"),
          durationMin: 60,
          service: { name: "Alinhamento" },
        },
      ],
    };

    expect(resolveBusyWindowForProfessional(legacyRow, "pro-kelly")).toEqual({
      startAt: utc("14:30"),
      endAt: utc("16:30"),
      serviceNames: ["Alongamento"],
    });
    expect(resolveBusyWindowForProfessional(legacyRow, "pro-bianca")).toEqual({
      startAt: utc("16:30"),
      endAt: utc("17:30"),
      serviceNames: ["Alinhamento"],
    });
    expect(resolveBusyWindowForProfessional(legacyRow, "pro-kedma")).toBeNull();
  });
});
