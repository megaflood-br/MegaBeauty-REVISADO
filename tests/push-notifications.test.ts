import { describe, expect, it } from "vitest";
import {
  detectDeviceLabelFromUserAgent,
  sanitizePushTargetUrl,
  validateManualPushInput,
  validatePushSubscriptionPayload,
} from "@/lib/push-notifications";

describe("push notifications validation & helpers", () => {
  it("accepts a valid FCM/Android HTTPS push subscription", () => {
    const res = validatePushSubscriptionPayload({
      endpoint: "https://fcm.googleapis.com/fcm/send/c1234567890abcdef",
      keys: {
        p256dh: "BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM",
        auth: "tBHItJI5svbpez7KI4CCXg",
      },
      deviceLabel: "Android (Samsung)",
    });

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.deviceLabel).toBe("Android (Samsung)");
      expect(res.endpoint).toContain("fcm.googleapis.com");
    }
  });

  it("rejects non-HTTPS and private/localhost endpoints (SSRF protection)", () => {
    const validKeys = {
      p256dh: "BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM",
      auth: "tBHItJI5svbpez7KI4CCXg",
    };

    expect(
      validatePushSubscriptionPayload({
        endpoint: "http://fcm.googleapis.com/fcm/send/abc",
        keys: validKeys,
      }).ok,
    ).toBe(false);

    expect(
      validatePushSubscriptionPayload({
        endpoint: "https://127.0.0.1/push",
        keys: validKeys,
      }).ok,
    ).toBe(false);

    expect(
      validatePushSubscriptionPayload({
        endpoint: "https://169.254.169.254/latest/meta-data",
        keys: validKeys,
      }).ok,
    ).toBe(false);

    expect(
      validatePushSubscriptionPayload({
        endpoint: "https://192.168.1.10/push",
        keys: validKeys,
      }).ok,
    ).toBe(false);
  });

  it("sanitizes target URLs to safe internal routes only", () => {
    expect(sanitizePushTargetUrl("/agenda?date=2026-12-26")).toBe("/agenda?date=2026-12-26");
    expect(sanitizePushTargetUrl("https://evil.example/phish")).toBe("/avisos");
    expect(sanitizePushTargetUrl("//evil.example/phish")).toBe("/avisos");
    expect(sanitizePushTargetUrl("javascript:alert(1)")).toBe("/avisos");
  });

  it("validates manual notification payloads properly", () => {
    const okBroadcast = validateManualPushInput({
      title: "Reunião rápida",
      body: "Nos encontramos às 18h na recepção.",
      url: "/agenda",
      targetType: "ALL",
    });
    expect(okBroadcast).toEqual({
      ok: true,
      title: "Reunião rápida",
      body: "Nos encontramos às 18h na recepção.",
      url: "/agenda",
      targetType: "ALL",
      targetUserId: null,
    });

    expect(
      validateManualPushInput({
        title: "Aviso",
        body: "Mensagem",
        targetType: "USER",
        targetUserId: "",
      }).ok,
    ).toBe(false);

    expect(
      validateManualPushInput({
        title: "   ",
        body: "Mensagem",
        targetType: "ALL",
      }).ok,
    ).toBe(false);
  });

  it("detects friendly Android, iOS, and Desktop device labels from User-Agent", () => {
    expect(
      detectDeviceLabelFromUserAgent("Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36"),
    ).toBe("Android (Samsung)");
    expect(
      detectDeviceLabelFromUserAgent("Mozilla/5.0 (Linux; Android 13; Pixel 7) Chrome/120"),
    ).toBe("Celular Android");
    expect(
      detectDeviceLabelFromUserAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X)"),
    ).toBe("iPhone");
  });
});
