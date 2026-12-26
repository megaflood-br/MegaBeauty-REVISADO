import { describe, expect, it } from "vitest";
import {
  allocatePayments,
  formatComandaPaymentsSummary,
  pickNextPaymentMethodKey,
  resolveComandaClosingDate,
  resolveEffectiveComandaOccurredAt,
  splitEvenlyCents,
  summarizeSplitPayments,
} from "@/lib/comandas";
import { calendarDate, zonedDateTime } from "@/lib/dates";
import { formatBRL } from "@/lib/money";

describe("comanda split payments", () => {
  it("validates a 50/50 cash + Pix split covering the full total", () => {
    const summary = summarizeSplitPayments(10000, [5000, 5000]);
    expect(summary).toEqual({
      totalCents: 10000,
      paidCents: 10000,
      remainingCents: 0,
      changeCents: 0,
      isCovered: true,
      hasValidRows: true,
    });

    const allocated = allocatePayments(10000, [
      { method: "CASH", amountCents: 5000 },
      { method: "PIX", amountCents: 5000 },
    ]);
    expect(allocated.map((p) => p.appliedCents)).toEqual([5000, 5000]);
  });

  it("reports shortfall and blocks coverage when split sum is below total or has zero rows", () => {
    const short = summarizeSplitPayments(10000, [5000, 3000]);
    expect(short.remainingCents).toBe(2000);
    expect(short.isCovered).toBe(false);

    const withZero = summarizeSplitPayments(10000, [10000, 0]);
    expect(withZero.hasValidRows).toBe(false);
    expect(withZero.isCovered).toBe(false);
  });

  it("calculates change and caps ledger allocation when overpayment occurs", () => {
    const summary = summarizeSplitPayments(10000, [5000, 6000]);
    expect(summary.changeCents).toBe(1000);
    expect(summary.remainingCents).toBe(0);
    expect(summary.isCovered).toBe(true);

    const allocated = allocatePayments(10000, [
      { method: "PIX", amountCents: 5000 },
      { method: "CASH", amountCents: 6000 },
    ]);
    expect(allocated.map((p) => p.appliedCents)).toEqual([5000, 5000]);
  });

  it("splits odd cent amounts cleanly without losing pennies", () => {
    expect(splitEvenlyCents(10000, 2)).toEqual([5000, 5000]);
    expect(splitEvenlyCents(10001, 2)).toEqual([5001, 5000]);
    expect(splitEvenlyCents(10000, 3)).toEqual([3334, 3333, 3333]);
  });

  it("picks the next unused payment method and formats breakdown summaries", () => {
    const options = [
      { key: "cash", label: "Dinheiro" },
      { key: "pix", label: "Pix" },
      { key: "credit", label: "Crédito" },
    ];
    expect(pickNextPaymentMethodKey(options, ["cash"])?.key).toBe("pix");
    expect(pickNextPaymentMethodKey(options, ["cash", "pix"])?.key).toBe("credit");
    expect(pickNextPaymentMethodKey(options, ["cash", "pix", "credit"])?.key).toBe("cash");

    expect(
      formatComandaPaymentsSummary(
        [{ label: "Pix", amountCents: 10000 }],
        formatBRL,
      ),
    ).toBe("Pix");
    expect(
      formatComandaPaymentsSummary(
        [
          { label: "Dinheiro", amountCents: 5000 },
          { label: "Pix", amountCents: 5000 },
        ],
        formatBRL,
      ),
    ).toBe("Dinheiro (R$\u00A050,00) + Pix (R$\u00A050,00)");
  });
});

describe("retroactive comanda closing date", () => {
  const fixedNow = zonedDateTime("2026-12-26", "15:30");

  it("uses exact current timestamp when omitted or matching today", () => {
    const empty = resolveComandaClosingDate("", fixedNow);
    expect(empty.ok).toBe(true);
    if (empty.ok) {
      expect(empty.closedAt.getTime()).toBe(fixedNow.getTime());
      expect(empty.isRetroactive).toBe(false);
    }

    const today = resolveComandaClosingDate("2026-12-26", fixedNow);
    expect(today.ok).toBe(true);
    if (today.ok) {
      expect(today.closedAt.getTime()).toBe(fixedNow.getTime());
      expect(today.isRetroactive).toBe(false);
    }
  });

  it("resolves retroactive dates and keeps occurredAt <= closedAt", () => {
    const retro = resolveComandaClosingDate("2026-12-10", fixedNow);
    expect(retro.ok).toBe(true);
    if (retro.ok) {
      expect(retro.isRetroactive).toBe(true);
      expect(calendarDate(retro.closedAt)).toBe("2026-12-10");

      const createdToday = zonedDateTime("2026-12-26", "10:00");
      expect(calendarDate(resolveEffectiveComandaOccurredAt(createdToday, retro.closedAt))).toBe("2026-12-10");

      const createdEarlier = zonedDateTime("2026-12-08", "10:00");
      expect(calendarDate(resolveEffectiveComandaOccurredAt(createdEarlier, retro.closedAt))).toBe("2026-12-08");
    }
  });

  it("rejects malformed or non-existent calendar dates", () => {
    expect(resolveComandaClosingDate("10/12/2026", fixedNow).ok).toBe(false);
    expect(resolveComandaClosingDate("2026-02-31", fixedNow).ok).toBe(false);
    expect(resolveComandaClosingDate("1999-01-01", fixedNow).ok).toBe(false);
  });
});
