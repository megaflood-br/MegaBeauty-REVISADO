"use client";

import { useRef, useState } from "react";
import { Camera, Clock, Loader2, MapPin, Trash2 } from "lucide-react";
import { saveBookingCover } from "@/app/actions/settings";
import { isSafeImageSrc, readCoverPhoto } from "@/lib/product-photo";
import { cn, initials } from "@/lib/utils";

export function BookingCoverHeader({
  salonName,
  logoUrl,
  initialCoverUrl,
  openTime,
  closeTime,
  locationText,
  canEditCover = false,
}: {
  salonName: string;
  logoUrl?: string | null;
  initialCoverUrl?: string | null;
  openTime: string;
  closeTime: string;
  locationText: string;
  canEditCover?: boolean;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [coverUrl, setCoverUrl] = useState<string>(initialCoverUrl ?? "");
  const [coverBroken, setCoverBroken] = useState(false);
  const [logoBroken, setLogoBroken] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "error" | "ok"; text: string } | null>(null);

  const hasCover = Boolean(coverUrl && !coverBroken && isSafeImageSrc(coverUrl));
  const hasLogo = Boolean(logoUrl && !logoBroken && isSafeImageSrc(logoUrl));

  async function handleSelectCover(file: File) {
    setSaving(true);
    setFeedback(null);
    try {
      const compressed = await readCoverPhoto(file);
      const res = await saveBookingCover(compressed);
      if ("error" in res && res.error) {
        setFeedback({ kind: "error", text: res.error });
        return;
      }
      if ("bookingCoverUrl" in res) {
        setCoverBroken(false);
        setCoverUrl(res.bookingCoverUrl ?? "");
        setFeedback({ kind: "ok", text: "Foto de capa atualizada." });
      }
    } catch (err) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Não foi possível salvar a foto de capa.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleRemoveCover() {
    setSaving(true);
    setFeedback(null);
    try {
      const res = await saveBookingCover(null);
      if ("error" in res && res.error) {
        setFeedback({ kind: "error", text: res.error });
        return;
      }
      setCoverUrl("");
      setCoverBroken(false);
      setFeedback({ kind: "ok", text: "Foto de capa removida." });
    } finally {
      setSaving(false);
    }
  }

  const editControls = canEditCover ? (
    <div className="flex flex-wrap items-center gap-1.5">
      <input
        ref={fileRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) void handleSelectCover(file);
        }}
      />
      <button
        type="button"
        disabled={saving}
        onClick={() => fileRef.current?.click()}
        className={cn(
          "inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition whitespace-nowrap shrink-0 disabled:opacity-60",
          hasCover
            ? "border border-white/25 bg-slate-950/60 text-white backdrop-blur-md hover:bg-slate-950/80"
            : "border border-line bg-white text-ink hover:bg-sand",
        )}
      >
        {saving ? <Loader2 size={14} className="animate-spin" /> : <Camera size={14} />}
        {saving ? "Salvando..." : hasCover ? "Trocar capa" : "Colocar foto de capa"}
      </button>
      {hasCover ? (
        <button
          type="button"
          disabled={saving}
          onClick={() => void handleRemoveCover()}
          aria-label="Remover foto de capa"
          title="Remover foto de capa"
          className="inline-flex h-[38px] w-[38px] items-center justify-center rounded-xl border border-white/25 bg-slate-950/60 text-white/90 backdrop-blur-md transition hover:bg-rose-600 hover:text-white disabled:opacity-60"
        >
          <Trash2 size={14} />
        </button>
      ) : null}
    </div>
  ) : null;

  if (hasCover) {
    return (
      <header className="relative overflow-hidden border-b border-line bg-slate-950">
        <div className="relative min-h-[210px] w-full sm:min-h-[260px] lg:min-h-[300px]">
          <img
            src={coverUrl}
            alt={`Foto de capa de ${salonName}`}
            referrerPolicy="no-referrer"
            onError={() => setCoverBroken(true)}
            className="absolute inset-0 h-full w-full object-cover object-center"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/40 to-slate-950/20"
          />

          <div className="relative z-10 mx-auto flex min-h-[210px] max-w-5xl flex-col justify-between px-4 py-4 sm:min-h-[260px] sm:px-6 sm:py-5 lg:min-h-[300px] lg:py-6">
            <div className="flex items-start justify-end gap-2">
              {editControls}
            </div>

            <div className="flex flex-wrap items-end justify-between gap-4 pt-8">
              <div className="flex min-w-0 items-center gap-3.5 sm:gap-4">
                {hasLogo ? (
                  <img
                    src={logoUrl!}
                    alt={salonName}
                    referrerPolicy="no-referrer"
                    onError={() => setLogoBroken(true)}
                    className="h-14 w-14 shrink-0 rounded-2xl border border-white/25 bg-white object-contain p-1.5 shadow-sm sm:h-16 sm:w-16"
                  />
                ) : (
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-white/20 bg-wine text-base font-bold text-white shadow-sm sm:h-16 sm:w-16">
                    {initials(salonName)}
                  </div>
                )}
                <div className="min-w-0">
                  <h1 className="truncate font-display text-2xl font-semibold tracking-tight text-white drop-shadow-sm sm:text-3xl">
                    {salonName}
                  </h1>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-white/90 sm:text-sm">
                    <span>Agendamento online</span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Clock size={13} />
                      {openTime} às {closeTime}
                    </span>
                    {locationText ? (
                      <>
                        <span aria-hidden="true" className="hidden sm:inline">·</span>
                        <span className="hidden items-center gap-1 sm:inline-flex">
                          <MapPin size={13} />
                          <span className="max-w-[300px] truncate">{locationText}</span>
                        </span>
                      </>
                    ) : null}
                  </div>
                </div>
              </div>

              <div className="hidden shrink-0 text-right text-xs text-white/85 sm:block">
                <p className="font-semibold text-white">Confirmação pela recepção</p>
                <p className="mt-0.5">Escolha o serviço e veja os horários livres</p>
              </div>
            </div>
          </div>
        </div>

        {feedback ? (
          <div
            role="status"
            className={cn(
              "border-t px-4 py-2 text-center text-xs font-medium",
              feedback.kind === "error"
                ? "border-amber-200 bg-amber-50 text-amber-950"
                : "border-emerald-200 bg-emerald-50 text-emerald-900",
            )}
          >
            {feedback.text}
          </div>
        ) : null}
      </header>
    );
  }

  return (
    <header className="border-b border-line bg-paper">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3.5">
          {hasLogo ? (
            <img
              src={logoUrl!}
              alt={salonName}
              referrerPolicy="no-referrer"
              onError={() => setLogoBroken(true)}
              className="h-11 w-11 shrink-0 rounded-xl border border-line bg-white object-contain p-1"
            />
          ) : (
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-wine text-sm font-bold text-white">
              {initials(salonName)}
            </div>
          )}
          <div className="min-w-0">
            <h1 className="truncate font-display text-xl font-semibold tracking-tight text-ink sm:text-2xl">
              {salonName}
            </h1>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-ink-soft">
              <span>Agendamento online</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Clock size={12} />
                {openTime} às {closeTime}
              </span>
              {locationText ? (
                <>
                  <span aria-hidden="true" className="hidden sm:inline">·</span>
                  <span className="hidden items-center gap-1 sm:inline-flex">
                    <MapPin size={12} />
                    <span className="max-w-[260px] truncate">{locationText}</span>
                  </span>
                </>
              ) : null}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {editControls}
          <div className="hidden shrink-0 text-right text-xs text-ink-soft sm:block">
            <p className="font-medium text-ink">Confirmação pela recepção</p>
            <p className="mt-0.5">Escolha o serviço e veja os horários livres</p>
          </div>
        </div>
      </div>

      {feedback ? (
        <div
          role="status"
          className={cn(
            "border-t px-4 py-2 text-center text-xs font-medium",
            feedback.kind === "error"
              ? "border-amber-200 bg-amber-50 text-amber-950"
              : "border-emerald-200 bg-emerald-50 text-emerald-900",
          )}
        >
          {feedback.text}
        </div>
      ) : null}
    </header>
  );
}
