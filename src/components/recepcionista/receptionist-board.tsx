"use client";

import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BookOpen, Bot, ImageIcon, X } from "lucide-react";
import { Button, Card, Field, Input, Select, Textarea } from "@/components/ui";
import { saveReceptionist, testReceptionist } from "@/app/actions/receptionist";
import { saveServiceKnowledge } from "@/app/actions/services";
import { ServiceKnowledgeEditor } from "@/components/servicos/service-knowledge-editor";
import { readProductPhoto } from "@/lib/product-photo";
import {
  defaultServiceKnowledge,
  isServiceKnowledgeActive,
  serializeServiceKnowledge,
  type ServiceKnowledge,
} from "@/lib/service-knowledge";
import { settingsPath } from "@/lib/settings";
import {
  RECEPTIONIST_FEATURES,
  RECEPTIONIST_PRESETS,
  emojiLabel,
  personalityLabel,
  receptionistPreset,
  receptionistPresetId,
  styleLabel,
  type ReceptionistCatalog,
  type ReceptionistConfig,
  type ReceptionistEmoji,
  type ReceptionistFeatureKey,
  type ReceptionistPersonality,
  type ReceptionistStyle,
} from "@/lib/receptionist";
import type { TenantAiQuota } from "@/lib/plan-limits";
import { cn } from "@/lib/utils";

type ChatItem = { role: "user" | "assistant"; text: string };

function AvatarPreview({ name, avatarUrl }: { name: string; avatarUrl: string | null }) {
  const preset = receptionistPresetId(avatarUrl);
  const color = preset ? receptionistPreset(preset)?.color : null;
  if (avatarUrl && !avatarUrl.startsWith("preset:")) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={avatarUrl} alt="" className="h-16 w-16 rounded-full object-cover" />
    );
  }
  return (
    <div
      className="flex h-16 w-16 items-center justify-center rounded-full text-lg font-semibold text-white"
      style={{ background: color ?? "#7C3AED" }}
    >
      {name.slice(0, 1).toUpperCase()}
    </div>
  );
}

export type MarketingReceptionistSummary = {
  connected: boolean;
  number: string | null;
  aiEnabled: boolean;
  aiScopeMode: "campaign_only" | "all_services";
  campaignServiceNames: string[];
  officialReady: boolean;
};

