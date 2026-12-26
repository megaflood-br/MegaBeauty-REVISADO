"use client";

import { useState } from "react";
import { Check, CheckCircle2, Copy, ExternalLink, Star, User } from "lucide-react";
import { ratingLabel, type ReviewInviteProfessional } from "@/lib/reviews";

export type PublicReviewCopy = {
  title: string;
  welcomeMessage: string;
  footerMessage: string;
  positiveThankYouTitle: string;
  positiveThankYouMessage: string;
  negativeThankYouTitle: string;
  negativeThankYouMessage: string;
  googleTitle: string;
  googleDescription: string;
  googleButtonLabel: string;
  copyCommentForGoogle: boolean;
  requireCommentOnLowRating: boolean;
};

type Props = {
  token: string;
  salonName: string;
  salonLogoUrl: string | null;
  clientFirstName: string;
  serviceDateLabel: string;
  professionals: ReviewInviteProfessional[];
  copy: PublicReviewCopy;
  initialSubmitted: boolean;
  initialPositive: boolean;
  initialGoogleUrl: string | null;
  initialComment: string;
};

function GoogleEmblem() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47a5.54 5.54 0 0 1-2.4 3.63v3h3.88c2.27-2.09 3.54-5.17 3.54-8.87z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.96-1.07 7.95-2.91l-3.88-3c-1.07.72-2.45 1.15-4.07 1.15-3.13 0-5.78-2.11-6.73-4.96H1.26v3.1A12 12 0 0 0 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.28A7.22 7.22 0 0 1 4.9 12c0-.79.14-1.56.37-2.28v-3.1H1.26A12 12 0 0 0 0 12c0 1.94.46 3.77 1.26 5.38l4.01-3.1z"
      />
      <path
        fill="#EA4335"
        d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.23 0 12 0A12 12 0 0 0 1.26 6.62l4.01 3.1c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

