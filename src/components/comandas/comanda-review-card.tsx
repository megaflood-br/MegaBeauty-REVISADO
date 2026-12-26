"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Check, Copy, ExternalLink, Send, Star } from "lucide-react";
import { resendComandaReviewInvite } from "@/app/actions/reviews";

type Props = {
  comandaId: string;
  invite: {
    status: string;
    publicLink: string;
    googleClicked: boolean;
    reviews: { professionalName: string; rating: number; comment: string | null }[];
  } | null;
  canSend: boolean;
};

export function ComandaReviewCard({ comandaId, invite, canSend }: Props) {
  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [liveLink, setLiveLink] = useState<string | null>(invite?.publicLink ?? null);
  const [isPending, startTransition] = useTransition();

  function handleCopy() {
    if (!liveLink || typeof navigator === "undefined" || !navigator.clipboard) return;
    void navigator.clipboard.writeText(liveLink).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    });
  }

  function handleSend() {
    setFeedback(null);
    startTransition(async () => {
      const res = await resendComandaReviewInvite(comandaId);
      if ("error" in res && res.error) {
        setFeedback(res.error);
        return;
      }
      if ("link" in res && res.link) setLiveLink(res.link);
      if ("warning" in res && res.warning) {
        setFeedback(`Link pronto! (${res.warning})`);
      } else {
        setFeedback("Convite de avaliação enviado ao cliente via WhatsApp!");
      }
    });
  }

  return (
    <div className="mt-4 border-t border-line pt-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-ink">Avaliação do atendimento</p>
          {invite?.status === "SUBMITTED" && invite.reviews.length > 0 ? (
            <div className="mt-1 space-y-1">
              {invite.reviews.map((r, idx) => (
                <div key={idx} className="flex flex-wrap items-center gap-2 text-xs text-ink-soft">
                  <span className="font-medium text-ink">{r.professionalName}</span>
                  <span className="inline-flex items-center gap-0.5 text-amber-500">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Star
                        key={n}
                        size={12}
                        className={n <= r.rating ? "fill-amber-400 text-amber-400" : "text-slate-200"}
                      />
                    ))}
                  </span>
                  {r.comment ? <span className="italic">&ldquo;{r.comment}&rdquo;</span> : null}
                </div>
              ))}
              {invite.googleClicked ? (
                <p className="text-[11px] font-medium text-emerald-700">
                  Cliente clicou para avaliar também no Google.
                </p>
              ) : null}
            </div>
          ) : (
            <p className="mt-0.5 text-xs text-ink-soft">
              {liveLink
                ? "Convite gerado. Você pode copiar o link ou reenviar pelo WhatsApp."
                : "Envie o link de avaliação desta comanda para o cliente pelo WhatsApp."}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {liveLink ? (
            <>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-paper px-3 py-1.5 text-xs font-medium text-ink hover:bg-sand"
              >
                {copied ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                {copied ? "Link copiado" : "Copiar link"}
              </button>
              <a
                href={liveLink}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-paper px-3 py-1.5 text-xs font-medium text-ink hover:bg-sand"
              >
                <ExternalLink size={13} />
                Abrir
              </a>
            </>
          ) : null}

          {canSend && invite?.status !== "SUBMITTED" ? (
            <button
              type="button"
              disabled={isPending}
              onClick={handleSend}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B5BFF] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#2F4CE6] disabled:opacity-50"
            >
              <Send size={12} />
              {isPending ? "Enviando..." : liveLink ? "Reenviar WhatsApp" : "Enviar avaliação"}
            </button>
          ) : null}

          <Link href="/avaliacoes" className="text-xs font-medium text-wine hover:underline">
            Ver avaliações
          </Link>
        </div>
      </div>

      {feedback ? <p className="mt-2 text-xs font-medium text-blue-700">{feedback}</p> : null}
    </div>
  );
}
