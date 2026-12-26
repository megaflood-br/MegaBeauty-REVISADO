import { describe, expect, it } from "vitest";
import {
  buildReviewsDashboardAnalytics,
  DEFAULT_REVIEW_SETTINGS,
  extractComandaReviewProfessionals,
  normalizeSafeExternalUrl,
  parseReviewSettings,
  previousDateRange,
  renderReviewWhatsAppMessage,
  shouldOfferGoogleReview,
} from "@/lib/reviews";

describe("reviews module domain logic", () => {
  it("offers Google review strictly for positive ratings meeting minimum threshold", () => {
    const settings = {
      ...DEFAULT_REVIEW_SETTINGS,
      googleEnabled: true,
      googleReviewUrl: "https://g.page/r/example-salon/review",
      googleMinRating: 4 as const,
    };

    expect(shouldOfferGoogleReview([5], settings)).toBe(true);
    expect(shouldOfferGoogleReview([4, 5], settings)).toBe(true);
    // Mixed positive + negative visit must NOT offer Google review
    expect(shouldOfferGoogleReview([5, 2], settings)).toBe(false);
    expect(shouldOfferGoogleReview([3], settings)).toBe(false);
    expect(shouldOfferGoogleReview([], settings)).toBe(false);

    // 5-star-only mode rejects 4-star ratings
    expect(shouldOfferGoogleReview([4], { ...settings, googleMinRating: 5 })).toBe(false);
    expect(shouldOfferGoogleReview([5], { ...settings, googleMinRating: 5 })).toBe(true);

    // Disabled or empty/unsafe URL never offers Google
    expect(shouldOfferGoogleReview([5], { ...settings, googleEnabled: false })).toBe(false);
    expect(shouldOfferGoogleReview([5], { ...settings, googleReviewUrl: "" })).toBe(false);
    expect(
      shouldOfferGoogleReview([5], { ...settings, googleReviewUrl: "javascript:alert(1)" }),
    ).toBe(false);
  });

  it("validates external Google URLs and blocks unsafe schemes", () => {
    expect(normalizeSafeExternalUrl("https://g.page/r/abc123/review")).toBe(
      "https://g.page/r/abc123/review",
    );
    expect(normalizeSafeExternalUrl("g.page/r/abc123/review")).toBe(
      "https://g.page/r/abc123/review",
    );
    expect(normalizeSafeExternalUrl("javascript:alert(1)")).toBe("");
    expect(normalizeSafeExternalUrl("data:text/html,<script>alert(1)</script>")).toBe("");
    expect(normalizeSafeExternalUrl("not a url")).toBe("");
  });

  it("renders WhatsApp review message with first name and always includes evaluation link", () => {
    const msg = renderReviewWhatsAppMessage(DEFAULT_REVIEW_SETTINGS.whatsappTemplate, {
      nome: "Janaina Souza",
      salao: "Renove Estética",
      profissional: "Daisy",
      link: "https://salon.example/avaliar/tok1234567890",
    });
    expect(msg).toContain("Oi Janaina!");
    expect(msg).toContain("Renove Estética");
    expect(msg).toContain("com Daisy");
    expect(msg).toContain("https://salon.example/avaliar/tok1234567890");

    // Even if user removed {{link}} from template, link is still appended
    const withoutVar = renderReviewWhatsAppMessage("Oi {{nome}}, avalie seu atendimento!", {
      nome: "Ana",
      salao: "Renove",
      link: "https://salon.example/avaliar/tok1234567890",
    });
    expect(withoutVar).toContain("https://salon.example/avaliar/tok1234567890");
  });

  it("extracts unique professionals and services from comanda items", () => {
    const profA = { id: "p1", name: "Aline Alves", nickname: "Aline", specialty: "Cabelo", imageUrl: null };
    const profB = { id: "p2", name: "Daisy Laucyd", nickname: "Daisy", specialty: "Estética", imageUrl: null };

    const list = extractComandaReviewProfessionals({
      professional: profA,
      items: [
        { type: "SERVICE", description: "Corte", professional: profA },
        { type: "SERVICE", description: "Escova", professional: profA },
        { type: "SERVICE", description: "Design de Sobrancelha", professional: profB },
        { type: "PRODUCT", description: "Shampoo", professional: null },
      ],
    });

    expect(list).toHaveLength(2);
    expect(list[0].professionalId).toBe("p1");
    expect(list[0].services).toEqual(["Corte", "Escova"]);
    expect(list[1].professionalId).toBe("p2");
    expect(list[1].services).toEqual(["Design de Sobrancelha"]);
  });

  it("computes equal-length previous range and dashboard analytics accurately", () => {
    expect(previousDateRange("2026-12-01", "2026-12-10")).toEqual({
      from: "2026-11-21",
      to: "2026-11-30",
    });

    const analytics = buildReviewsDashboardAnalytics({
      professionals: [
        { id: "p1", name: "Aline Alves", nickname: "Aline", specialty: "Cabelo", imageUrl: null, active: true },
        { id: "p2", name: "Bianca Silva", nickname: "Bianca", specialty: "Unhas", imageUrl: null, active: true },
      ],
      currentReviews: [
        { id: "r1", professionalId: "p1", rating: 5, googleOffered: true, googleClickedAt: "2026-12-20T12:00:00Z", followUpStatus: "NONE" },
        { id: "r2", professionalId: "p1", rating: 4, googleOffered: true, googleClickedAt: null, followUpStatus: "NONE" },
        { id: "r3", professionalId: "p2", rating: 3, googleOffered: false, googleClickedAt: null, followUpStatus: "PENDING" },
      ],
      previousReviews: [
        { id: "pr1", professionalId: "p1", rating: 4, googleOffered: true, googleClickedAt: null, followUpStatus: "NONE" },
      ],
      currentInvites: [
        { id: "i1", status: "SUBMITTED", googleOffered: true, googleClickedAt: "2026-12-20T12:00:00Z" },
        { id: "i2", status: "SUBMITTED", googleOffered: false, googleClickedAt: null },
        { id: "i3", status: "SENT", googleOffered: false, googleClickedAt: null },
        { id: "i4", status: "SENT", googleOffered: false, googleClickedAt: null },
      ],
      previousInvites: [
        { id: "pi1", status: "SUBMITTED", googleOffered: true, googleClickedAt: null },
        { id: "pi2", status: "SENT", googleOffered: false, googleClickedAt: null },
        { id: "pi3", status: "SENT", googleOffered: false, googleClickedAt: null },
        { id: "pi4", status: "SENT", googleOffered: false, googleClickedAt: null },
      ],
    });

    expect(analytics.currentAvg).toBe(4);
    expect(analytics.totalReviews).toBe(3);
    expect(analytics.responseRatePct).toBe(50);
    expect(analytics.responseRateDeltaPct).toBe(25);
    expect(analytics.googleOfferedCount).toBe(1);
    expect(analytics.googleClickedCount).toBe(1);
    expect(analytics.googleConversionPct).toBe(100);
    expect(analytics.pendingFollowUpCount).toBe(1);
    expect(analytics.professionals[0].currentAvg).toBe(4.5);
    expect(analytics.professionals[0].previousAvg).toBe(4);
    expect(analytics.professionals[1].currentAvg).toBe(3);
  });

  it("falls back safely when parsing malformed review settings JSON", () => {
    const parsed = parseReviewSettings("{invalid json");
    expect(parsed.title).toBe(DEFAULT_REVIEW_SETTINGS.title);
    expect(parsed.googleMinRating).toBe(4);
    expect(parsed.autoSendOnClose).toBe(true);
  });
});
