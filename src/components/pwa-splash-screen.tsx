"use client";

import { useEffect, useState } from "react";
import type { PwaSplashTheme } from "@/lib/pwa-manifest";
import { cn } from "@/lib/utils";

const SPLASH_SESSION_KEY = "pwa_splash_shown_v1";

export type PwaSplashProps = {
  enabled: boolean;
  theme: PwaSplashTheme;
  brandName: string;
  tagline?: string;
  iconUrl: string;
  primaryColor: string;
  preview?: boolean;
  onFinish?: () => void;
};

function shouldShowOnLaunch(): boolean {
  if (typeof window === "undefined") return false;
  try {
    if (window.sessionStorage.getItem(SPLASH_SESSION_KEY) === "1") return false;
  } catch {
    // ignore storage restrictions
  }
  const standalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true;
  const isMobileAppRoute =
    window.location.pathname === "/app" || window.location.pathname.startsWith("/app/");
  return standalone || isMobileAppRoute;
}

export function PwaSplashScreen({
  enabled,
  theme,
  brandName,
  tagline,
  iconUrl,
  primaryColor,
  preview = false,
  onFinish,
}: PwaSplashProps) {
  const [phase, setPhase] = useState<"hidden" | "show" | "leaving">(preview ? "show" : "hidden");

  useEffect(() => {
    if (!preview && (!enabled || !shouldShowOnLaunch())) return;

    if (!preview) {
      try {
        window.sessionStorage.setItem(SPLASH_SESSION_KEY, "1");
      } catch {
        // ignore storage restrictions
      }
    }

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const holdMs = reducedMotion ? 420 : preview ? 1500 : 1150;
    const exitMs = reducedMotion ? 160 : 340;

    const showTimer = preview ? null : window.setTimeout(() => setPhase("show"), 0);
    const leaveTimer = window.setTimeout(() => setPhase("leaving"), holdMs);
    const doneTimer = window.setTimeout(() => {
      setPhase("hidden");
      onFinish?.();
    }, holdMs + exitMs);

    return () => {
      if (showTimer !== null) window.clearTimeout(showTimer);
      window.clearTimeout(leaveTimer);
      window.clearTimeout(doneTimer);
    };
  }, [enabled, preview, onFinish]);

  if (phase === "hidden") return null;

  const isDark = theme === "dark";
  const isBrand = theme === "brand";
  const primary = /^#[0-9a-f]{6}$/i.test(primaryColor) ? primaryColor : "#ff0447";

  const surfaceStyle = isBrand
    ? { background: `linear-gradient(155deg, ${primary} 0%, #0f172a 135%)` }
    : isDark
      ? { background: "#0b1120" }
      : { background: "#ffffff" };

  const glowStyle = isBrand
    ? { background: "radial-gradient(circle, rgba(255,255,255,0.28) 0%, transparent 68%)" }
    : { background: `radial-gradient(circle, ${primary}44 0%, transparent 68%)` };

  function dismissEarly() {
    setPhase("leaving");
    window.setTimeout(() => {
      setPhase("hidden");
      onFinish?.();
    }, 220);
  }

  return (
    <div
      role="status"
      aria-label={`Carregando ${brandName}`}
      onClick={dismissEarly}
      style={surfaceStyle}
      className={cn(
        "fixed inset-0 z-[9999] flex flex-col items-center justify-center overflow-hidden px-6 select-none transition-all duration-300 ease-out",
        phase === "leaving" ? "pointer-events-none scale-[1.03] opacity-0" : "scale-100 opacity-100",
      )}
    >
      {/* Ambient radial halo */}
      <div
        aria-hidden="true"
        style={glowStyle}
        className="pwa-splash-glow pointer-events-none absolute h-80 w-80 rounded-full blur-3xl"
      />

      {/* Centered brand mark */}
      <div className="relative flex flex-col items-center text-center">
        <div
          className={cn(
            "pwa-splash-icon relative flex h-24 w-24 items-center justify-center overflow-hidden rounded-[26px] shadow-2xl ring-1",
            isDark
              ? "bg-white/95 ring-white/15"
              : isBrand
                ? "bg-white ring-white/30"
                : "bg-white ring-slate-200/90",
          )}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={iconUrl} alt={brandName} className="h-full w-full object-cover" />
          {/* Diagonal light sheen */}
          <div
            aria-hidden="true"
            className="pwa-splash-sheen pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/70 to-transparent"
          />
        </div>

        <h1
          className={cn(
            "pwa-splash-text mt-5 font-display text-2xl tracking-tight",
            isDark || isBrand ? "text-white" : "text-slate-900",
          )}
        >
          {brandName}
        </h1>

        {tagline ? (
          <p
            className={cn(
              "pwa-splash-tagline mt-1.5 max-w-xs text-xs font-medium",
              isDark ? "text-slate-400" : isBrand ? "text-white/85" : "text-slate-500",
            )}
          >
            {tagline}
          </p>
        ) : null}
      </div>

      {/* Minimal bottom hairline progress shimmer */}
      <div
        aria-hidden="true"
        className={cn(
          "absolute bottom-[max(3rem,env(safe-area-inset-bottom))] h-1 w-24 overflow-hidden rounded-full",
          isDark || isBrand ? "bg-white/15" : "bg-slate-200",
        )}
      >
        <div
          style={{ background: isBrand ? "#ffffff" : primary }}
          className="pwa-splash-bar h-full w-1/2 rounded-full"
        />
      </div>
    </div>
  );
}