export function PublicReviewForm({
  token,
  salonName,
  salonLogoUrl,
  clientFirstName,
  serviceDateLabel,
  professionals,
  copy,
  initialSubmitted,
  initialPositive,
  initialGoogleUrl,
  initialComment,
}: Props) {
  const [ratings, setRatings] = useState<Record<string, number>>({});
  const [hovered, setHovered] = useState<Record<string, number>>({});
  const [comments, setComments] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [submitted, setSubmitted] = useState(initialSubmitted);
  const [isPositive, setIsPositive] = useState(initialPositive);
  const [googleUrl, setGoogleUrl] = useState<string | null>(initialGoogleUrl);
  const [savedComment, setSavedComment] = useState(initialComment);
  const [copiedComment, setCopiedComment] = useState(false);

  const allRated =
    professionals.length > 0 && professionals.every((p) => (ratings[p.professionalId] ?? 0) >= 1);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!allRated || submitting) return;
    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch(`/api/public/reviews/${encodeURIComponent(token)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: professionals.map((p) => ({
            professionalId: p.professionalId,
            rating: ratings[p.professionalId],
            comment: comments[p.professionalId] ?? "",
          })),
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        positive?: boolean;
        googleOffered?: boolean;
        googleReviewUrl?: string | null;
        bestComment?: string;
      };
      if (!res.ok || !data.ok) {
        setError(data.error || "Não foi possível enviar sua avaliação. Tente novamente.");
        setSubmitting(false);
        return;
      }

      setIsPositive(Boolean(data.positive));
      setGoogleUrl(data.googleOffered && data.googleReviewUrl ? data.googleReviewUrl : null);
      if (typeof data.bestComment === "string") setSavedComment(data.bestComment);
      setSubmitted(true);
    } catch {
      setError("Sem conexão no momento. Tente enviar novamente.");
    } finally {
      setSubmitting(false);
    }
  }

  function recordGoogleClick(shouldCopy: boolean) {
    if (shouldCopy && savedComment && typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard.writeText(savedComment).then(() => {
        setCopiedComment(true);
        window.setTimeout(() => setCopiedComment(false), 3000);
      });
    }
    void fetch(`/api/public/reviews/${encodeURIComponent(token)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "google_click" }),
      keepalive: true,
    }).catch(() => null);
  }

  return (
    <div className="min-h-dvh bg-[#F5F7FA] px-4 py-8 text-slate-900 sm:py-12">
      <div className="mx-auto w-full max-w-[480px] space-y-4">
        {/* Salon header card matching reference screenshot */}
        <header className="flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white px-5 py-4 shadow-[0_2px_10px_rgba(15,23,42,0.04)]">
          {salonLogoUrl ? (
            <img
              src={salonLogoUrl}
              alt={salonName}
              referrerPolicy="no-referrer"
              className="h-9 w-auto max-w-[140px] object-contain"
            />
          ) : null}
          <div className="min-w-0">
            <p className="truncate text-base font-semibold tracking-tight text-slate-900">
              {salonName}
            </p>
            <p className="text-xs text-slate-500">Olá, {clientFirstName}</p>
          </div>
        </header>

        {submitted ? (
          <section className="rounded-2xl border border-slate-200/80 bg-white p-6 text-center shadow-[0_4px_20px_rgba(15,23,42,0.05)] sm:p-7">
            <div
              className={`mx-auto flex h-14 w-14 items-center justify-center rounded-full ${
                isPositive ? "bg-emerald-50 text-emerald-600" : "bg-blue-50 text-blue-600"
              }`}
            >
              <CheckCircle2 size={30} strokeWidth={1.9} />
            </div>

            <h1 className="mt-4 text-xl font-semibold tracking-tight text-slate-900">
              {isPositive ? copy.positiveThankYouTitle : copy.negativeThankYouTitle}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              {isPositive ? copy.positiveThankYouMessage : copy.negativeThankYouMessage}
            </p>

            {/* Smart Google Review Gate: rendered ONLY when server confirmed positive rating */}
            {googleUrl ? (
              <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50/80 p-5 text-left">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white shadow-2xs">
                    <GoogleEmblem />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h2 className="text-sm font-semibold text-slate-900">{copy.googleTitle}</h2>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      {copy.googleDescription}
                    </p>
                  </div>
                </div>

                {copy.copyCommentForGoogle && savedComment ? (
                  <div className="mt-4 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-slate-500">
                      <span>Seu comentário (copiado ao clicar abaixo)</span>
                      <button
                        type="button"
                        onClick={() => {
                          if (typeof navigator !== "undefined" && navigator.clipboard) {
                            void navigator.clipboard.writeText(savedComment).then(() => {
                              setCopiedComment(true);
                              window.setTimeout(() => setCopiedComment(false), 2500);
                            });
                          }
                        }}
                        className="inline-flex items-center gap-1 text-blue-600 hover:text-blue-700"
                      >
                        {copiedComment ? <Check size={12} /> : <Copy size={12} />}
                        {copiedComment ? "Copiado" : "Copiar"}
                      </button>
                    </div>
                    <p className="mt-1 line-clamp-3 text-xs text-slate-700">&ldquo;{savedComment}&rdquo;</p>
                  </div>
                ) : null}

                <a
                  href={googleUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => recordGoogleClick(Boolean(copy.copyCommentForGoogle && savedComment))}
                  className="mt-4 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#3B5BFF] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#2F4CE6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B5BFF] focus-visible:ring-offset-2"
                >
                  <GoogleEmblem />
                  <span>
                    {copy.copyCommentForGoogle && savedComment
                      ? `Copiar comentário e ${copy.googleButtonLabel.toLowerCase()}`
                      : copy.googleButtonLabel}
                  </span>
                  <ExternalLink size={15} />
                </a>
              </div>
            ) : null}

            <p className="mt-6 border-t border-slate-100 pt-4 text-xs text-slate-400">
              Seu atendimento do dia {serviceDateLabel}
            </p>
          </section>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-[0_4px_20px_rgba(15,23,42,0.05)] sm:p-7"
          >
            <div className="text-center">
              <h1 className="text-xl font-semibold tracking-tight text-slate-900">{copy.title}</h1>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{copy.welcomeMessage}</p>
            </div>

            <div className="mt-7 divide-y divide-slate-100">
              {professionals.map((prof) => {
                const selected = ratings[prof.professionalId] ?? 0;
                const activeStars = hovered[prof.professionalId] ?? selected;
                const commentVal = comments[prof.professionalId] ?? "";
                const needsComment = copy.requireCommentOnLowRating && selected > 0 && selected <= 3;

                return (
                  <div key={prof.professionalId} className="py-6 first:pt-0 last:pb-0">
                    <div className="flex flex-col items-center text-center">
                      {prof.imageUrl ? (
                        <img
                          src={prof.imageUrl}
                          alt={prof.name}
                          referrerPolicy="no-referrer"
                          className="h-[76px] w-[76px] rounded-full border border-slate-200 object-cover"
                        />
                      ) : (
                        <div className="flex h-[76px] w-[76px] items-center justify-center rounded-full border border-indigo-200/80 bg-indigo-50/40 text-indigo-400">
                          <User size={34} strokeWidth={1.5} />
                        </div>
                      )}

                      <h2 className="mt-3 text-base font-semibold text-slate-900">{prof.name}</h2>
                      <p className="text-xs text-slate-500">
                        {prof.specialty || "Profissional"}
                        {prof.services.length > 0 ? ` · ${prof.services.slice(0, 2).join(", ")}` : ""}
                      </p>

                      <p className="mt-4 text-xs font-medium text-slate-600">
                        {activeStars > 0 ? ratingLabel(activeStars) : "Selecione uma nota"}
                      </p>

                      <div
                        className="mt-1.5 flex items-center justify-center gap-1"
                        role="radiogroup"
                        aria-label={`Nota para ${prof.name}`}
                      >
                        {[1, 2, 3, 4, 5].map((starValue) => {
                          const filled = starValue <= activeStars;
                          return (
                            <button
                              key={starValue}
                              type="button"
                              role="radio"
                              aria-checked={selected === starValue}
                              aria-label={`${starValue} ${starValue === 1 ? "estrela" : "estrelas"}`}
                              onMouseEnter={() =>
                                setHovered((prev) => ({ ...prev, [prof.professionalId]: starValue }))
                              }
                              onMouseLeave={() =>
                                setHovered((prev) => {
                                  const next = { ...prev };
                                  delete next[prof.professionalId];
                                  return next;
                                })
                              }
                              onClick={() =>
                                setRatings((prev) => ({ ...prev, [prof.professionalId]: starValue }))
                              }
                              className="flex h-11 w-11 items-center justify-center rounded-xl transition-transform duration-150 hover:scale-110 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                            >
                              <Star
                                size={30}
                                strokeWidth={1.6}
                                className={
                                  filled
                                    ? "fill-amber-400 text-amber-400"
                                    : "fill-slate-200 text-slate-200"
                                }
                              />
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="mt-4">
                      <label
                        htmlFor={`comment-${prof.professionalId}`}
                        className="block text-xs font-medium text-slate-600"
                      >
                        {needsComment ? "Conte-nos como podemos melhorar (obrigatório):" : "Comentário (opcional):"}
                      </label>
                      <textarea
                        id={`comment-${prof.professionalId}`}
                        rows={3}
                        maxLength={1000}
                        value={commentVal}
                        onChange={(e) =>
                          setComments((prev) => ({ ...prev, [prof.professionalId]: e.target.value }))
                        }
                        placeholder="Conte-nos mais sobre sua experiência..."
                        className="mt-1.5 w-full resize-none rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-[#3B5BFF] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#3B5BFF]/15"
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {error ? (
              <p className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                {error}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={!allRated || submitting}
              className="mt-5 inline-flex min-h-[46px] w-full items-center justify-center rounded-xl bg-[#3B5BFF] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#2F4CE6] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
            >
              {submitting ? "Enviando avaliação..." : "Enviar avaliação"}
            </button>

            <div className="mt-6 border-t border-slate-100 pt-5 text-center">
              <p className="text-xs leading-relaxed text-slate-500">{copy.footerMessage}</p>
              <p className="mt-3 text-xs font-semibold text-slate-700">
                Seu atendimento do dia {serviceDateLabel}
              </p>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
