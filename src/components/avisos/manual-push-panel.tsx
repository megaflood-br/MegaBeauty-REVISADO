"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Bell, CheckCircle2, Clock, Send, Smartphone } from "lucide-react";
import { Button, Field, Input, Select, Textarea } from "@/components/ui";
import { PushOptInCard } from "@/components/push/push-opt-in-card";
import { sendManualPushNotification } from "@/app/actions/push";
import { PUSH_TARGET_URL_OPTIONS, type PushTargetType } from "@/lib/push-notifications";
import type { PushNotificationLogRow } from "@/lib/web-push-server";

export type PushTeamMemberOption = {
  id: string;
  name: string;
  role: string;
  deviceCount: number;
};

function formatDateTimeBR(raw: string): string {
  const normalized = raw.includes("T") ? raw : `${raw.replace(" ", "T")}Z`;
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return raw;
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export function ManualPushPanel({
  totalDevices,
  myDeviceCount,
  canBroadcast,
  teamMembers,
  recentLogs,
}: {
  totalDevices: number;
  myDeviceCount: number;
  canBroadcast: boolean;
  teamMembers: PushTeamMemberOption[];
  recentLogs: PushNotificationLogRow[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [targetType, setTargetType] = useState<PushTargetType>(canBroadcast ? "ALL" : "SELF");
  const [targetUserId, setTargetUserId] = useState<string>(teamMembers[0]?.id ?? "");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [url, setUrl] = useState<string>("/agenda");
  const [result, setResult] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setResult(null);
    const fd = new FormData();
    fd.set("targetType", targetType);
    if (targetType === "USER") fd.set("targetUserId", targetUserId);
    fd.set("title", title);
    fd.set("body", body);
    fd.set("url", url);

    startTransition(async () => {
      const res = await sendManualPushNotification(fd);
      if ("error" in res && res.error) {
        setResult({ kind: "error", text: res.error });
        return;
      }
      if ("ok" in res && res.ok) {
        setTitle("");
        setBody("");
        setResult({
          kind: "ok",
          text: `Notificação enviada para ${res.sentCount} aparelho${res.sentCount === 1 ? "" : "s"}!`,
        });
        router.refresh();
      }
    });
  }

  const activeUsersCount = teamMembers.filter((m) => m.deviceCount > 0).length;

  return (
    <section className="space-y-4 rounded-2xl border border-line bg-paper p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Bell size={18} className="text-wine" />
            <h2 className="font-display text-xl text-ink">Notificações no celular e navegador</h2>
          </div>
          <p className="mt-1 text-sm text-ink-soft">
            Alertas no topo do Android, iPhone instalado e computador — tanto automáticos (novos agendamentos) quanto envios manuais para a equipe.
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-xl border border-line bg-sand/50 px-3 py-2 text-xs text-ink">
          <Smartphone size={14} className="text-wine" />
          <span className="font-semibold tabular-nums">{totalDevices}</span>
          <span className="text-ink-soft">
            {totalDevices === 1 ? "aparelho ativo" : "aparelhos ativos"}
            {activeUsersCount > 0 ? ` · ${activeUsersCount} na equipe` : ""}
          </span>
        </div>
      </div>

      <PushOptInCard initialDeviceCount={myDeviceCount} />

      <div className="grid gap-6 border-t border-line pt-5 lg:grid-cols-[1.15fr_0.85fr]">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-ink">Enviar notificação manual</h3>
            <p className="mt-0.5 text-xs text-ink-soft">
              Dispare um aviso imediato para o topo do celular de toda a equipe ou de um colaborador específico.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Destinatário" required>
              <Select
                value={targetType}
                onChange={(e) => setTargetType(e.target.value as PushTargetType)}
              >
                {canBroadcast ? (
                  <option value="ALL">
                    Toda a equipe ({totalDevices} {totalDevices === 1 ? "aparelho" : "aparelhos"})
                  </option>
                ) : null}
                {canBroadcast && teamMembers.length > 0 ? (
                  <option value="USER">Escolher pessoa específica</option>
                ) : null}
                <option value="SELF">Apenas meus aparelhos ({myDeviceCount})</option>
              </Select>
            </Field>

            <Field label="Abrir tela ao tocar">
              <Select value={url} onChange={(e) => setUrl(e.target.value)}>
                {PUSH_TARGET_URL_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          {canBroadcast && targetType === "USER" ? (
            <Field label="Usuário / profissional" required>
              <Select value={targetUserId} onChange={(e) => setTargetUserId(e.target.value)}>
                {teamMembers.map((member) => (
                  <option key={member.id} value={member.id}>
                    {member.name} ({member.deviceCount > 0
                      ? `${member.deviceCount} ${member.deviceCount === 1 ? "aparelho ativo" : "aparelhos ativos"}`
                      : "ainda não ativou"})
                  </option>
                ))}
              </Select>
            </Field>
          ) : null}

          <Field label="Título" required>
            <Input
              required
              maxLength={80}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex.: Cliente aguardando na recepção"
            />
          </Field>

          <Field label="Mensagem" required>
            <Textarea
              required
              rows={3}
              maxLength={240}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Ex.: Reunião rápida da equipe hoje às 18h30 na recepção."
            />
          </Field>

          {result ? (
            <div
              className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
                result.kind === "ok"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-rose-200 bg-rose-50 text-rose-700"
              }`}
            >
              {result.kind === "ok" ? <CheckCircle2 size={15} className="shrink-0" /> : null}
              <span>{result.text}</span>
            </div>
          ) : null}

          <div className="flex justify-end">
            <Button type="submit" disabled={isPending || !title.trim() || !body.trim()}>
              <Send size={15} />
              {isPending ? "Enviando..." : "Enviar notificação agora"}
            </Button>
          </div>
        </form>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-ink">Últimos envios</h3>
            <span className="text-xs text-ink-soft">{recentLogs.length} registros</span>
          </div>

          {recentLogs.length === 0 ? (
            <div className="rounded-xl border border-dashed border-line p-5 text-center text-xs text-ink-soft">
              Nenhuma notificação push enviada ainda. Ative neste aparelho e envie seu primeiro aviso ao lado.
            </div>
          ) : (
            <ul className="max-h-[340px] divide-y divide-line overflow-y-auto rounded-xl border border-line bg-white">
              {recentLogs.map((log) => (
                <li key={log.id} className="space-y-1 px-3.5 py-2.5 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-semibold text-ink">{log.title}</span>
                    <span className="inline-flex shrink-0 items-center gap-1 text-[11px] tabular-nums text-ink-soft">
                      <Clock size={11} />
                      {formatDateTimeBR(log.createdAt)}
                    </span>
                  </div>
                  <p className="text-ink-soft">{log.body}</p>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[11px] text-ink-soft">
                    <span>
                      Para: <strong className="font-medium text-ink">{log.targetLabel}</strong> · Por{" "}
                      {log.senderName}
                    </span>
                    <span className="tabular-nums font-medium text-emerald-700">
                      {log.sentCount} entregue{log.sentCount === 1 ? "" : "s"}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
