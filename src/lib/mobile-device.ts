const PHONE_UA_RE =
  /\b(iPhone|iPod|Windows Phone|IEMobile|Opera Mini|BlackBerry|BB10|webOS|Mobile Safari)\b/i;

const TABLET_UA_RE = /\b(iPad|Tablet|PlayBook|Silk)\b/i;

export function isMobilePhoneUserAgent(
  userAgent?: string | null,
  secChUaMobile?: string | null,
): boolean {
  const chMobile = (secChUaMobile ?? "").trim();
  const ua = String(userAgent ?? "");

  if (TABLET_UA_RE.test(ua)) {
    return false;
  }

  if (chMobile === "?1") {
    return true;
  }

  if (PHONE_UA_RE.test(ua)) {
    return true;
  }

  if (/Android/i.test(ua) && /\bMobile\b/i.test(ua)) {
    return true;
  }

  return false;
}

export function isMobilePhoneHeaders(headers: {
  get(name: string): string | null;
}): boolean {
  return isMobilePhoneUserAgent(
    headers.get("user-agent"),
    headers.get("sec-ch-ua-mobile"),
  );
}

export function isMobilePhoneBrowser(): boolean {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return false;
  }

  const uaData = (navigator as Navigator & { userAgentData?: { mobile?: boolean } }).userAgentData;
  const chMobile =
    typeof uaData?.mobile === "boolean" ? (uaData.mobile ? "?1" : "?0") : null;

  const matchesPhoneUa = isMobilePhoneUserAgent(navigator.userAgent, chMobile);
  if (!matchesPhoneUa) {
    return false;
  }

  // Guard against desktop browsers spoofing a mobile UA on wide desktop monitors
  const hasFinePointerOnly =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(pointer: fine)").matches &&
    !window.matchMedia("(pointer: coarse)").matches;
  if (hasFinePointerOnly && window.innerWidth >= 1024) {
    return false;
  }

  return true;
}
