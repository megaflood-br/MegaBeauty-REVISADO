"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Ban,
  Check,
  Clock,
  Megaphone,
  MessageCircle,
  PauseCircle,
  PlayCircle,
  Send,
  ShieldCheck,
  Trash2,
  XCircle,
} from "lucide-react";
import { Button, Card, Field, Input, Select, Textarea } from "@/components/ui";
import { SearchSelect } from "@/components/search-select";
import { useConfirm } from "@/components/confirm-dialog";
import {
  cancelMarketingQueueAction,
  createMarketingCampaign,
  deleteMarketingCampaign,
  pauseMarketingQueueAction,
  previewMarketingAudience,
  resolveMarketingRecipient,
  resumeMarketingQueueAction,
  sendMarketingSelected,
  type MarketingSendResult,
} from "@/app/actions/marketing";
import type { MarketingQueueSnapshot } from "@/lib/marketing-dispatch";
import {
  MARKETING_AUDIENCE_LABEL,
  MARKETING_CAP,
  MARKETING_DEFAULT_INACTIVE_DAYS,
  MARKETING_DEFAULT_RECENT_DAYS,
  MARKETING_SEND_MAX,
  marketingLane,
  parseMarketingAudience,
  summarizeMarketing,
  type MarketingAudience,
} from "@/lib/marketing-shared";
import { cn, displayPhoneBR } from "@/lib/utils";

function isSendOk(result: MarketingSendResult): result is Extract<MarketingSendResult, { ok: true }> {
  return "ok" in result;
}

export type MarketingRecipientRow = {
  id: string;
  clientId: string;
  clientName: string;
  phone: string;
  status: string;
  error: string | null;
  nextAttemptAt?: string | null;
  sentAt: string | null;
  repliedAt: string | null;
  replyPreview: string | null;
  conversationId: string | null;
};

export type MarketingCampaignRow = {
  id: string;
  name: string;
  body: string;
  audience: string;
  tag: string | null;
  serviceId: string | null;
  inactiveDays: number | null;
  status: string;
  createdAt: string;
  sentAt: string | null;
  recipients: MarketingRecipientRow[];
};

