import { describe, expect, it } from "vitest";
import {
  buildQuickReplies,
  computeClientChatInsights,
  filterInboxConversations,
  formatCompactBRL,
  formatLastVisitRelative,
  isAutomaticMessageSource,
  resolveVipBadge,
} from "@/lib/inbox-insights";

describe("inbox-insights", () => {
  it("computes client packages, closed comandas, total spent, top services, and top professionals without double-counting linked appointments", () => {
    const now = new Date("2026-05-12T18:00:00-03:00");
    const profJo = { id: "p1", name: "Josiane Silva", nickname: "Jô" };
    const profBia = { id: "p2", name: "Beatriz Costa", nickname: null };

    const insights = computeClientChatInsights({
      client: { tags: "TOP Clientes, Cabelo", district: "Moema", city: "São Paulo" },
      now,
      packages: [
        { status: "ACTIVE", remaining: 2, expiresAt: null, items: [{ remainingQty: 3 }, { remainingQty: 1 }] },
        { status: "ACTIVE", remaining: 5, expiresAt: new Date("2025-01-01T00:00:00Z"), items: [{ remainingQty: 5 }] },
        { status: "COMPLETED", remaining: 0, expiresAt: null, items: [] },
        { status: "CANCELLED", remaining: 4, expiresAt: null, items: [{ remainingQty: 4 }] },
      ],
      comandas: [
        {
          id: "c1",
          status: "CLOSED",
          appointmentId: "a1",
          occurredAt: new Date("2026-05-12T14:00:00-03:00"),
          closedAt: new Date("2026-05-12T15:30:00-03:00"),
          createdAt: new Date("2026-05-12T14:00:00-03:00"),
          totalCents: 35000,
          professional: profJo,
          items: [
            { type: "SERVICE", description: "Escova", quantity: 1, service: { id: "s1", name: "Escova" }, professional: profJo },
            { type: "SERVICE", description: "Hidratação", quantity: 1, service: { id: "s2", name: "Hidratação" }, professional: profJo },
            { type: "PRODUCT", description: "Shampoo", quantity: 1, service: null, professional: profJo },
          ],
        },
        {
          id: "c2",
          status: "CLOSED",
          appointmentId: null,
          occurredAt: new Date("2026-05-01T10:00:00-03:00"),
          closedAt: new Date("2026-05-01T11:00:00-03:00"),
          createdAt: new Date("2026-05-01T10:00:00-03:00"),
          totalCents: 18000,
          professional: profBia,
          items: [
            { type: "SERVICE", description: "Escova", quantity: 2, service: { id: "s1", name: "Escova" }, professional: profBia },
          ],
        },
        {
          id: "c3",
          status: "OPEN",
          appointmentId: null,
          occurredAt: new Date("2026-05-12T16:00:00-03:00"),
          closedAt: null,
          createdAt: new Date("2026-05-12T16:00:00-03:00"),
          totalCents: 99900,
          professional: profBia,
          items: [
            { type: "SERVICE", description: "Coloração", quantity: 1, service: { id: "s3", name: "Coloração" }, professional: profBia },
          ],
        },
      ],
      appointments: [
        // Linked to c1 -> should NOT be double counted
        {
          id: "a1",
          startAt: new Date("2026-05-12T14:00:00-03:00"),
          status: "COMPLETED",
          professional: profJo,
          items: [{ service: { id: "s1", name: "Escova" }, professional: profJo }],
        },
        // Unlinked completed appointment -> SHOULD be counted
        {
          id: "a2",
          startAt: new Date("2026-04-20T11:00:00-03:00"),
          status: "COMPLETED",
          professional: profJo,
          items: [{ service: { id: "s4", name: "Mãos" }, professional: profJo }],
        },
        // Cancelled appointment -> ignored
        {
          id: "a3",
          startAt: new Date("2026-05-10T11:00:00-03:00"),
          status: "CANCELLED",
          professional: profBia,
          items: [{ service: { id: "s4", name: "Mãos" }, professional: profBia }],
        },
      ],
    });

    expect(insights.isTopClient).toBe(true);
    expect(insights.vipLabel).toBe("TOP Clientes");
    expect(insights.locationLabel).toBe("Moema");
    expect(insights.lastVisitLabel).toBe("hoje");
    expect(insights.packagesBought).toBe(3); // excludes CANCELLED
    expect(insights.packagesRemaining).toBe(4); // excludes expired & completed
    expect(insights.closedComandasCount).toBe(2);
    expect(insights.totalSpentCents).toBe(53000);
    expect(insights.topServices).toEqual([
      { name: "Escova", count: 3 },
      { name: "Hidratação", count: 1 },
      { name: "Mãos", count: 1 },
    ]);
    expect(insights.topProfessionals).toEqual([
      { name: "Jô", visits: 2 },
      { name: "Beatriz", visits: 1 },
    ]);
  });

  it("formats compact BRL cleanly and relative visit dates accurately", () => {
    expect(formatCompactBRL(987000).replace(/\u00a0/g, " ")).toBe("R$ 9.870");
    expect(formatCompactBRL(987050).replace(/\u00a0/g, " ")).toBe("R$ 9.870,50");

    const now = new Date("2026-05-12T18:00:00-03:00");
    expect(formatLastVisitRelative(null, now)).toBe("sem visitas");
    expect(formatLastVisitRelative(new Date("2026-05-12T09:00:00-03:00"), now)).toBe("hoje");
    expect(formatLastVisitRelative(new Date("2026-05-11T15:00:00-03:00"), now)).toBe("ontem");
    expect(formatLastVisitRelative(new Date("2026-05-07T15:00:00-03:00"), now)).toBe("há 5 dias");
    expect(formatLastVisitRelative(new Date("2026-03-04T15:00:00-03:00"), now)).toBe("04/03");
  });

  it("identifies VIP clients automatically by loyalty thresholds or explicit tags", () => {
    expect(resolveVipBadge("VIP Ouro", 0, 0)).toEqual({ isTopClient: true, vipLabel: "VIP Ouro" });
    expect(resolveVipBadge("", 6, 40000)).toEqual({ isTopClient: true, vipLabel: "TOP Clientes" });
    expect(resolveVipBadge("", 2, 200000)).toEqual({ isTopClient: true, vipLabel: "TOP Clientes" });
    expect(resolveVipBadge("Indicação", 2, 40000)).toEqual({ isTopClient: false, vipLabel: null });
  });

  it("filters conversations across Todas, Abertas, Não lidas, and search queries", () => {
    const items = [
      {
        id: "1",
        phone: "11999990001",
        unread: 0,
        clientName: "Marina Duarte",
        locationLabel: "Moema",
        vipLabel: "TOP Clientes",
        lastMessageBody: "Oi Marina! Foi um prazer",
        lastMessageDirection: "OUT",
      },
      {
        id: "2",
        phone: "11999990002",
        unread: 2,
        clientName: "Carla Menezes",
        locationLabel: "Jardins",
        vipLabel: null,
        lastMessageBody: "Tem horário amanhã cedo?",
        lastMessageDirection: "IN",
      },
      {
        id: "3",
        phone: "11999990003",
        unread: 0,
        clientName: "Renata Lins",
        locationLabel: "Moema",
        vipLabel: null,
        lastMessageBody: "Pode confirmar 15h?",
        lastMessageDirection: "IN",
      },
    ];

    expect(filterInboxConversations(items, "all", "").map((c) => c.id)).toEqual(["1", "2", "3"]);
    expect(filterInboxConversations(items, "open", "").map((c) => c.id)).toEqual(["2", "3"]);
    expect(filterInboxConversations(items, "unread", "").map((c) => c.id)).toEqual(["2"]);
    expect(filterInboxConversations(items, "all", "jardins").map((c) => c.id)).toEqual(["2"]);
    expect(filterInboxConversations(items, "all", "marina").map((c) => c.id)).toEqual(["1"]);
  });

  it("detects automatic outbound message sources and builds personalized slash quick replies", () => {
    expect(isAutomaticMessageSource("HUMAN")).toBe(false);
    expect(isAutomaticMessageSource(undefined)).toBe(false);
    expect(isAutomaticMessageSource("BOT")).toBe(true);
    expect(isAutomaticMessageSource("AUTOMATION")).toBe(true);

    const replies = buildQuickReplies({
      salonName: "Studio Aurora",
      salonAddress: "Rua Normandia, 100 — Moema",
      openTime: "09:00",
      closeTime: "19:00",
      bookingUrl: "https://app.studioaurora.com/agendar/aurora",
      clientName: "Marina Duarte",
    });

    expect(replies.length).toBeGreaterThanOrEqual(5);
    expect(replies[0].command).toBe("/horario");
    expect(replies[0].text).toContain("Oi Marina!");
    expect(replies[0].text).toContain("19:00");
    expect(replies.find((r) => r.command === "/agendar")?.text).toContain("agendar/aurora");
  });
});
