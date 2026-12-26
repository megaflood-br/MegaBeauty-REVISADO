"use client";

import { useState, useTransition } from "react";
import {
  Check,
  CheckCircle2,
  ExternalLink,
  MessageSquareHeart,
  ShieldCheck,
  Star,
  User,
} from "lucide-react";
import { saveReviewSettings } from "@/app/actions/reviews";
import {
  normalizeSafeExternalUrl,
  ratingLabel,
  renderReviewWhatsAppMessage,
  type ReviewSettings,
} from "@/lib/reviews";

type Props = {
  salonName: string;
  salonLogoUrl: string | null;
  todayLabel: string;
  initialSettings: ReviewSettings;
  canEdit: boolean;
  whatsappConnected: boolean;
};

type PreviewMode = "form" | "positive" | "negative";

function GoogleIconSmall() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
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

const WHATSAPP_VARS = [
  { token: "{{nome}}", label: "Nome" },
  { token: "{{salao}}", label: "Salão" },
  { token: "{{profissional}}", label: "Profissional" },
  { token: "{{servico}}", label: "Serviço" },
  { token: "{{link}}", label: "Link" },
];

export function ReviewsPersonalizacaoTab({
  salonName,
  salonLogoUrl,
  todayLabel,
  initialSettings,
  canEdit,
  whatsappConnected,
}: Props) {
  const [form, setForm] = useState<ReviewSettings>(initialSettings);
  const [previewMode, setPreviewMode] = useState<PreviewMode>("form");
  const [previewStars, setPreviewStars] = useState<number>(0);
  const [editingField, setEditingField] = useState<"title" | "welcome" | "footer" | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  const whatsappPreview = renderReviewWhatsAppMessage(form.whatsappTemplate, {
    nome: "Ana Paula",
    salao: salonName,
    profissional: "Aline",
    servico: "Escova e Hidratação",
    link: "https://seusite.com/avaliar/exemplo",
  });

  const googleUrlValid = Boolean(normalizeSafeExternalUrl(form.googleReviewUrl));

  function update<K extends keyof ReviewSettings>(key: K, value: ReviewSettings[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setStatusMsg(null);
  }

  function insertVar(token: string) {
    update("whatsappTemplate", `${form.whatsappTemplate.trim()} ${token}`.trim());
  }

  function handleSave() {
    if (!canEdit || isPending) return;
    setStatusMsg(null);
    startTransition(async () => {
      const res = await saveReviewSettings(form);
      if ("error" in res && res.error) {
        setStatusMsg({ type: "err", text: res.error });
        return;
      }
      if ("settings" in res && res.settings) {
        setForm(res.settings);
      }
      setEditingField(null);
      setStatusMsg({ type: "ok", text: "Personalização salva com sucesso." });
    });
  }

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_440px]">
      {/* Left Column: Automation, Smart Google Review Gate & Thank-you Settings */}
      <div className="space-y-5">
        {/* 1. Post-Comanda WhatsApp Automation */}
        <section className="rounded-xl border border-slate-200/80 bg-white p-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Envio automático ao fechar comanda
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Assim que uma comanda é encerrada, o cliente recebe o link exclusivo para avaliar o(s) profissional(is) atendidos.
              </p>
            </div>
            <label className="relative inline-flex shrink-0 cursor-pointer items-center">
              <input
                type="checkbox"
                disabled={!canEdit}
                checked={form.autoSendOnClose}
                onChange={(e) => update("autoSendOnClose", e.target.checked)}
                className="peer sr-only"
              />
              <span className="h-6 w-11 rounded-full bg-slate-200 transition-colors peer-checked:bg-[#3B5BFF] after:absolute after:top-0.5 after:left-0.5 after:h-5 after:w-5 after:rounded-full after:bg-white after:transition-transform peer-checked:after:translate-x-5" />
            </label>
          </div>

          {!whatsappConnected ? (
            <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs text-amber-800">
              WhatsApp ainda não conectado em Configurações. Os links serão gerados automaticamente na comanda e registrados no atendimento, prontos para envio assim que conectar.
            </p>
          ) : null}

          <div className="mt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-medium text-slate-700">
                Mensagem enviada no WhatsApp
              </label>
              <div className="flex flex-wrap items-center gap-1">
                {WHATSAPP_VARS.map((v) => (
                  <button
                    key={v.token}
                    type="button"
                    disabled={!canEdit}
                    onClick={() => insertVar(v.token)}
                    className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600 hover:border-[#3B5BFF] hover:text-[#3B5BFF] disabled:opacity-50"
                  >
                    + {v.label}
                  </button>
                ))}
              </div>
            </div>
            <textarea
              rows={3}
              disabled={!canEdit}
              value={form.whatsappTemplate}
              onChange={(e) => update("whatsappTemplate", e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-xs leading-relaxed text-slate-900 focus:border-[#3B5BFF] focus:bg-white focus:outline-none disabled:opacity-60"
            />
            <div className="mt-2.5 rounded-xl bg-emerald-50/60 px-3.5 py-2.5 text-xs text-slate-700">
              <p className="text-[11px] font-medium text-emerald-800">Prévia da mensagem</p>
              <p className="mt-1 whitespace-pre-wrap leading-relaxed">{whatsappPreview}</p>
            </div>
          </div>
        </section>

        {/* 2. Smart Google Reviews Filter (Positive-Only Gate) */}
        <section className="rounded-xl border border-slate-200/80 bg-white p-5">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-2.5">
              <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50">
                <GoogleIconSmall />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Avaliação no Google (somente notas positivas)
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Convida automaticamente clientes satisfeitos a avaliarem no Google. Notas abaixo do mínimo ficam restritas à gestão interna.
                </p>
              </div>
            </div>
            <label className="relative inline-flex shrink-0 cursor-pointer items-center">
              <input
                type="checkbox"
                disabled={!canEdit}
                checked={form.googleEnabled}
                onChange={(e) => update("googleEnabled", e.target.checked)}
                className="peer sr-only"
              />
              <span className="h-6 w-11 rounded-full bg-slate-200 transition-colors peer-checked:bg-[#3B5BFF] after:absolute after:top-0.5 after:left-0.5 after:h-5 after:w-5 after:rounded-full after:bg-white after:transition-transform peer-checked:after:translate-x-5" />
            </label>
          </div>

          <div className="mt-4 space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Link de avaliação do Google Meu Negócio
              </label>
              <input
                type="url"
                disabled={!canEdit}
                value={form.googleReviewUrl}
                onChange={(e) => update("googleReviewUrl", e.target.value)}
                placeholder="https://g.page/r/seu-codigo/review"
                className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#3B5BFF] focus:bg-white focus:outline-none disabled:opacity-60"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                No Google, pesquise o nome do seu salão → clique em &ldquo;Solicitar avaliações&rdquo; e cole o link aqui.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Oferecer Google a partir de
                </label>
                <div className="mt-1.5 flex gap-1.5 rounded-xl bg-slate-100 p-1">
                  {([4, 5] as const).map((min) => (
                    <button
                      key={min}
                      type="button"
                      disabled={!canEdit}
                      onClick={() => update("googleMinRating", min)}
                      className={`flex-1 rounded-lg py-1.5 text-xs font-medium transition-colors ${
                        form.googleMinRating === min
                          ? "bg-white text-slate-900 shadow-2xs"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      {min === 4 ? "4 ou 5 estrelas" : "Apenas 5 estrelas"}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Texto do botão Google
                </label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={form.googleButtonLabel}
                  onChange={(e) => update("googleButtonLabel", e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 text-xs text-slate-900 focus:border-[#3B5BFF] focus:bg-white focus:outline-none disabled:opacity-60"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Título do convite Google
                </label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={form.googleTitle}
                  onChange={(e) => update("googleTitle", e.target.value)}
                  className="mt-1.5 h-9 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 text-xs text-slate-900 focus:border-[#3B5BFF] focus:bg-white focus:outline-none disabled:opacity-60"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Descrição do convite Google
                </label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={form.googleDescription}
                  onChange={(e) => update("googleDescription", e.target.value)}
                  className="mt-1.5 h-9 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 text-xs text-slate-900 focus:border-[#3B5BFF] focus:bg-white focus:outline-none disabled:opacity-60"
                />
              </div>
            </div>

            <div className="space-y-2.5 border-t border-slate-100 pt-3">
              <label className="flex cursor-pointer items-center gap-2.5 text-xs text-slate-700">
                <input
                  type="checkbox"
                  disabled={!canEdit}
                  checked={form.copyCommentForGoogle}
                  onChange={(e) => update("copyCommentForGoogle", e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-[#3B5BFF] focus:ring-[#3B5BFF]"
                />
                <span>
                  Copiar o comentário positivo automaticamente ao clicar em &ldquo;Avaliar no Google&rdquo; (facilita colar no Google)
                </span>
              </label>

              <label className="flex cursor-pointer items-center gap-2.5 text-xs text-slate-700">
                <input
                  type="checkbox"
                  disabled={!canEdit}
                  checked={form.requireCommentOnLowRating}
                  onChange={(e) => update("requireCommentOnLowRating", e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-[#3B5BFF] focus:ring-[#3B5BFF]"
                />
                <span>
                  Pedir comentário obrigatório quando a nota for 3 estrelas ou menor (ajuda a identificar o motivo)
                </span>
              </label>
            </div>
          </div>
        </section>

        {/* 3. Custom Thank-you Messages (Positive vs Constructive) */}
        <section className="rounded-xl border border-slate-200/80 bg-white p-5">
          <div className="flex items-center gap-2">
            <ShieldCheck size={16} className="text-[#3B5BFF]" />
            <h2 className="text-sm font-semibold text-slate-900">
              Mensagens de agradecimento pós-envio
            </h2>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <p className="text-xs font-semibold text-emerald-700">
                Avaliação positiva ({form.googleMinRating}–5★)
              </p>
              <input
                type="text"
                disabled={!canEdit}
                value={form.positiveThankYouTitle}
                onChange={(e) => update("positiveThankYouTitle", e.target.value)}
                placeholder="Título positivo"
                className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 text-xs text-slate-900 focus:border-[#3B5BFF] focus:bg-white focus:outline-none disabled:opacity-60"
              />
              <textarea
                rows={3}
                disabled={!canEdit}
                value={form.positiveThankYouMessage}
                onChange={(e) => update("positiveThankYouMessage", e.target.value)}
                placeholder="Mensagem de agradecimento positivo"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2 text-xs text-slate-900 focus:border-[#3B5BFF] focus:bg-white focus:outline-none disabled:opacity-60"
              />
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-amber-700">
                Avaliação de melhoria (1–{form.googleMinRating - 1}★ · sem Google)
              </p>
              <input
                type="text"
                disabled={!canEdit}
                value={form.negativeThankYouTitle}
                onChange={(e) => update("negativeThankYouTitle", e.target.value)}
                placeholder="Título de melhoria"
                className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 text-xs text-slate-900 focus:border-[#3B5BFF] focus:bg-white focus:outline-none disabled:opacity-60"
              />
              <textarea
                rows={3}
                disabled={!canEdit}
                value={form.negativeThankYouMessage}
                onChange={(e) => update("negativeThankYouMessage", e.target.value)}
                placeholder="Mensagem de retorno privado à gestão"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2 text-xs text-slate-900 focus:border-[#3B5BFF] focus:bg-white focus:outline-none disabled:opacity-60"
              />
            </div>
          </div>
        </section>

        {statusMsg ? (
          <div
            className={`rounded-xl border px-4 py-2.5 text-xs font-medium ${
              statusMsg.type === "ok"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-rose-200 bg-rose-50 text-rose-700"
            }`}
          >
            {statusMsg.text}
          </div>
        ) : null}
      </div>

      {/* Right Column: Live Interactive Form Preview (matching screenshot 1!) */}
      <div className="space-y-3 lg:sticky lg:top-6">
        <div className="flex flex-wrap items-center justify-end gap-1.5">
          <button
            type="button"
            onClick={() => setPreviewMode("form")}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
              previewMode === "form"
                ? "border-[#3B5BFF] bg-blue-50 text-[#3B5BFF]"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            Formulário
          </button>
          <button
            type="button"
            onClick={() => setPreviewMode("positive")}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
              previewMode === "positive"
                ? "border-[#3B5BFF] bg-blue-50 text-[#3B5BFF]"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            <MessageSquareHeart size={13} />
            Agradecimento + Google
          </button>
          <button
            type="button"
            onClick={() => setPreviewMode("negative")}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
              previewMode === "negative"
                ? "border-[#3B5BFF] bg-blue-50 text-[#3B5BFF]"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            Nota baixa
          </button>
        </div>

        {/* Salon Name Bar */}
        <div className="flex items-center gap-2.5 rounded-2xl border border-slate-200/80 bg-white px-5 py-3.5 shadow-[0_2px_10px_rgba(15,23,42,0.04)]">
          {salonLogoUrl ? (
            <img
              src={salonLogoUrl}
              alt={salonName}
              referrerPolicy="no-referrer"
              className="h-7 w-auto max-w-[110px] object-contain"
            />
          ) : null}
          <span className="truncate text-sm font-semibold text-slate-900">{salonName}</span>
        </div>

        {/* Preview Card */}
        {previewMode === "form" ? (
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_4px_20px_rgba(15,23,42,0.05)]">
            {/* Editable Título */}
            <div>
              <p className="text-[11px] font-medium text-slate-500">Título</p>
              {editingField === "title" && canEdit ? (
                <input
                  type="text"
                  autoFocus
                  value={form.title}
                  onChange={(e) => update("title", e.target.value)}
                  onBlur={() => setEditingField(null)}
                  className="mt-1 h-9 w-full rounded-xl border border-[#3B5BFF] bg-white px-3 text-center text-sm font-medium text-slate-900 focus:outline-none"
                />
              ) : (
                <div
                  onClick={() => canEdit && setEditingField("title")}
                  className="mt-1 cursor-pointer rounded-xl border border-slate-200/90 px-3 py-2 text-center text-sm text-slate-700 hover:border-slate-300"
                >
                  {form.title}
                </div>
              )}
              {canEdit ? (
                <div className="mt-1 flex justify-end">
                  <button
                    type="button"
                    onClick={() => setEditingField(editingField === "title" ? null : "title")}
                    className="text-[11px] font-medium text-[#3B5BFF] hover:underline"
                  >
                    {editingField === "title" ? "Concluir" : "Editar"}
                  </button>
                </div>
              ) : null}
            </div>

            {/* Editable Mensagem de boas-vindas */}
            <div className="mt-2">
              <p className="text-[11px] font-medium text-slate-500">Mensagem de boas-vindas</p>
              {editingField === "welcome" && canEdit ? (
                <textarea
                  rows={3}
                  autoFocus
                  value={form.welcomeMessage}
                  onChange={(e) => update("welcomeMessage", e.target.value)}
                  onBlur={() => setEditingField(null)}
                  className="mt-1 w-full rounded-xl border border-[#3B5BFF] bg-white px-3 py-2 text-center text-xs leading-relaxed text-slate-900 focus:outline-none"
                />
              ) : (
                <div
                  onClick={() => canEdit && setEditingField("welcome")}
                  className="mt-1 cursor-pointer rounded-xl border border-slate-200/90 px-3 py-2.5 text-center text-xs leading-relaxed text-slate-600 hover:border-slate-300"
                >
                  {form.welcomeMessage}
                </div>
              )}
              {canEdit ? (
                <div className="mt-1 flex justify-end">
                  <button
                    type="button"
                    onClick={() => setEditingField(editingField === "welcome" ? null : "welcome")}
                    className="text-[11px] font-medium text-[#3B5BFF] hover:underline"
                  >
                    {editingField === "welcome" ? "Concluir" : "Editar"}
                  </button>
                </div>
              ) : null}
            </div>

            {/* Professional Interactive Preview */}
            <div className="mt-4 flex flex-col items-center text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-full border border-indigo-200/80 bg-indigo-50/40 text-indigo-400">
                <User size={30} strokeWidth={1.5} />
              </div>
              <p className="mt-2.5 text-sm font-semibold text-slate-900">Nome do(a) Profissional</p>
              <p className="text-xs text-slate-500">Profissional</p>
              <p className="mt-3 text-xs text-slate-600">
                {previewStars > 0 ? ratingLabel(previewStars) : "Selecione uma nota"}
              </p>
              <div className="mt-1 flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setPreviewStars(star)}
                    className="p-0.5 transition-transform hover:scale-110"
                    aria-label={`Testar ${star} estrelas`}
                  >
                    <Star
                      size={22}
                      className={
                        star <= previewStars
                          ? "fill-amber-400 text-amber-400"
                          : "fill-slate-200 text-slate-200"
                      }
                    />
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4">
              <p className="text-xs text-slate-600">Comentário (opcional):</p>
              <div className="mt-1 h-16 rounded-xl border border-slate-200 bg-slate-100/70 px-3 py-2 text-xs text-slate-400">
                Conte-nos mais sobre sua experiência...
              </div>
              <button
                type="button"
                onClick={() =>
                  setPreviewMode(
                    previewStars > 0 && previewStars < form.googleMinRating ? "negative" : "positive",
                  )
                }
                className="mt-3 w-full rounded-xl bg-slate-100 py-2.5 text-xs font-medium text-slate-600 transition-colors hover:bg-[#3B5BFF] hover:text-white"
              >
                Enviar avaliação
              </button>
            </div>

            {/* Editable Rodapé */}
            <div className="mt-4">
              <p className="text-[11px] font-medium text-slate-500">Rodapé</p>
              {editingField === "footer" && canEdit ? (
                <textarea
                  rows={2}
                  autoFocus
                  value={form.footerMessage}
                  onChange={(e) => update("footerMessage", e.target.value)}
                  onBlur={() => setEditingField(null)}
                  className="mt-1 w-full rounded-xl border border-[#3B5BFF] bg-white px-3 py-2 text-center text-xs leading-relaxed text-slate-900 focus:outline-none"
                />
              ) : (
                <div
                  onClick={() => canEdit && setEditingField("footer")}
                  className="mt-1 cursor-pointer rounded-xl border border-slate-200/90 px-3 py-2 text-center text-xs leading-relaxed text-slate-600 hover:border-slate-300"
                >
                  {form.footerMessage}
                </div>
              )}
              {canEdit ? (
                <div className="mt-1 flex justify-end">
                  <button
                    type="button"
                    onClick={() => setEditingField(editingField === "footer" ? null : "footer")}
                    className="text-[11px] font-medium text-[#3B5BFF] hover:underline"
                  >
                    {editingField === "footer" ? "Concluir" : "Editar"}
                  </button>
                </div>
              ) : null}
            </div>

            <p className="mt-3 text-center text-xs font-semibold text-slate-700">
              Seu atendimento do dia {todayLabel}
            </p>
          </div>
        ) : previewMode === "positive" ? (
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 text-center shadow-[0_4px_20px_rgba(15,23,42,0.05)]">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
              <CheckCircle2 size={26} />
            </div>
            <h3 className="mt-3 text-base font-semibold text-slate-900">
              {form.positiveThankYouTitle}
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              {form.positiveThankYouMessage}
            </p>

            {form.googleEnabled ? (
              <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50/80 p-4 text-left">
                <div className="flex items-start gap-2.5">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white">
                    <GoogleIconSmall />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900">{form.googleTitle}</p>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600">
                      {form.googleDescription}
                    </p>
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-center gap-1.5 rounded-xl bg-[#3B5BFF] px-3 py-2.5 text-xs font-semibold text-white">
                  <GoogleIconSmall />
                  <span>{form.googleButtonLabel}</span>
                  <ExternalLink size={13} />
                </div>
                {!googleUrlValid ? (
                  <p className="mt-2 text-center text-[11px] text-amber-600">
                    Cole o link do Google ao lado para ativar este bloco para clientes reais.
                  </p>
                ) : null}
              </div>
            ) : (
              <p className="mt-4 text-[11px] text-slate-400">
                Convite do Google está desativado.
              </p>
            )}
          </div>
        ) : (
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 text-center shadow-[0_4px_20px_rgba(15,23,42,0.05)]">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-blue-600">
              <CheckCircle2 size={26} />
            </div>
            <h3 className="mt-3 text-base font-semibold text-slate-900">
              {form.negativeThankYouTitle}
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              {form.negativeThankYouMessage}
            </p>
            <div className="mt-5 rounded-xl border border-dashed border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[11px] text-slate-500">
              O botão do Google <strong>não aparece</strong> para notas menores que{" "}
              {form.googleMinRating} estrelas. O feedback vai para o alerta interno da gestão.
            </div>
          </div>
        )}

        {/* Save Button (matching bottom-right blue button in screenshot 1) */}
        {canEdit ? (
          <div className="flex justify-end pt-1">
            <button
              type="button"
              disabled={isPending}
              onClick={handleSave}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#3B5BFF] px-5 py-2 text-sm font-medium text-white shadow-xs transition-colors hover:bg-[#2F4CE6] disabled:opacity-50"
            >
              {statusMsg?.type === "ok" ? <Check size={15} /> : null}
              {isPending ? "Salvando..." : "Salvar"}
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