export function ReceptionistBoard({
  config,
  catalog,
  salonName,
  whatsappConnected,
  marketingSummary,
  aiQuota,
  canEdit,
}: {
  config: ReceptionistConfig;
  catalog: ReceptionistCatalog;
  salonName: string;
  whatsappConnected: boolean;
  marketingSummary?: MarketingReceptionistSummary;
  aiQuota?: TenantAiQuota;
  canEdit: boolean;
}) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [enabled, setEnabled] = useState(config.enabled);
  const [name, setName] = useState(config.name);
  const [avatarUrl, setAvatarUrl] = useState(config.avatarUrl ?? "preset:luna");
  const [style, setStyle] = useState<ReceptionistStyle>(config.style);
  const [personality, setPersonality] = useState<ReceptionistPersonality>(config.personality);
  const [emoji, setEmoji] = useState<ReceptionistEmoji>(config.emoji);
  const [instructions, setInstructions] = useState(config.instructions);
  const [features, setFeatures] = useState<Record<ReceptionistFeatureKey, boolean>>({
    canBook: config.canBook,
    canCheckAvailability: config.canCheckAvailability,
    canInformPrices: config.canInformPrices,
    canCheckOwnAppointments: config.canCheckOwnAppointments,
    canHandover: config.canHandover,
  });
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();
  const [testing, startTest] = useTransition();
  const [testLine, setTestLine] = useState<"primary" | "marketing">("primary");
  const [draft, setDraft] = useState("");
  const [chat, setChat] = useState<ChatItem[]>([
    {
      role: "assistant",
      text: `Oi! Sou a ${config.name}, recepcionista do ${salonName}. Como posso te ajudar hoje?`,
    },
  ]);

  // Inline Service Knowledge Base quick-editor state
  const [kbService, setKbService] = useState<ReceptionistCatalog["services"][number] | null>(null);
  const [kbDraft, setKbDraft] = useState<ServiceKnowledge>(defaultServiceKnowledge());
  const [kbAftercare, setKbAftercare] = useState("");
  const [kbError, setKbError] = useState<string | null>(null);
  const [kbSaving, startKbSave] = useTransition();

  function openKnowledgeEditor(svc: ReceptionistCatalog["services"][number]) {
    setKbService(svc);
    setKbDraft(svc.knowledge ? { ...svc.knowledge, faq: svc.knowledge.faq.map((f) => ({ ...f })) } : defaultServiceKnowledge());
    setKbAftercare(svc.aftercare ?? "");
    setKbError(null);
  }

  function handleSaveKnowledge() {
    if (!kbService?.id) return;
    setKbError(null);
    startKbSave(async () => {
      const form = new FormData();
      form.set("serviceId", kbService.id!);
      form.set("aiKnowledgeJson", serializeServiceKnowledge(kbDraft));
      form.set("aftercare", kbAftercare);
      const res = await saveServiceKnowledge(form);
      if (res && "error" in res && res.error) {
        setKbError(res.error);
        return;
      }
      setKbService(null);
      router.refresh();
    });
  }

  const filledKnowledgeCount = catalog.services.filter((svc) =>
    isServiceKnowledgeActive(svc.knowledge ?? defaultServiceKnowledge(), svc.aftercare),
  ).length;

  function toggleFeature(key: ReceptionistFeatureKey) {
    setFeatures((current) => ({ ...current, [key]: !current[key] }));
  }

  function persist() {
    setError(null);
    setSaved(false);
    startTransition(async () => {
      const form = new FormData();
      form.set("enabled", enabled ? "1" : "0");
      form.set("name", name);
      form.set("avatarUrl", avatarUrl);
      form.set("style", style);
      form.set("personality", personality);
      form.set("emoji", emoji);
      form.set("instructions", instructions);
      for (const item of RECEPTIONIST_FEATURES) {
        form.set(item.key, features[item.key] ? "1" : "0");
      }
      const result = await saveReceptionist(form);
      if (result && "error" in result && result.error) {
        setError(result.error);
        return;
      }
      setSaved(true);
    });
  }

  function sendTest() {
    const message = draft.trim();
    if (!message) return;
    setDraft("");
    setChat((current) => [...current, { role: "user", text: message }]);
    startTest(async () => {
      const form = new FormData();
      form.set("message", message);
      form.set("name", name);
      form.set("style", style);
      form.set("personality", personality);
      form.set("emoji", emoji);
      form.set("instructions", instructions);
      for (const item of RECEPTIONIST_FEATURES) {
        form.set(item.key, features[item.key] ? "1" : "0");
      }
      form.set("history", JSON.stringify(chat));
      form.set("whatsAppLine", testLine);
      const result = await testReceptionist(form);
      setChat((current) => [
        ...current,
        {
          role: "assistant",
          text:
            result && "text" in result && result.text
              ? result.text
              : result && "error" in result && result.error
                ? result.error
                : "Não consegui responder agora.",
        },
      ]);
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl">Recepcionista</h1>
          <p className="mt-1 text-sm text-ink-soft">
            Atendente virtual no WhatsApp do salão. Agenda novos horários com status <strong>Agendado pela IA</strong> para conferência e transfere cancelamentos ou trocas para a equipe.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={cn(
              "rounded-full px-2.5 py-1 text-xs font-semibold",
              enabled ? "bg-emerald-50 text-emerald-700" : "bg-sand text-ink-soft",
            )}
          >
            {enabled ? "Ligada" : "Desligada"}
          </span>
        </div>
      </div>

      {aiQuota && aiQuota.limit !== null ? (
        <div
          className={cn(
            "rounded-2xl border px-4 py-3.5",
            aiQuota.exhausted
              ? "border-rose-200 bg-rose-50/70"
              : aiQuota.nearLimit
                ? "border-amber-200 bg-amber-50/70"
                : "border-line bg-white",
          )}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="font-medium text-ink">
              Franquia mensal de IA · Plano {aiQuota.planName}{" "}
              <span className="font-normal text-ink-soft">({aiQuota.monthLabel})</span>
            </div>
            <div className="font-mono font-semibold text-ink tabular-nums">
              {aiQuota.limit === 0
                ? "IA não incluída no plano"
                : `${aiQuota.used.toLocaleString("pt-BR")} / ${aiQuota.limit.toLocaleString("pt-BR")} mensagens`}
            </div>
          </div>
          {aiQuota.limit > 0 ? (
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-sand">
              <div
                className={cn(
                  "h-full rounded-full transition-all duration-200",
                  aiQuota.exhausted
                    ? "bg-rose-600"
                    : aiQuota.nearLimit
                      ? "bg-amber-500"
                      : "bg-emerald-600",
                )}
                style={{ width: `${aiQuota.percent ?? 0}%` }}
              />
            </div>
          ) : null}
          {aiQuota.message ? (
            <p className="mt-2 text-xs text-ink-soft">{aiQuota.message}</p>
          ) : aiQuota.remaining !== null ? (
            <p className="mt-1.5 text-[11px] text-ink-soft tabular-nums">
              Restam {aiQuota.remaining.toLocaleString("pt-BR")} mensagens automáticas neste mês. Renova todo dia 1º.
            </p>
          ) : null}
        </div>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(20rem,26rem)]">
        <Card className="space-y-5">
          <label className="flex items-start justify-between gap-4 rounded-xl border border-line bg-sand/50 px-4 py-3">
            <span>
              <span className="block text-sm font-medium">Atendimento automático</span>
              <span className="mt-0.5 block text-xs text-ink-soft">
                Com o WhatsApp conectado, ela só fala depois que a cliente manda mensagem. Se alguém da equipe enviar no Inbox, ela pausa.
              </span>
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={enabled}
              disabled={!canEdit}
              onClick={() => setEnabled((value) => !value)}
              className={cn("relative mt-1 h-6 w-11 shrink-0 rounded-full transition", enabled ? "bg-wine" : "bg-slate-300")}
            >
              <span className={cn("absolute top-0.5 h-5 w-5 rounded-full bg-white transition", enabled ? "left-5" : "left-0.5")} />
            </button>
          </label>

          {!whatsappConnected ? (
            <p className="text-sm text-ink-soft">
              WhatsApp Oficial desconectado.{" "}
              <Link href={settingsPath("whatsapp")} className="font-medium text-wine">
                Conectar em Configurações
              </Link>
            </p>
          ) : null}

          {marketingSummary ? (
            <div className="rounded-xl border border-line bg-sand/35 px-4 py-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-ink">
                  WhatsApp de Marketing (Número B):{" "}
                  <span className={marketingSummary.connected ? "text-emerald-700" : "text-ink-soft"}>
                    {marketingSummary.connected ? "Conectado" : "Desconectado"}
                  </span>
                  {" · "}
                  <span className={marketingSummary.aiEnabled ? "text-wine" : "text-ink-soft"}>
                    {marketingSummary.aiEnabled ? "IA ativa" : "IA desligada"}
                  </span>
                </span>
                <Link href={settingsPath("whatsapp")} className="font-medium text-wine hover:underline">
                  Configurar Número B
                </Link>
              </div>
              <p className="mt-1 text-ink-soft">
                {marketingSummary.aiScopeMode === "campaign_only"
                  ? marketingSummary.campaignServiceNames.length
                    ? `Campanha focada em: ${marketingSummary.campaignServiceNames.join(", ")}. Outros serviços são direcionados automaticamente com link pronto para o WhatsApp Oficial A.`
                    : "Modo de transferência inteligente selecionado — escolha os serviços da campanha em Configurações → WhatsApp."
                  : "Atendendo e agendando todos os serviços do catálogo também no Número B."}
              </p>
            </div>
          ) : null}

          <div className="space-y-2.5">
            <div>
              <p className="text-sm font-medium">Funções da IA</p>
              <p className="text-xs text-ink-soft">
                Ative ou desative o que a recepcionista pode fazer automaticamente no WhatsApp. Cancelamentos e trocas nunca são feitos pela IA.
              </p>
            </div>
            <div className="divide-y divide-line rounded-xl border border-line bg-white">
              {RECEPTIONIST_FEATURES.map((item) => {
                const active = features[item.key];
                return (
                  <label
                    key={item.key}
                    className="flex cursor-pointer items-start justify-between gap-4 px-4 py-3"
                  >
                    <span>
                      <span className="block text-sm font-medium">{item.label}</span>
                      <span className="mt-0.5 block text-xs text-ink-soft">{item.description}</span>
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={active}
                      disabled={!canEdit}
                      onClick={() => toggleFeature(item.key)}
                      className={cn(
                        "relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition",
                        active ? "bg-wine" : "bg-slate-300",
                        !canEdit && "opacity-60",
                      )}
                    >
                      <span
                        className={cn(
                          "absolute top-0.5 h-5 w-5 rounded-full bg-white transition",
                          active ? "left-5" : "left-0.5",
                        )}
                      />
                    </button>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-4">
            <AvatarPreview name={name} avatarUrl={avatarUrl} />
            <div className="min-w-0">
              <p className="font-medium">{name || "Recepcionista"}</p>
              <p className="text-xs text-ink-soft">
                {styleLabel(style)} · {personalityLabel(personality)} · {emojiLabel(emoji)}
              </p>
            </div>
          </div>

          <Field label="Nome">
            <Input value={name} onChange={(event) => setName(event.target.value)} disabled={!canEdit} maxLength={40} />
          </Field>

          <div>
            <p className="mb-2 text-sm font-medium text-ink-soft">Avatar</p>
            <div className="flex flex-wrap gap-2">
              {RECEPTIONIST_PRESETS.map((preset) => {
                const active = avatarUrl === `preset:${preset.id}`;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    disabled={!canEdit}
                    onClick={() => setAvatarUrl(`preset:${preset.id}`)}
                    className={cn(
                      "flex items-center gap-2 rounded-full border px-2 py-1.5 text-sm",
                      active ? "border-wine bg-wine/5" : "border-line hover:bg-sand",
                    )}
                  >
                    <span className="h-7 w-7 rounded-full" style={{ background: preset.color }} />
                    {preset.label}
                  </button>
                );
              })}
              <button
                type="button"
                disabled={!canEdit}
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-2 rounded-full border border-line px-3 py-1.5 text-sm hover:bg-sand"
              >
                <ImageIcon size={14} />
                Enviar foto
              </button>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (!file) return;
                void readProductPhoto(file).then(setAvatarUrl).catch((err: Error) => setError(err.message));
              }}
            />
          </div>

          <div className="grid gap-3 md:grid-cols-3">
            <Field label="Estilo">
              <Select value={style} disabled={!canEdit} onChange={(event) => setStyle(event.target.value as ReceptionistStyle)}>
                <option value="conversador">Conversadora</option>
                <option value="direto">Objetiva e direta</option>
              </Select>
            </Field>
            <Field label="Personalidade">
              <Select
                value={personality}
                disabled={!canEdit}
                onChange={(event) => setPersonality(event.target.value as ReceptionistPersonality)}
              >
                <option value="feliz">Feliz e educada</option>
                <option value="brincalhao">Brincalhona</option>
                <option value="formal">Formal e respeitosa</option>
              </Select>
            </Field>
            <Field label="Emojis">
              <Select value={emoji} disabled={!canEdit} onChange={(event) => setEmoji(event.target.value as ReceptionistEmoji)}>
                <option value="nenhum">Sem emojis</option>
                <option value="moderado">Uso moderado</option>
                <option value="sempre">Sempre usar</option>
              </Select>
            </Field>
          </div>

          <Field label="Instruções do salão">
            <Textarea
              value={instructions}
              disabled={!canEdit}
              maxLength={500}
              placeholder="Ex.: não oferecemos química sem avaliação. Horário de almoço das 12h às 13h."
              onChange={(event) => setInstructions(event.target.value)}
            />
          </Field>

          {error ? <p className="text-sm text-red-600">{error}</p> : null}
          {saved ? <p className="text-sm text-emerald-700">Configuração salva.</p> : null}

          {canEdit ? (
            <Button type="button" disabled={pending} onClick={persist}>
              {pending ? "Salvando..." : "Salvar recepcionista"}
            </Button>
          ) : (
            <p className="text-sm text-ink-soft">Consulta apenas. Peça ao proprietário para alterar a recepcionista.</p>
          )}
        </Card>

        <Card className="flex min-h-[32rem] flex-col p-0">
          <div className="space-y-3 border-b border-line px-5 py-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-sand text-wine">
                <Bot size={18} />
              </div>
              <div>
                <p className="font-medium">Testar conversa</p>
                <p className="text-xs text-ink-soft">Usa a tabela e os horários reais. Simula agendamentos e transferência do Número B sem enviar no WhatsApp.</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-1 rounded-xl border border-line bg-sand/50 p-1 text-xs">
              <button
                type="button"
                onClick={() => {
                  setTestLine("primary");
                  setChat([{ role: "assistant", text: `Oi! Sou a ${name || "Luna"}, recepcionista do ${salonName}. Como posso te ajudar hoje?` }]);
                }}
                className={cn(
                  "rounded-lg px-2.5 py-1.5 font-medium transition",
                  testLine === "primary" ? "bg-white text-ink shadow-xs" : "text-ink-soft hover:text-ink",
                )}
              >
                WhatsApp Oficial (A)
              </button>
              <button
                type="button"
                onClick={() => {
                  setTestLine("marketing");
                  setChat([{ role: "assistant", text: `Oi! Sou a ${name || "Luna"} da campanha do ${salonName}. Como posso te ajudar?` }]);
                }}
                className={cn(
                  "rounded-lg px-2.5 py-1.5 font-medium transition",
                  testLine === "marketing" ? "bg-white text-wine shadow-xs" : "text-ink-soft hover:text-ink",
                )}
              >
                WhatsApp Marketing (B)
              </button>
            </div>
          </div>
          <div className="min-h-0 flex-1 space-y-2 overflow-y-auto px-5 py-4">
            {chat.map((item, index) => (
              <div
                key={`${item.role}-${index}`}
                className={cn(
                  "max-w-[90%] whitespace-pre-wrap break-words rounded-2xl px-3 py-2 text-sm",
                  item.role === "assistant" ? "bg-sand" : "ml-auto bg-wine text-white",
                )}
              >
                {item.text}
              </div>
            ))}
          </div>
          <div className="grid gap-2 border-t border-line p-4">
            <Textarea
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder={
                testLine === "marketing"
                  ? "Ex.: quero agendar depilação amanhã (ou teste pedir manicure para ver o link do Oficial A)"
                  : "Ex.: tem vaga para luzes sexta que vem ou dia 28?"
              }
              className="min-h-16"
            />
            <Button type="button" disabled={testing || !draft.trim()} onClick={sendTest}>
              {testing ? "Pensando..." : "Enviar teste"}
            </Button>
            <p className="text-xs text-ink-soft">
              {catalog.services.length} serviços e {catalog.professionals.length} profissionais no catálogo ·{" "}
              {filledKnowledgeCount} com ficha técnica IA.
            </p>
          </div>
        </Card>
      </div>

      <Card className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sand text-wine">
              <BookOpen size={17} />
            </div>
            <div>
              <h2 className="font-semibold text-ink">Base de Conhecimento dos Serviços</h2>
              <p className="mt-0.5 text-xs text-ink-soft">
                A IA responde dúvidas técnicas (como funciona, preparo, cuidados pós e contraindicações) usando{" "}
                <strong>somente</strong> as fichas aprovadas abaixo — nunca pesquisa na internet e encaminha dúvidas
                clínicas sensíveis para avaliação da profissional.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="rounded-lg border border-line bg-sand/50 px-2.5 py-1 font-medium text-ink">
              {filledKnowledgeCount} de {catalog.services.length} preenchidos
            </span>
            <Link href="/servicos" className="font-medium text-wine hover:underline">
              Gerenciar em Serviços
            </Link>
          </div>
        </div>

        {catalog.services.length === 0 ? (
          <p className="text-sm text-ink-soft">Cadastre serviços ativos para preencher a base de conhecimento da IA.</p>
        ) : (
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {catalog.services.map((svc) => {
              const k = svc.knowledge ?? defaultServiceKnowledge();
              const active = isServiceKnowledgeActive(k, svc.aftercare);
              return (
                <div
                  key={svc.id ?? svc.name}
                  className="flex items-center justify-between gap-3 rounded-xl border border-line bg-white px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-ink">{svc.name}</p>
                    <p className="text-[11px] text-ink-soft">
                      {active ? (
                        <span className="font-medium text-emerald-700">Ficha aprovada</span>
                      ) : !k.enabled ? (
                        <span className="text-amber-700">Pausada na IA</span>
                      ) : (
                        <span>Sem ficha técnica</span>
                      )}
                      {k.faq.length ? ` · ${k.faq.length} FAQ` : ""}
                    </p>
                  </div>
                  {svc.id ? (
                    <Button
                      type="button"
                      variant={active ? "ghost" : "outline"}
                      className="h-8 shrink-0 px-2.5 text-xs"
                      onClick={() => openKnowledgeEditor(svc)}
                    >
                      {canEdit ? (active ? "Editar" : "Preencher") : "Ver"}
                    </Button>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {kbService ? (
        <div className="fixed inset-0 z-50 flex justify-end">
          <button
            type="button"
            className="absolute inset-0 bg-slate-900/40"
            aria-label="Fechar"
            onClick={() => setKbService(null)}
          />
          <aside className="relative flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <div>
                <h2 className="text-lg font-semibold">Base IA · {kbService.name}</h2>
                <p className="text-xs text-ink-soft">
                  Informações aprovadas para respostas no WhatsApp Oficial (A) e Marketing (B).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setKbService(null)}
                className="rounded-lg p-1 text-ink-soft hover:bg-sand"
                aria-label="Fechar"
              >
                <X size={18} />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
              <ServiceKnowledgeEditor
                serviceName={kbService.name}
                value={kbDraft}
                aftercare={kbAftercare}
                disabled={!canEdit}
                onChange={setKbDraft}
                onAftercareChange={setKbAftercare}
              />
              {kbError ? <p className="mt-3 text-sm text-red-600">{kbError}</p> : null}
            </div>
            <div className="flex items-center justify-end gap-2 border-t border-line px-5 py-4">
              <Button type="button" variant="ghost" onClick={() => setKbService(null)}>
                {canEdit ? "Cancelar" : "Fechar"}
              </Button>
              {canEdit ? (
                <Button type="button" disabled={kbSaving} onClick={handleSaveKnowledge}>
                  {kbSaving ? "Salvando..." : "Salvar ficha IA"}
                </Button>
              ) : null}
            </div>
          </aside>
        </div>
      ) : null}
    </div>
  );
}
