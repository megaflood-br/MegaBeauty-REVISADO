"use client";

import { useRef, useState } from "react";
import { ExternalLink, ImageIcon, Trash2, Upload } from "lucide-react";
import { Button, Field } from "@/components/ui";
import { isSafeImageSrc, readCoverPhoto } from "@/lib/product-photo";

export function SalonCoverField({
  defaultUrl,
  salonName,
  slug,
}: {
  defaultUrl: string;
  salonName: string;
  slug: string;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState(defaultUrl);
  const [error, setError] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);

  const safePreviewUrl = isSafeImageSrc(url) ? url : "";

  return (
    <Field label="Foto de capa do agendamento online">
      <input type="hidden" name="bookingCoverUrl" value={url} />
      <div className="space-y-2.5">
        <div className="relative flex h-36 w-full items-end overflow-hidden rounded-2xl border border-line bg-sand/70 sm:h-44">
          {safePreviewUrl ? (
            <>
              <img
                src={safePreviewUrl}
                alt={`Prévia da capa de ${salonName}`}
                referrerPolicy="no-referrer"
                onError={() => setError("Não foi possível exibir a imagem selecionada.")}
                className="absolute inset-0 h-full w-full object-cover object-center"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/30 to-transparent" />
              <div className="relative z-10 px-4 pb-3.5 text-white">
                <p className="font-display text-base font-semibold leading-tight drop-shadow-sm">
                  {salonName || "Seu salão"}
                </p>
                <p className="mt-0.5 text-xs text-white/85">Agendamento online · prévia da capa</p>
              </div>
            </>
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 px-4 text-center text-ink-soft">
              <ImageIcon size={24} className="text-slate-400" />
              <p className="text-xs font-medium text-ink">Nenhuma foto de capa cadastrada</p>
              <p className="max-w-sm text-[11px] text-ink-soft">
                Recomendado: imagem horizontal (16:9), como fachada, recepção ou espaço de atendimento.
              </p>
            </div>
          )}
        </div>

        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (!file) return;
            setProcessing(true);
            setError(null);
            void readCoverPhoto(file)
              .then((next) => {
                setUrl(next);
              })
              .catch((err: Error) => setError(err.message))
              .finally(() => setProcessing(false));
          }}
        />

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={processing}
            className="h-9 px-3.5 text-xs whitespace-nowrap"
            onClick={() => fileRef.current?.click()}
          >
            <Upload size={14} />
            {processing ? "Processando..." : safePreviewUrl ? "Trocar foto de capa" : "Enviar foto de capa"}
          </Button>
          {safePreviewUrl ? (
            <Button
              type="button"
              variant="ghost"
              className="h-9 px-3 text-xs text-rose-600 hover:bg-rose-50 hover:text-rose-700 whitespace-nowrap"
              onClick={() => {
                setUrl("");
                setError(null);
              }}
            >
              <Trash2 size={14} />
              Remover capa
            </Button>
          ) : null}
          <a
            href={`/agendar/${slug}`}
            target="_blank"
            rel="noopener noreferrer"
            className="ml-auto inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-ink-soft transition hover:bg-sand hover:text-ink whitespace-nowrap"
          >
            <ExternalLink size={13} />
            Ver página online
          </a>
        </div>
        <p className="text-xs text-ink-soft">
          Aparece no topo da tela pública de agendamento online. Salve o formulário abaixo para aplicar.
        </p>
        {error ? <p className="text-xs font-medium text-warn">{error}</p> : null}
      </div>
    </Field>
  );
}
