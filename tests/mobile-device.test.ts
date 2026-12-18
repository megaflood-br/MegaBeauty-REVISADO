import { describe, expect, it } from "vitest";
import { isMobilePhoneHeaders, isMobilePhoneUserAgent } from "@/lib/mobile-device";
import { mobileAppUrlForPanelPath } from "@/lib/mobile-app";

describe("detecção de celular para a versão App (/app)", () => {
  it("bloqueia navegadores de PC (Windows, macOS, Linux)", () => {
    expect(
      isMobilePhoneUserAgent(
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
        "?0",
      ),
    ).toBe(false);
    expect(
      isMobilePhoneUserAgent(
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15",
      ),
    ).toBe(false);
    expect(
      isMobilePhoneUserAgent(
        "Mozilla/5.0 (X11; Linux x86_64; rv:127.0) Gecko/20100101 Firefox/127.0",
      ),
    ).toBe(false);
    expect(isMobilePhoneUserAgent("")).toBe(false);
  });

  it("bloqueia tablets (iPad e Android Tablet)", () => {
    expect(
      isMobilePhoneUserAgent(
        "Mozilla/5.0 (iPad; CPU OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
      ),
    ).toBe(false);
    expect(
      isMobilePhoneUserAgent(
        "Mozilla/5.0 (Linux; Android 14; SM-X910) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
        "?0",
      ),
    ).toBe(false);
  });

  it("permite smartphones (iPhone, Android Mobile e client hint ?1)", () => {
    expect(
      isMobilePhoneUserAgent(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
      ),
    ).toBe(true);
    expect(
      isMobilePhoneUserAgent(
        "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36",
        "?1",
      ),
    ).toBe(true);

    const mobileHeaders = new Headers({
      "user-agent":
        "Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36",
      "sec-ch-ua-mobile": "?1",
    });
    const desktopHeaders = new Headers({
      "user-agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
      "sec-ch-ua-mobile": "?0",
    });

    expect(isMobilePhoneHeaders(mobileHeaders)).toBe(true);
    expect(isMobilePhoneHeaders(desktopHeaders)).toBe(false);
  });

  it("redireciona rotas do painel PC para a aba/módulo correspondente no App", () => {
    expect(mobileAppUrlForPanelPath("/dashboard")).toBe("/app");
    expect(mobileAppUrlForPanelPath("/agenda")).toBe("/app?tab=agenda");
    expect(mobileAppUrlForPanelPath("/comandas/abc123")).toBe("/app?tab=comandas");
    expect(mobileAppUrlForPanelPath("/atendimento")).toBe("/app?tab=chat");
    expect(mobileAppUrlForPanelPath("/equipe")).toBe("/app?module=equipe");
    expect(mobileAppUrlForPanelPath("/financeiro")).toBe("/app?module=financeiro");
    expect(mobileAppUrlForPanelPath("/clientes")).toBe("/app");
  });
});