export function MarketingBoard({
  campaigns,
  tags,
  services,
  canManage,
  hidePhones = false,
  connected,
  marketingLine,
  initialQueue,
  selectedId,
}: {
  campaigns: MarketingCampaignRow[];
  tags: string[];
  services: { id: string; name: string }[];
  canManage: boolean;
  hidePhones?: boolean;
  connected: boolean;
  marketingLine?: {
    allowed?: boolean;
    connected: boolean;
    enabled: boolean;
    number: string | null;
    fallbackToPrimary: boolean;
    primaryConnected: boolean;
  };
  initialQueue?: MarketingQueueSnapshot;
  selectedId?: string | null;
}) {
  const router = useRouter();
  const confirm = useConfirm();
  const [audience, setAudience] = useState<MarketingAudience>("RECENT");
  const [preview, setPreview] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string>("");
  const [picked, setPicked] = useState<string[]>([]);
  const [polledQueue, setPolledQueue] = useState<{
    base: MarketingQueueSnapshot | undefined;
    data: MarketingQueueSnapshot;
  } | null>(null);
  const queue = polledQueue && polledQueue.base === initialQueue ? polledQueue.data : initialQueue;

  // Live heartbeat worker & status poller while items are queued and queue is not paused
  useEffect(() => {
    if (!queue || queue.queuedCount <= 0 || queue.health.paused) return;
    let cancelled = false;
    const currentQueuedCount = queue.queuedCount;
    async function tickQueue() {
      try {
        const res = await fetch("/api/marketing/queue", {
          method: canManage ? "POST" : "GET",
          cache: "no-store",
        });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as {
          tick?: { processed?: boolean };
          snapshot?: MarketingQueueSnapshot;
        } & MarketingQueueSnapshot;
        const nextSnapshot = data.snapshot ?? (typeof data.queuedCount === "number" ? data : undefined);
        if (!cancelled && nextSnapshot) {
          setPolledQueue({ base: initialQueue, data: nextSnapshot });
          if (data.tick?.processed || nextSnapshot.queuedCount !== currentQueuedCount) {
            router.refresh();
          }
        }
      } catch {
        /* ignore transient polling failures */
      }
    }
    const timer = window.setInterval(() => void tickQueue(), 5000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [queue, initialQueue, canManage, router]);

  const selected = campaigns.find((row) => row.id === selectedId) ?? campaigns[0] ?? null;
  const summary = useMemo(() => summarizeMarketing(selected?.recipients ?? []), [selected]);
  const pending = selected?.recipients.filter((row) => marketingLane(row.status) === "pending") ?? [];
  const selectablePending = pending.filter((row) => row.status === "PENDING");
  const sent = selected?.recipients.filter((row) => marketingLane(row.status) === "sent") ?? [];
  const replied = selected?.recipients.filter((row) => marketingLane(row.status) === "replied") ?? [];
  const resolved = selected?.recipients.filter((row) => marketingLane(row.status) === "resolved") ?? [];

  async function refresh(id?: string) {
    router.push(id ? `/marketing?c=${id}` : "/marketing");
    router.refresh();
  }

  async function onPreview(formData: FormData) {
    setBusy(true);
    const result = await previewMarketingAudience(formData);
    setBusy(false);
    if ("error" in result && result.error) {
      setPreview(result.error);
      return;
    }
    if ("ok" in result) {
      setPreview(
        result.capped
          ? `${result.count} clientes (lista limitada a ${MARKETING_CAP}).`
          : `${result.count} cliente${result.count === 1 ? "" : "s"} neste público.`,
      );
    }
  }

  async function onCreate(formData: FormData) {
    if (!canManage) return;
    setBusy(true);
    setMessage("");
    const result = await createMarketingCampaign(formData);
    setBusy(false);
    if (!("ok" in result)) {
      setMessage(result.error);
      return;
    }
    setPicked([]);
    setMessage(`${result.pending} clientes na coluna Pendente. Marque quem entra na fila de envio seguro.`);
    await refresh(result.campaignId);
  }

  async function onSend(ids: string[]) {
    if (!selected || !ids.length) return;
    if (ids.length > MARKETING_SEND_MAX) {
      setMessage(`Enfileire no máximo ${MARKETING_SEND_MAX} por vez para respeitar o ritmo humano do WhatsApp.`);
      return;
    }
    const minSec = queue?.config.minDelaySec ?? 25;
    const maxSec = queue?.config.maxDelaySec ?? 75;
    const ok = await confirm({
      title: ids.length === 1 ? "Colocar este cliente na fila?" : `Colocar ${ids.length} clientes na fila segura?`,
      description: `Os envios saem 1 por vez (concorrência 1) com intervalo humano aleatório de ${minSec}s a ${maxSec}s, respeitando opt-out global e limite diário.`,
      confirmLabel: "Enfileirar envio",
    });
    if (!ok) return;
    setBusy(true);
    setMessage("");
    const form = new FormData();
    form.set("campaignId", selected.id);
    form.set("recipientIds", ids.join(","));
    const result = await sendMarketingSelected(form);
    setBusy(false);
    if (!isSendOk(result)) {
      setMessage(result.error);
      return;
    }
    setPicked((current) => current.filter((id) => !ids.includes(id)));
    const lineTag = result.usedLine === "marketing" ? " pelo WhatsApp Marketing (Número B)" : "";
    const parts: string[] = [];
    if (result.sent > 0) parts.push(`${result.sent} enviada agora${lineTag}`);
    if (result.queued > 0) {
      parts.push(
        `${result.queued} na fila segura (${result.minDelaySec}s–${result.maxDelaySec}s entre cada envio)`,
      );
    }
    if (result.optedOut > 0) parts.push(`${result.optedOut} bloqueado(s) por opt-out`);
    if (result.skippedByQuota > 0) {
      parts.push(`${result.skippedByQuota} ficou fora pelo limite diário (${result.dailyLimit}/dia)`);
    }
    if (result.mocked > 0) {
      parts.push("modo simulação local (WhatsApp desconectado)");
    }
    setMessage(`${parts.join(" · ")}.`);
    await refresh(selected.id);
  }

  async function onToggleQueuePause(shouldPause: boolean) {
    setBusy(true);
    setMessage("");
    const res = shouldPause ? await pauseMarketingQueueAction() : await resumeMarketingQueueAction();
    setBusy(false);
    if (res && "error" in res && res.error) {
      setMessage(res.error);
      return;
    }
    setMessage(shouldPause ? "Fila pausada. Nenhum envio sairá até você retomar." : "Fila retomada com intervalo humano.");
    await refresh(selected?.id);
  }

  async function onCancelQueue() {
    if (!selected) return;
    const ok = await confirm({
      title: "Remover clientes da fila desta lista?",
      description: "Quem ainda não recebeu volta para Pendente e não será enviado.",
      confirmLabel: "Cancelar fila",
      danger: true,
    });
    if (!ok) return;
    setBusy(true);
    const res = await cancelMarketingQueueAction(selected.id);
    setBusy(false);
    if (res && "error" in res && res.error) {
      setMessage(res.error);
      return;
    }
    setMessage("Envios pendentes na fila cancelados e devolvidos para Pendente.");
    await refresh(selected.id);
  }

  async function onResolve(id: string, resolvedFlag: boolean) {
    const form = new FormData();
    form.set("id", id);
    form.set("resolved", resolvedFlag ? "1" : "0");
    const result = await resolveMarketingRecipient(form);
    if ("error" in result && result.error) {
      setMessage(result.error);
      return;
    }
    await refresh(selected?.id);
  }

  async function onDelete(id: string) {
    const ok = await confirm({
      title: "Excluir esta lista?",
      description: "O Kanban some. As conversas no WhatsApp ficam.",
      confirmLabel: "Excluir",
      danger: true,
    });
    if (!ok) return;
    const form = new FormData();
    form.set("id", id);
    const result = await deleteMarketingCampaign(form);
    if ("error" in result && result.error) {
      setMessage(result.error);
      return;
    }
    setPicked([]);
    await refresh();
  }

  function toggle(id: string) {
    setPicked((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  }

  function toggleAllPending() {
    const ids = selectablePending.map((row) => row.id);
    setPicked((current) => (ids.every((id) => current.includes(id)) ? current.filter((id) => !ids.includes(id)) : ids));
  }

  const queuePaused = Boolean(queue?.health.paused);
  const queuedTotal = queue?.queuedCount ?? 0;

  return (
    <div className="space-y-4">
      {!connected ? (
        <Card className="border-amber-200 bg-amber-50 text-amber-950">
          <p className="text-sm">
            WhatsApp desconectado. Em produção o envio só sai com a conexão aberta.{" "}
            <Link href="/configuracoes?tab=whatsapp" className="font-medium underline">
              Abrir conexão
            </Link>
          </p>
        </Card>
      ) : marketingLine?.enabled && marketingLine.connected ? (
        <Card className="border-emerald-200 bg-emerald-50/70 py-3 text-emerald-950">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
            <p className="flex items-center gap-2">
              <ShieldCheck size={16} className="shrink-0 text-emerald-700" />
              <span>
                Disparos via <strong>WhatsApp de Marketing (Número B)</strong>
                {marketingLine.number ? ` (${displayPhoneBR(marketingLine.number)})` : ""} ·{" "}
                <strong>Concorrência 1</strong> ({queue?.config.minDelaySec ?? 25}s–{queue?.config.maxDelaySec ?? 75}s) ·{" "}
                <strong>
                  Hoje: {queue?.sentToday ?? 0}/{queue?.dailyLimit ?? 30}
                </strong>
                {queue?.warmupStageLabel ? ` · ${queue.warmupStageLabel}` : ""}
              </span>
            </p>
            <Link href="/configuracoes?tab=whatsapp" className="font-medium underline">
              Travas e IA
            </Link>
          </div>
        </Card>
      ) : marketingLine?.enabled && !marketingLine.connected && !marketingLine.fallbackToPrimary ? (
        <Card className="border-amber-200 bg-amber-50 py-3 text-amber-950">
          <p className="text-xs sm:text-sm">
            <strong>WhatsApp de Marketing (Número B) desconectado.</strong> Por segurança, o sistema bloqueia disparos no Número Oficial (A) para proteger seu chip principal.{" "}
            <Link href="/configuracoes?tab=whatsapp" className="font-medium underline">
              Reconectar Número B
            </Link>
          </p>
        </Card>
      ) : (
        <Card className="border-line bg-sand/40 py-3 text-ink-soft">
          <p className="text-xs sm:text-sm">
            Disparos saindo pelo <strong>WhatsApp Oficial (Número A)</strong> · Hoje: {queue?.sentToday ?? 0}/{queue?.dailyLimit ?? 30}.
            {marketingLine?.allowed !== false ? (
              <>
                {" "}Recomendamos conectar um número dedicado de campanhas (Número B) para isolar o chip oficial.{" "}
                <Link href="/configuracoes?tab=whatsapp" className="font-medium text-wine underline">
                  Conectar Número B
                </Link>
              </>
            ) : null}
          </p>
        </Card>
      )}

      {/* Barra de fila ativa / pausa / alerta de queda */}
      {queue && (queuePaused || queuedTotal > 0 || queue.health.disconnects24h.length > 0) ? (
        <Card
          className={cn(
            "py-3",
            queuePaused
              ? "border-amber-300 bg-amber-50 text-amber-950"
              : queuedTotal > 0
                ? "border-sky-200 bg-sky-50/70 text-sky-950"
                : "border-orange-200 bg-orange-50/60 text-orange-950",
          )}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 flex-1 items-start gap-2.5 text-xs sm:text-sm">
              {queuePaused ? (
                <AlertTriangle size={18} className="mt-0.5 shrink-0 text-amber-700" />
              ) : (
                <Clock size={18} className="mt-0.5 shrink-0 text-sky-700" />
              )}
              <div className="space-y-0.5">
                <p className="font-semibold">
                  {queuePaused
                    ? "Fila de envios pausada"
                    : queuedTotal > 0
                      ? `${queuedTotal} mensagem${queuedTotal === 1 ? "" : "s"} na fila segura (1 por vez)`
                      : `${queue.health.disconnects24h.length} desconexão(ões) no Número B nas últimas 24h`}
                </p>
                <p className="text-xs opacity-90">
                  {queuePaused
                    ? queue.health.pauseReason || "Verifique a conexão do chip de Marketing antes de retomar."
                    : queuedTotal > 0
                      ? `Intervalo humano ativo (${queue.config.minDelaySec}s–${queue.config.maxDelaySec}s). O painel atualiza automaticamente conforme cada envio sair.`
                      : "O WhatsApp Oficial (A) continua funcionando normalmente de forma isolada."}
                </p>
              </div>
            </div>
            {canManage ? (
              <div className="flex flex-wrap gap-2">
                {queuePaused ? (
                  <Button type="button" variant="outline" disabled={busy} onClick={() => void onToggleQueuePause(false)}>
                    <PlayCircle size={15} />
                    Retomar fila
                  </Button>
                ) : queuedTotal > 0 ? (
                  <Button type="button" variant="outline" disabled={busy} onClick={() => void onToggleQueuePause(true)}>
                    <PauseCircle size={15} />
                    Pausar fila
                  </Button>
                ) : null}
                {selected && summary.queued > 0 ? (
                  <Button type="button" variant="ghost" disabled={busy} onClick={() => void onCancelQueue()}>
                    <XCircle size={15} />
                    Cancelar fila ({summary.queued})
                  </Button>
                ) : null}
              </div>
            ) : null}
          </div>
        </Card>
      ) : null}

      <Card>
        <form
          className="grid gap-3 md:grid-cols-2"
          onSubmit={(event) => {
            event.preventDefault();
            void onCreate(new FormData(event.currentTarget));
          }}
        >
          <Field label="Nome da lista">
            <Input name="name" placeholder="Campanha depilação — clientes recentes" maxLength={80} />
          </Field>
          <Field label="Público" required>
            <Select
              name="audience"
              value={audience}
              onChange={(event) => setAudience(parseMarketingAudience(event.target.value))}
            >
              <option value="RECENT">{MARKETING_AUDIENCE_LABEL.RECENT}</option>
              <option value="SERVICE">{MARKETING_AUDIENCE_LABEL.SERVICE}</option>
              <option value="TAG">{MARKETING_AUDIENCE_LABEL.TAG}</option>
              <option value="INACTIVE">{MARKETING_AUDIENCE_LABEL.INACTIVE}</option>
              <option value="ALL">{MARKETING_AUDIENCE_LABEL.ALL}</option>
            </Select>
          </Field>
          {audience === "RECENT" ? (
            <Field label="Interagiu nos últimos (dias)">
              <Select name="recentDays" defaultValue={String(MARKETING_DEFAULT_RECENT_DAYS)}>
                <option value="30">Últimos 30 dias (mais seguro para aquecimento)</option>
                <option value="60">Últimos 60 dias (recomendado)</option>
                <option value="90">Últimos 90 dias</option>
              </Select>
            </Field>
          ) : null}
          {audience === "SERVICE" ? (
            <div className="md:col-span-2">
              <Field label="Serviço" required>
                <SearchSelect
                  name="serviceId"
                  required
                  placeholder="Ex.: depilação"
                  options={services.map((service) => ({ value: service.id, label: service.name }))}
                />
              </Field>
            </div>
          ) : null}
          {audience === "TAG" ? (
            <Field label="Hashtag" required>
              <Input name="tag" list="marketing-tags" placeholder="vip" />
              <datalist id="marketing-tags">
                {tags.map((tag) => (
                  <option key={tag} value={tag} />
                ))}
              </datalist>
            </Field>
          ) : null}
          {audience === "INACTIVE" ? (
            <Field label="Sem visita há (dias)">
              <Input name="inactiveDays" type="number" min={7} max={365} defaultValue={MARKETING_DEFAULT_INACTIVE_DAYS} />
            </Field>
          ) : null}
          <div className="md:col-span-2">
            <Field label="Mensagem" required>
              <Textarea
                name="body"
                required
                minLength={8}
                placeholder="Oi {{nome}}, tudo bem? No {{salao}} abrimos horários especiais de depilação essa semana. Quer que eu veja um horário pra você?"
              />
            </Field>
            <p className="mt-1 text-xs text-ink-soft">
              Use {"{{nome}}"}, {"{{salao}}"} e variações como <code>{"{Oi|Olá}"}</code>. Clientes com opt-out global são excluídos automaticamente.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 md:col-span-2">
            <Button type="submit" disabled={!canManage || busy}>
              <Megaphone size={16} />
              {busy ? "Montando..." : "Montar lista"}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={(event) => {
                const form = event.currentTarget.form;
                if (form) void onPreview(new FormData(form));
              }}
            >
              Contar público
            </Button>
            {preview ? <span className="text-sm text-ink-soft">{preview}</span> : null}
          </div>
        </form>
        {message ? <p className="mt-3 text-sm text-ink-soft">{message}</p> : null}
      </Card>

      {campaigns.length ? (
        <div className="flex flex-wrap gap-2">
          {campaigns.map((row) => (
            <Link
              key={row.id}
              href={`/marketing?c=${row.id}`}
              className={cn(
                "rounded-full border px-3 py-1.5 text-sm",
                selected?.id === row.id ? "border-wine bg-wine text-white" : "border-line bg-paper text-ink hover:bg-sand",
              )}
            >
              {row.name}
            </Link>
          ))}
        </div>
      ) : (
        <Card className="flex flex-col items-center gap-2 py-12 text-center text-ink-soft">
          <Megaphone size={28} />
          <p>Nenhuma lista ainda. Segmente o público e monte o Kanban.</p>
        </Card>
      )}

      {selected ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-medium">{selected.name}</h2>
              <p className="text-sm text-ink-soft">
                {MARKETING_AUDIENCE_LABEL[parseMarketingAudience(selected.audience)]}
                {selected.tag ? ` · ${selected.audience === "TAG" ? "#" : ""}${selected.tag}` : ""}
                {selected.inactiveDays ? ` · ${selected.inactiveDays} dias` : ""}
                {` · ${summary.pending} pendente`}
                {summary.queued ? ` · ${summary.queued} na fila` : ""}
                {` · ${summary.sent + summary.failed} enviado · ${summary.replied} respondeu · ${summary.resolved} resolvido`}
                {summary.optedOut ? ` · ${summary.optedOut} opt-out` : ""}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {canManage && selectablePending.length ? (
                <>
                  <Button type="button" variant="outline" onClick={toggleAllPending} disabled={busy}>
                    {selectablePending.every((row) => picked.includes(row.id)) ? "Limpar seleção" : "Selecionar pendentes"}
                  </Button>
                  <Button type="button" onClick={() => void onSend(picked)} disabled={busy || picked.length === 0}>
                    <Send size={16} />
                    Enfileirar selecionados{picked.length ? ` (${Math.min(picked.length, MARKETING_SEND_MAX)})` : ""}
                  </Button>
                </>
              ) : null}
              {canManage ? (
                <Button type="button" variant="danger" onClick={() => void onDelete(selected.id)} disabled={busy}>
                  <Trash2 size={16} />
                  Excluir
                </Button>
              ) : null}
            </div>
          </div>

          <div className="grid gap-4 xl:grid-cols-4 md:grid-cols-2">
            <KanbanColumn title="Pendente / Fila" count={pending.length} empty="Ninguém pendente nesta lista.">
              {pending.map((row) => (
                <RecipientCard
                  key={row.id}
                  row={row}
                  hidePhones={hidePhones}
                  selectable={canManage && row.status === "PENDING"}
                  checked={picked.includes(row.id)}
                  onToggle={() => toggle(row.id)}
                  action={
                    canManage && row.status === "PENDING" ? (
                      <Button type="button" variant="outline" disabled={busy} onClick={() => void onSend([row.id])}>
                        Enfileirar
                      </Button>
                    ) : null
                  }
                />
              ))}
            </KanbanColumn>
            <KanbanColumn title="Enviado" count={sent.length} empty="Ainda sem envio nesta lista.">
              {sent.map((row) => (
                <RecipientCard
                  key={row.id}
                  row={row}
                  hidePhones={hidePhones}
                  action={
                    canManage ? (
                      <Button type="button" variant="outline" disabled={busy} onClick={() => void onResolve(row.id, true)}>
                        Resolvido
                      </Button>
                    ) : null
                  }
                />
              ))}
            </KanbanColumn>
            <KanbanColumn title="Respondido" count={replied.length} empty="Ninguém respondeu ainda." tone="ok">
              {replied.map((row) => (
                <RecipientCard
                  key={row.id}
                  row={row}
                  hidePhones={hidePhones}
                  action={
                    canManage ? (
                      <Button type="button" variant="outline" disabled={busy} onClick={() => void onResolve(row.id, true)}>
                        Resolvido
                      </Button>
                    ) : null
                  }
                />
              ))}
            </KanbanColumn>
            <KanbanColumn title="Resolvido / Opt-out" count={resolved.length} empty="Nada resolvido ainda." tone="done">
              {resolved.map((row) => (
                <RecipientCard
                  key={row.id}
                  row={row}
                  hidePhones={hidePhones}
                  action={
                    canManage && row.status !== "OPTED_OUT" ? (
                      <Button type="button" variant="ghost" disabled={busy} onClick={() => void onResolve(row.id, false)}>
                        Reabrir
                      </Button>
                    ) : null
                  }
                />
              ))}
            </KanbanColumn>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function KanbanColumn({
  title,
  count,
  empty,
  tone,
  children,
}: {
  title: string;
  count: number;
  empty: string;
  tone?: "ok" | "done";
  children: React.ReactNode;
}) {
  return (
    <section
      className={cn(
        "rounded-2xl border border-line p-3",
        tone === "ok" ? "bg-emerald-50/60" : tone === "done" ? "bg-slate-50" : "bg-sand/60",
      )}
    >
      <header className="mb-3 flex items-center justify-between px-1">
        <h3 className="font-medium">{title}</h3>
        <span className="rounded-full bg-white px-2 py-0.5 text-xs font-semibold text-ink-soft">{count}</span>
      </header>
      <div className="space-y-2">
        {count ? children : <p className="px-2 py-8 text-center text-sm text-ink-soft">{empty}</p>}
      </div>
    </section>
  );
}

function RecipientCard({
  row,
  hidePhones = false,
  selectable,
  checked,
  onToggle,
  action,
}: {
  row: MarketingRecipientRow;
  hidePhones?: boolean;
  selectable?: boolean;
  checked?: boolean;
  onToggle?: () => void;
  action?: React.ReactNode;
}) {
  const href = row.conversationId ? `/atendimento?c=${row.conversationId}` : "/atendimento";
  return (
    <article className="rounded-xl border border-line bg-white p-3">
      <div className="flex items-start gap-2">
        {selectable ? (
          <button
            type="button"
            role="checkbox"
            aria-checked={checked}
            onClick={onToggle}
            className={cn(
              "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border",
              checked ? "border-wine bg-wine text-white" : "border-line bg-paper",
            )}
          >
            {checked ? <Check size={12} /> : null}
          </button>
        ) : null}
        <div className="min-w-0 flex-1">
          <div className="font-medium">{row.clientName}</div>
          <div className="text-xs text-ink-soft">{displayPhoneBR(row.phone, hidePhones)}</div>
        </div>
        <Link href={href} className="mt-0.5 text-ink-soft hover:text-ink" aria-label="Abrir conversa">
          <MessageCircle size={16} />
        </Link>
      </div>
      {row.status === "QUEUED" ? (
        <p className="mt-2 inline-flex items-center gap-1 rounded-full bg-sky-50 px-2 py-0.5 text-[11px] font-medium text-sky-800">
          <Clock size={12} />
          Na fila segura
          {row.nextAttemptAt
            ? ` · ${new Date(row.nextAttemptAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`
            : ""}
        </p>
      ) : null}
      {row.status === "OPTED_OUT" ? (
        <p className="mt-2 inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-rose-700">
          <Ban size={12} />
          Opt-out global (bloqueado)
        </p>
      ) : null}
      {row.status === "FAILED" && row.error ? <p className="mt-2 text-xs text-red-700">{row.error}</p> : null}
      {row.replyPreview ? <p className="mt-2 line-clamp-2 text-sm text-ink">{row.replyPreview}</p> : null}
      {action ? <div className="mt-3">{action}</div> : null}
    </article>
  );
}
