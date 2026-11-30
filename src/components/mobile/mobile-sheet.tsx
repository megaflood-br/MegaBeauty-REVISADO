"use client";

import type { ReactNode } from "react";
import { X } from "lucide-react";

export function MobileBottomSheet({
  open,
  onClose,
  title,
  subtitle,
  dark = false,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  dark?: boolean;
  children: ReactNode;
}) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 backdrop-blur-[1px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(event) => event.stopPropagation()}
        className={`flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-[28px] shadow-2xl sm:rounded-3xl ${
          dark
            ? "bg-[var(--brand-secondary,#0f172a)] text-white"
            : "bg-paper text-ink"
        }`}
      >
        {/* Drag handle affordance */}
        <div className="flex justify-center pt-3 pb-1 sm:hidden">
          <div className={`h-1.5 w-11 rounded-full ${dark ? "bg-white/25" : "bg-slate-300"}`} />
        </div>

        {/* Sheet header */}
        <div
          className={`flex items-center justify-between gap-3 border-b px-5 py-3.5 ${
            dark ? "border-white/10" : "border-line"
          }`}
        >
          <div className="min-w-0">
            <h3 className={`truncate text-base font-bold ${dark ? "text-white" : "text-ink"}`}>
              {title}
            </h3>
            {subtitle ? (
              <p className={`truncate text-xs ${dark ? "text-slate-300" : "text-ink-soft"}`}>
                {subtitle}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition ${
              dark
                ? "bg-white/10 text-white hover:bg-white/20"
                : "bg-sand text-ink-soft hover:text-ink"
            }`}
          >
            <X size={18} />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          {children}
        </div>
      </div>
    </div>
  );
}
