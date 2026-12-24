"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import {
  AlertTriangle,
  ArrowRightLeft,
  Bot,
  Megaphone,
  PauseCircle,
  PlayCircle,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Unplug,
} from "lucide-react";
import { Button, Field, Input, Textarea } from "@/components/ui";
import {
  connectMarketingWhatsAppInstance,
  disconnectMarketingWhatsAppInstance,
  saveMarketingWhatsAppSettings,
  syncMarketingWhatsAppInstance,
} from "@/app/actions/whatsapp";
import { pauseMarketingQueueAction, resumeMarketingQueueAction } from "@/app/actions/marketing";
import type { MarketingWhatsAppLive, WhatsAppLive } from "@/lib/whatsapp-live";
import {
  buildMarketingHandoffReply,
  computeEffectiveDailyLimit,
  DEFAULT_MARKETING_HANDOFF_TEMPLATE,
  DEFAULT_OPT_OUT_CONFIRMATION,
  normalizeWhatsAppLinkDigits,
  type MarketingAiScopeMode,
} from "@/lib/whatsapp-marketing-line";
import { cn, displayPhoneBR } from "@/lib/utils";

export type MarketingServiceOption = {
  id: string;
  name: string;
  categoryName?: string | null;
};

export function MarketingWhatsAppConnect({
  initial,
  serverReady,
  salonName,
  services,
}: {
  initial: MarketingWhatsAppLive;
  serverReady: boolean;
  salonName: string;
  services: MarketingServiceOption[];
}) {
  const [live, setLive] = useState<MarketingWhatsAppLive>(initial);
  const [pending, setPending] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [saving, startSave] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [enabled, setEnabled] = useState(initial.config.enabled);
  const [fallbackToPrimary, setFallbackToPrimary] = useState(initial.config.fallbackToPrimary);
  const [aiEnabled, setAiEnabled] = useState(initial.config.aiEnabled);
  const [aiScopeMode, setAiScopeMode] = useState<MarketingAiScopeMode>(initial.config.aiScopeMode);
  const [campaignServiceIds, setCampaignServiceIds] = useState<string[]>(initial.config.campaignServiceIds);
  const [campaignKeywords, setCampaignKeywords] = useState(initial.config.campaignKeywords);
  const [campaignInstructions, setCampaignInstructions] = useState(initial.config.campaignInstructions);
  const [officialPhoneOverride, setOfficialPhoneOverride] = useState(initial.config.officialPhoneOverride);
  const [handoffMessageTemplate, setHandoffMessageTemplate] = useState(initial.config.handoffMessageTemplate);

  // Anti-ban guardrails
  const [dailyLimit, setDailyLimit] = useState(initial.config.dailyLimit);
  const [warmupEnabled, setWarmupEnabled] = useState(initial.config.warmupEnabled);
  const [minDelaySec, setMinDelaySec] = useState(initial.config.minDelaySec);
  const [maxDelaySec, setMaxDelaySec] = useState(initial.config.maxDelaySec);
  const [maxConsecutiveErrors, setMaxConsecutiveErrors] = useState(initial.config.maxConsecutiveErrors);
  const [maxDisconnects24h, setMaxDisconnects24h] = useState(initial.config.maxDisconnects24h);
  const [autoOptOutEnabled, setAutoOptOutEnabled] = useState(initial.config.autoOptOutEnabled);
  const [optOutConfirmationText, setOptOutConfirmationText] = useState(initial.config.optOutConfirmationText);

  useEffect(() => {
    let cancelled = false;
    async function tick() {
      const response = await fetch("/api/whatsapp/live", { cache: "no-store" });
      if (!response.ok || cancelled) return;
      const next = (await response.json()) as WhatsAppLive;
      if (!cancelled && next.marketing) {
        setLive((prev) => ({
          ...prev,
          connected: next.marketing.connected,
          instance: next.marketing.instance,
          state: next.marketing.state,
          qr: next.marketing.qr,
          number: next.marketing.number,
          webhookUrl: next.marketing.webhookUrl,
          health: next.marketing.health,
          resolvedOfficialDigits: next.marketing.resolvedOfficialDigits,
        }));
      }
    }
    const wait = live.state === "connecting" ? 3000 : 10000;
    const timer = window.setInterval(() => void tick(), wait);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [live.state]);

  const effectiveOfficialDigits = useMemo(() => {
    const manual = normalizeWhatsAppLinkDigits(officialPhoneOverride);
    return manual || live.resolvedOfficialDigits;
  }, [officialPhoneOverride, live.resolvedOfficialDigits]);

  const effectiveDaily = useMemo(
    () => computeEffectiveDailyLimit({ dailyLimit, warmupEnabled }, live.health.warmupStartedAt),
    [dailyLimit, warmupEnabled, live.health.warmupStartedAt],
  );

  const selectedCampaignServiceNames = useMemo(() => {
    const idSet = new Set(campaignServiceIds);
    return services.filter((s) => idSet.has(s.id)).map((s) => s.name);
  }, [services, campaignServiceIds]);

  const sampleOutOfScopeService = useMemo(() => {
    const idSet = new Set(campaignServiceIds);
    const other = services.find((s) => !idSet.has(s.id));
    return other?.name || "Manicure";
  }, [services, campaignServiceIds]);

  const handoffPreview = useMemo(() => {
    return buildMarketingHandoffReply({
      salonName,
      requestedServices: [sampleOutOfScopeService],
      campaignServices: selectedCampaignServiceNames.length ? selectedCampaignServiceNames : ["Depilação"],
      officialDigits: effectiveOfficialDigits || "5511999999999",
      config: { handoffMessageTemplate },
    });
  }, [salonName, sampleOutOfScopeService, selectedCampaignServiceNames, effectiveOfficialDigits, handoffMessageTemplate]);

  function toggleService(id: string) {
    setCampaignServiceIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  }

  async function connect() {
    setPending(true);
    setError(null);
    setNotice(null);
    const result = await connectMarketingWhatsAppInstance();
    if (result && "error" in result && typeof result.error === "string") {
      setError(result.error);
    } else if (result && "ok" in result && result.ok) {
      const nextState = result.state ?? "connecting";
      setLive((current) => ({
        ...current,
        qr: nextState === "open" ? null : result.qr ?? current.qr,
        state: nextState,
        connected: nextState === "open",
        number: result.number ?? current.number,
        webhookUrl: result.webhookUrl || current.webhookUrl,
      }));
      if (result.warning) setError(result.warning);
      else if (nextState === "open") setNotice("WhatsApp de Marketing (Número B) já conectado e sincronizado.");
    }
    setPending(false);
  }

  async function syncWebhook() {
    setSyncing(true);
    setError(null);
    setNotice(null);
    const result = await syncMarketingWhatsAppInstance();
    if (result && "error" in result && typeof result.error === "string") {
      setError(result.error);
    } else if (result && "ok" in result && result.ok) {
      setLive((current) => ({
        ...current,
        instance: result.instance,
        state: result.state,
        connected: result.state === "open",
        qr: result.state === "open" ? null : current.qr,
        number: result.number ?? current.number,
        webhookUrl: result.webhookUrl,
      }));
      setNotice(
        result.state === "open"
          ? "Webhook do Número B sincronizado e conexão confirmada."
          : "Webhook do Número B sincronizado. Leia o QR Code para parear.",
      );
    }
    setSyncing(false);
  }

  async function disconnect() {
    setPending(true);
    setError(null);
    setNotice(null);
    await disconnectMarketingWhatsAppInstance();
    setLive((current) => ({ ...current, state: "close", connected: false, qr: null, number: null }));
    setNotice("WhatsApp de Marketing (Número B) desconectado.");
    setPending(false);
  }

  async function togglePause(shouldPause: boolean) {
    setPending(true);
    setError(null);
    setNotice(null);
    const res = shouldPause ? await pauseMarketingQueueAction() : await resumeMarketingQueueAction();
    if (res && "error" in res && res.error) {
      setError(res.error);
    } else {
      setLive((current) => ({
        ...current,
        health: {
          ...current.health,
          paused: shouldPause,
          pauseReason: shouldPause ? "Fila pausada manualmente pelo salão." : null,
          consecutiveErrors: shouldPause ? current.health.consecutiveErrors : 0,
        },
      }));
      setNotice(shouldPause ? "Fila de campanhas pausada." : "Fila de campanhas retomada com intervalo humano.");
    }
    setPending(false);
  }

  function saveRules() {
    setError(null);
    setNotice(null);
    startSave(async () => {
      const form = new FormData();
      form.set("enabled", enabled ? "1" : "0");
      form.set("fallbackToPrimary", fallbackToPrimary ? "1" : "0");
      form.set("aiEnabled", aiEnabled ? "1" : "0");
      form.set("aiScopeMode", aiScopeMode);
      form.set("campaignServiceIds", JSON.stringify(campaignServiceIds));
      form.set("campaignKeywords", campaignKeywords);
      form.set("campaignInstructions", campaignInstructions);
      form.set("officialPhoneOverride", officialPhoneOverride);
      form.set("handoffMessageTemplate", handoffMessageTemplate);
      form.set("dailyLimit", String(dailyLimit));
      form.set("warmupEnabled", warmupEnabled ? "1" : "0");
      form.set("minDelaySec", String(minDelaySec));
      form.set("maxDelaySec", String(Math.max(minDelaySec, maxDelaySec)));
      form.set("maxConsecutiveErrors", String(maxConsecutiveErrors));
      form.set("maxDisconnects24h", String(maxDisconnects24h));
      form.set("autoOptOutEnabled", autoOptOutEnabled ? "1" : "0");
      form.set("optOutConfirmationText", optOutConfirmationText);

      const result = await saveMarketingWhatsAppSettings(form);
      if (result && "error" in result && result.error) {
        setError(result.error);
        return;
      }
      setNotice("Regras de campanha, travas anti-bloqueio e transferência inteligente do Número B salvas.");
    });
  }

  const connected = live.state === "open";
  const busy = pending || syncing || saving;
  const drops24h = live.health.disconnects24h.length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Megaphone size={18} className="text-wine" />
            <h2 className="font-display text-2xl">WhatsApp de Marketing e Campanhas (Número B)</h2>
          </div>
          <p className="mt-1 text-sm text-ink-soft">
            Conecte um segundo WhatsApp dedicado a campanhas do Meta Ads, disparos em fila segura e reativação de clientes — mantendo o WhatsApp Oficial (Número A) isolado e protegido.
          </p>
        </div>
        <span
          className={cn(
            "rounded-full px-2.5 py-1 text-xs font-semibold",
            connected ? "bg-emerald-50 text-emerald-700" : "bg-sand text-ink-soft",
          )}
        >
          {connected ? "Número B conectado" : "Número B desconectado"}
        </span>
      </div>

      {/* Alerta de Saúde / Quedas / Fila Pausada */}
      {live.health.paused || drops24h > 0 ? (
        <div
          className={cn(
            "flex flex-wrap items-start justify-between gap-3 rounded-2xl border p-4 text-sm",
            live.health.paused
              ? "border-amber-300 bg-amber-50 text-amber-950"
              : "border-orange-200 bg-orange-50/70 text-orange-950",
          )}
        >
          <div className="flex min-w-0 flex-1 items-start gap-2.5">
            <AlertTriangle size={18} className="mt-0.5 shrink-0" />
            <div className="space-y-1">
              <p className="font-semibold">
                {live.health.paused
                  ? "Fila de campanhas pausada automaticamente"
                  : `${drops24h} desconex${drops24h === 1 ? "ão" : "ões"} detectada${drops24h === 1 ? "" : "s"} no Número B nas últimas 24h`}
              </p>
              <p className="text-xs leading-relaxed">
                {live.health.pauseReason ||
                  "Monitoramos o evento connection.update da Evolution. Se o chip de marketing cair, o WhatsApp Oficial (A) segue operando normalmente."}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 gap-2">
            {live.health.paused ? (
              <Button type="button" variant="outline" disabled={busy} onClick={() => void togglePause(false)}>
                <PlayCircle size={15} />
                Retomar fila
              </Button>
            ) : (
              <Button type="button" variant="outline" disabled={busy} onClick={() => void togglePause(true)}>
                <PauseCircle size={15} />
                Pausar fila
              </Button>
            )}
          </div>
        </div>
      ) : null}

      {/* Conexão QR do Número B */}
      <div className="space-y-3 rounded-2xl border border-line bg-sand/30 p-4">
        <div
          className={cn(
            "rounded-xl px-3 py-2 text-sm",
            connected ? "bg-emerald-50 text-emerald-800" : serverReady ? "bg-amber-50 text-amber-900" : "bg-slate-100 text-ink-soft",
          )}
        >
          {!serverReady
            ? "Servidor Evolution ainda não foi configurado na plataforma."
            : connected
              ? `Número B conectado${live.number ? ` · ${displayPhoneBR(live.number)}` : ""}`
              : "Aguardando leitura do QR Code do chip/WhatsApp de campanhas"}
        </div>

        {serverReady ? (
          connected ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-soft">
                <span className="inline-flex items-center gap-1.5">
                  <Smartphone size={14} />
                  Instância dedicada: <span className="font-mono text-ink">{live.instance}</span>
                </span>
                <span>Quedas (24h): {drops24h}</span>
                <span>Falhas seguidas: {live.health.consecutiveErrors}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" disabled={busy} onClick={syncWebhook}>
                  <RefreshCw size={15} className={syncing ? "animate-spin" : undefined} />
                  {syncing ? "Sincronizando..." : "Sincronizar webhook B"}
                </Button>
                <Button type="button" variant="danger" disabled={busy} onClick={disconnect}>
                  <Unplug size={15} />
                  Desconectar Número B
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {live.qr ? (
                <div className="rounded-2xl border border-line bg-white p-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={live.qr} alt="QR Code do WhatsApp de Marketing" className="mx-auto h-52 w-52" />
                </div>
              ) : (
                <div className="flex h-44 flex-col items-center justify-center rounded-2xl border border-dashed border-line bg-white/70 text-ink-soft">
                  <QrCode size={32} />
                  <p className="mt-2 text-sm">Gere o QR Code para parear o WhatsApp de campanhas (Número B).</p>
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                <Button type="button" disabled={busy} onClick={connect}>
                  <RefreshCw size={15} />
                  {live.qr ? "Atualizar QR do Número B" : "Conectar Número B (QR Code)"}
                </Button>
                <Button type="button" variant="outline" disabled={busy} onClick={syncWebhook}>
                  <RefreshCw size={15} className={syncing ? "animate-spin" : undefined} />
                  {syncing ? "Sincronizando..." : "Sincronizar webhook B"}
                </Button>
              </div>
            </div>
          )
        ) : null}
      </div>

      {/* Travas Anti-Bloqueio Evolution */}
      <div className="space-y-4 rounded-2xl border border-line bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck size={18} className="text-emerald-700" />
            <h3 className="font-display text-lg">Travas Anti-Bloqueio e Fila Segura (Concorrência 1)</h3>
          </div>
          <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-800">
            Teto efetivo hoje: {effectiveDaily.limit}/dia
          </span>
        </div>

        <p className="text-xs text-ink-soft">
          Os disparos entram em fila única (concorrência 1, nunca simultâneos) com intervalo humano aleatório, limite diário escalonado, pausa automática em caso de erro/queda e descadastro global instantâneo.
        </p>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Limite diário (msgs/dia)">
            <Input
              type="number"
              min={5}
              max={500}
              value={dailyLimit}
              onChange={(e) => setDailyLimit(Number(e.target.value) || 30)}
            />
          </Field>
          <Field label="Delay mínimo (segundos)">
            <Input
              type="number"
              min={10}
              max={300}
              value={minDelaySec}
              onChange={(e) => setMinDelaySec(Number(e.target.value) || 25)}
            />
          </Field>
          <Field label="Delay máximo (segundos)">
            <Input
              type="number"
              min={15}
              max={600}
              value={maxDelaySec}
              onChange={(e) => setMaxDelaySec(Number(e.target.value) || 75)}
            />
          </Field>
          <Field label="Pausar após (falhas / quedas)">
            <div className="grid grid-cols-2 gap-1.5">
              <Input
                type="number"
                min={1}
                max={10}
                value={maxConsecutiveErrors}
                onChange={(e) => setMaxConsecutiveErrors(Number(e.target.value) || 3)}
                title="Falhas seguidas para pausar"
              />
              <Input
                type="number"
                min={1}
                max={10}
                value={maxDisconnects24h}
                onChange={(e) => setMaxDisconnects24h(Number(e.target.value) || 3)}
                title="Quedas em 24h para pausar"
              />
            </div>
            <span className="mt-1 block text-[11px] text-ink-soft">Falhas seguidas · Quedas 24h</span>
          </Field>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2">
          <label className="flex cursor-pointer items-start justify-between gap-3 rounded-xl border border-line bg-sand/40 px-3.5 py-2.5 text-sm">
            <span>
              <span className="block font-medium">Aquecimento gradual (warmup 14 dias)</span>
              <span className="mt-0.5 block text-xs text-ink-soft">
                Escala automática: 20/dia (dias 1–3) → 40/dia (dias 4–7) → 70/dia (dias 8–14) até atingir seu limite.
              </span>
            </span>
            <input
              type="checkbox"
              checked={warmupEnabled}
              onChange={(e) => setWarmupEnabled(e.target.checked)}
              className="mt-1 h-4 w-4 accent-wine"
            />
          </label>

          <label className="flex cursor-pointer items-start justify-between gap-3 rounded-xl border border-line bg-sand/40 px-3.5 py-2.5 text-sm">
            <span>
              <span className="block font-medium">Opt-out instantâneo e global</span>
              <span className="mt-0.5 block text-xs text-ink-soft">
                Palavras como &ldquo;parar&rdquo;, &ldquo;sair&rdquo; ou &ldquo;não quero&rdquo; bloqueiam campanhas no Número B e no Oficial A imediatamente.
              </span>
            </span>
            <input
              type="checkbox"
              checked={autoOptOutEnabled}
              onChange={(e) => setAutoOptOutEnabled(e.target.checked)}
              className="mt-1 h-4 w-4 accent-wine"
            />
          </label>
        </div>

        {autoOptOutEnabled ? (
          <Field label="Resposta automática ao receber pedido de saída / opt-out (opcional)">
            <Textarea
              rows={2}
              value={optOutConfirmationText}
              onChange={(e) => setOptOutConfirmationText(e.target.value)}
              placeholder={DEFAULT_OPT_OUT_CONFIRMATION}
            />
          </Field>
        ) : null}
      </div>

      {/* Regras de Roteamento & IA Inteligente */}
      <div className="space-y-4 rounded-2xl border border-line bg-white p-4">
        <div className="flex items-center gap-2">
          <Bot size={18} className="text-wine" />
          <h3 className="font-display text-lg">IA no Número B e Transferência Inteligente para o Oficial (Número A)</h3>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2">
          <label className="flex cursor-pointer items-start justify-between gap-3 rounded-xl border border-line bg-sand/40 px-3.5 py-2.5 text-sm">
            <span>
              <span className="block font-medium">Disparar campanhas pelo Número B</span>
              <span className="mt-0.5 block text-xs text-ink-soft">
                Listas do módulo Marketing saem automaticamente por este número quando conectado.
              </span>
            </span>
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
              className="mt-1 h-4 w-4 accent-wine"
            />
          </label>

          <label className="flex cursor-pointer items-start justify-between gap-3 rounded-xl border border-line bg-sand/40 px-3.5 py-2.5 text-sm">
            <span>
              <span className="block font-medium">Contingência no Oficial A (não recomendado)</span>
              <span className="mt-0.5 block text-xs text-ink-soft">
                Desativado por segurança: se o Número B cair, a fila pausa em vez de arriscar o Número Oficial A.
              </span>
            </span>
            <input
              type="checkbox"
              checked={fallbackToPrimary}
              onChange={(e) => setFallbackToPrimary(e.target.checked)}
              className="mt-1 h-4 w-4 accent-wine"
            />
          </label>
        </div>

        <label className="flex cursor-pointer items-start justify-between gap-3 rounded-xl border border-wine/25 bg-wine/5 px-3.5 py-3 text-sm">
          <span>
            <span className="block font-semibold text-ink">Recepcionista IA ativa no Número B</span>
            <span className="mt-0.5 block text-xs text-ink-soft">
              A IA responde de forma natural e curta (sem textões nem links agressivos na 1ª resposta), tira dúvidas e agenda direto na agenda.
            </span>
          </span>
          <input
            type="checkbox"
            checked={aiEnabled}
            onChange={(e) => setAiEnabled(e.target.checked)}
            className="mt-1 h-4 w-4 accent-wine"
          />
        </label>

        {aiEnabled ? (
          <div className="space-y-4 border-t border-line pt-4">
            <div className="space-y-2">
              <p className="text-sm font-medium">Como a IA deve agir quando a cliente pedir outro serviço no Número B?</p>
              <div className="grid gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setAiScopeMode("campaign_only")}
                  className={cn(
                    "rounded-xl border p-3 text-left transition",
                    aiScopeMode === "campaign_only"
                      ? "border-wine bg-wine/5"
                      : "border-line hover:bg-sand/50",
                  )}
                >
                  <p className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                    <ArrowRightLeft size={14} className="text-wine" />
                    Handoff inteligente para o Oficial A (Recomendado)
                  </p>
                  <p className="mt-1 text-xs text-ink-soft">
                    Atende e agenda no Número B os serviços da campanha escolhidos abaixo. Se a cliente pedir outro serviço (ex.: Manicure), acolhe e envia o link direto com mensagem pronta para o Número Oficial A sem perder a cliente.
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => setAiScopeMode("all_services")}
                  className={cn(
                    "rounded-xl border p-3 text-left transition",
                    aiScopeMode === "all_services"
                      ? "border-wine bg-wine/5"
                      : "border-line hover:bg-sand/50",
                  )}
                >
                  <p className="text-sm font-semibold text-ink">Atender todos os serviços no Número B</p>
                  <p className="mt-1 text-xs text-ink-soft">
                    A IA tira dúvidas e agenda qualquer serviço ativo do salão diretamente no Número B, sem direcionar para o Número Oficial A.
                  </p>
                </button>
              </div>
            </div>

            {aiScopeMode === "campaign_only" ? (
              <>
                <div className="space-y-2">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="text-sm font-medium">
                      Serviços liberados nas campanhas do Número B ({campaignServiceIds.length} selecionado{campaignServiceIds.length === 1 ? "" : "s"})
                    </p>
                    {campaignServiceIds.length > 0 ? (
                      <button
                        type="button"
                        onClick={() => setCampaignServiceIds([])}
                        className="text-xs font-medium text-wine hover:underline"
                      >
                        Limpar seleção
                      </button>
                    ) : null}
                  </div>
                  <p className="text-xs text-ink-soft">
                    Exemplo: marque <strong>Depilação</strong> e <strong>Depilação a Laser</strong>. Leads desses serviços serão atendidas e agendadas no Número B; quem pedir <strong>Manicure</strong> recebe o link direto do WhatsApp Oficial A.
                  </p>
                  {services.length ? (
                    <div className="grid max-h-52 gap-1.5 overflow-y-auto rounded-xl border border-line bg-sand/20 p-2.5 sm:grid-cols-2">
                      {services.map((svc) => {
                        const checked = campaignServiceIds.includes(svc.id);
                        return (
                          <label
                            key={svc.id}
                            className={cn(
                              "flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-2 text-xs transition",
                              checked
                                ? "border-wine bg-wine/10 font-medium text-ink"
                                : "border-line bg-white text-ink-soft hover:text-ink",
                            )}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleService(svc.id)}
                              className="h-3.5 w-3.5 accent-wine"
                            />
                            <span className="min-w-0 truncate">{svc.name}</span>
                          </label>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-xs text-ink-soft">Cadastre serviços ativos para selecionar o escopo da campanha.</p>
                  )}
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Palavras-chave extras da campanha (opcional)">
                    <Input
                      value={campaignKeywords}
                      onChange={(e) => setCampaignKeywords(e.target.value)}
                      placeholder="Ex.: combo laser, meta ads, avaliação gratuita"
                    />
                  </Field>
                  <Field label="Número Oficial (A) para o link de transferência">
                    <Input
                      value={officialPhoneOverride}
                      onChange={(e) => setOfficialPhoneOverride(e.target.value)}
                      placeholder={
                        live.resolvedOfficialDigits
                          ? `Automático: ${displayPhoneBR(live.resolvedOfficialDigits)}`
                          : "Ex.: 11999999999"
                      }
                    />
                    <span className="mt-1 block text-[11px] text-ink-soft">
                      {effectiveOfficialDigits
                        ? `Link ativo: https://wa.me/${effectiveOfficialDigits}`
                        : "Conecte o WhatsApp Oficial A ou preencha o telefone do salão."}
                    </span>
                  </Field>
                </div>

                <Field label="Mensagem de transferência para o Número Oficial A (opcional)">
                  <Textarea
                    rows={3}
                    value={handoffMessageTemplate}
                    onChange={(e) => setHandoffMessageTemplate(e.target.value)}
                    placeholder={DEFAULT_MARKETING_HANDOFF_TEMPLATE}
                  />
                  <span className="mt-1 block text-[11px] text-ink-soft">
                    Variáveis disponíveis: <code>{"{{servico}}"}</code>, <code>{"{{campanha}}"}</code>,{" "}
                    <code>{"{{salao}}"}</code>, <code>{"{{link}}"}</code>. Deixe em branco para usar o modelo padrão.
                  </span>
                </Field>

                {/* Live Handoff Preview */}
                <div className="rounded-xl border border-line bg-sand/40 p-3 text-xs">
                  <p className="font-semibold text-ink">
                    Prévia automática se a cliente pedir &ldquo;{sampleOutOfScopeService}&rdquo; no Número B:
                  </p>
                  <p className="mt-1.5 whitespace-pre-wrap break-all leading-relaxed text-ink-soft">
                    {handoffPreview}
                  </p>
                </div>
              </>
            ) : null}

            <Field label="Instruções extras da IA exclusivas para o Número B (opcional)">
              <Textarea
                rows={2}
                value={campaignInstructions}
                onChange={(e) => setCampaignInstructions(e.target.value)}
                placeholder="Ex.: Campanha do Instagram de Depilação: informe o pacote promocional de 3 sessões e ofereça horários com a esteticista."
              />
            </Field>
          </div>
        ) : null}

        <div className="flex justify-end">
          <Button type="button" disabled={busy} onClick={saveRules}>
            {saving ? "Salvando..." : "Salvar configurações do Número B"}
          </Button>
        </div>
      </div>

      {notice ? <p className="text-sm font-medium text-emerald-700">{notice}</p> : null}
      {error ? <p className="text-sm font-medium text-red-600">{error}</p> : null}
    </div>
  );
}
