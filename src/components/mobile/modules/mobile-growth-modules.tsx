"use client";

import { useState } from "react";
import {
  Bot,
  CalendarClock,
  Camera,
  CheckCircle2,
  Copy,
  Percent,
  Plus,
  Send,
  Tag,
  Target,
  Trash2,
} from "lucide-react";
import type { MobileBootstrapPayload } from "@/lib/mobile-api-server";
import { formatBRL } from "@/lib/money";
import { payCommissions } from "@/app/actions/finance";
import { copyGoalsFromPreviousMonth, saveProfessionalGoal } from "@/app/actions/goals";
import { saveReceptionist, testReceptionist } from "@/app/actions/receptionist";
import { deletePromotion, savePromotion } from "@/app/actions/promotions";
import { MobileBottomSheet } from "@/components/mobile/mobile-sheet";

/* ============================================================================
 * 5. COMISSÕES NATIVO
 * ========================================================================== */
export type MobileCommissionsPayload = {
  canPay: boolean;
  summary: {
    professionalId: string;
    name: string;
    color: string;
    pendingCents: number;
    pendingCount: number;
    paidCents: number;
  }[];
  recent: {
    id: string;
    professionalName: string;
    amountCents: number;
    percent: number;
    status: string;
    createdAt: string;
    paidAt: string | null;
  }[];
};

export function MobileCommissionsModule({
  payload,
  onReload,
  onToast,
}: {
  payload: MobileCommissionsPayload;
  onReload: () => Promise<void>;
  onToast: (msg: string) => void;
}) {
  const [payingId, setPayingId] = useState<string | null>(null);
  const totalPending = payload.summary.reduce((s, r) => s + r.pendingCents, 0);

  async function handlePay(professionalId: string, name: string) {
    setPayingId(professionalId);
    try {
      const fd = new FormData();
      fd.set("professionalId", professionalId);
      const res = await payCommissions(fd);
      if (res && "error" in res && res.error) {
        onToast(res.error);
        return;
      }
      onToast(`Comissões de ${name} pagas e lançadas no financeiro!`);
      await onReload();
    } finally {
      setPayingId(null);
    }
  }

  return (
    <div className="space-y-4 pb-6">
      <section className="rounded-[24px] bg-[var(--brand-secondary,#0f172a)] p-4 text-white">
        <p className="text-xs text-slate-300">Total pendente para pagamento</p>
        <p className="mt-1 text-2xl font-bold tabular-nums">{formatBRL(totalPending)}</p>
      </section>

      <div className="space-y-2.5">
        {payload.summary.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line bg-paper p-6 text-center text-xs text-ink-soft">
            Nenhuma comissão registrada ainda.
          </div>
        ) : (
          payload.summary.map((row) => (
            <div
              key={row.professionalId}
              className="rounded-2xl border border-line bg-paper p-4 shadow-xs"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span
                    className="h-3.5 w-3.5 rounded-full"
                    style={{ backgroundColor: row.color || "#b45309" }}
                  />
                  <div>
                    <p className="text-sm font-bold text-ink">{row.name}</p>
                    <p className="text-xs text-ink-soft">
                      Já pago: {formatBRL(row.paidCents)}
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-base font-bold tabular-nums text-wine-deep">
                    {formatBRL(row.pendingCents)}
                  </p>
                  <p className="text-[11px] text-ink-soft">{row.pendingCount} pendente(s)</p>
                </div>
              </div>
              {payload.canPay && row.pendingCents > 0 ? (
                <button
                  type="button"
                  disabled={payingId !== null}
                  onClick={() => void handlePay(row.professionalId, row.name)}
                  className="mt-3 flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-wine text-xs font-bold text-white active:scale-[0.98] disabled:opacity-55"
                >
                  <Percent size={14} />
                  {payingId === row.professionalId
                    ? "Pagando..."
                    : `Pagar ${formatBRL(row.pendingCents)}`}
                </button>
              ) : null}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

/* ============================================================================
 * 6. METAS NATIVO
 * ========================================================================== */
export type MobileGoalsPayload = {
  month: string;
  from: string;
  to: string;
  canEdit: boolean;
  goals: {
    id: string;
    professionalId: string;
    professionalName: string;
    professionalColor: string;
    metric: string;
    targetValue: number;
    achievedValue: number;
    pct: number;
    startDate: string;
    endDate: string;
    notes: string | null;
  }[];
};

export function MobileGoalsModule({
  payload,
  bootstrap,
  onReload,
  onToast,
}: {
  payload: MobileGoalsPayload;
  bootstrap: MobileBootstrapPayload;
  onReload: () => Promise<void>;
  onToast: (msg: string) => void;
}) {
  const [openNew, setOpenNew] = useState(false);
  const [profId, setProfId] = useState(bootstrap.professionals[0]?.id ?? "");
  const [metric, setMetric] = useState("REVENUE");
  const [target, setTarget] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const fd = new FormData();
      fd.set("professionalId", profId);
      fd.set("metric", metric);
      fd.set("targetValue", target);
      fd.set("startDate", payload.from);
      fd.set("endDate", payload.to);
      const res = await saveProfessionalGoal(fd);
      if (res && "error" in res && res.error) {
        onToast(res.error);
        return;
      }
      onToast("Meta salva!");
      setOpenNew(false);
      setTarget("");
      await onReload();
    } finally {
      setSaving(false);
    }
  }

  async function handleCopyPrev() {
    setSaving(true);
    try {
      const [y, m] = payload.month.split("-").map(Number);
      const prevDate = new Date(Date.UTC(y, m - 2, 1));
      const fromMonth = `${prevDate.getUTCFullYear()}-${String(prevDate.getUTCMonth() + 1).padStart(2, "0")}`;
      const fd = new FormData();
      fd.set("month", payload.month);
      fd.set("fromMonth", fromMonth);
      const res = await copyGoalsFromPreviousMonth(fd);
      if (res && "error" in res && res.error) {
        onToast(res.error);
        return;
      }
      onToast("Metas copiadas do mês anterior!");
      await onReload();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4 pb-6">
      {payload.canEdit ? (
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setOpenNew(true)}
            className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl bg-wine text-xs font-bold text-white active:scale-95"
          >
            <Plus size={16} />
            Nova meta
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleCopyPrev()}
            className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl border border-line bg-paper text-xs font-bold text-ink active:scale-95"
          >
            <Copy size={15} />
            Copiar mês anterior
          </button>
        </div>
      ) : null}

      {payload.goals.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-paper p-6 text-center text-xs text-ink-soft">
          Nenhuma meta definida para {payload.month}.
        </div>
      ) : (
        <div className="space-y-2.5">
          {payload.goals.map((g) => {
            const isCount = g.metric === "APPOINTMENTS";
            return (
              <div key={g.id} className="rounded-2xl border border-line bg-paper p-4 shadow-xs">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Target size={16} className="text-wine" />
                    <span className="text-sm font-bold text-ink">{g.professionalName}</span>
                  </div>
                  <span className="rounded-full bg-gold-soft/80 px-2.5 py-0.5 text-xs font-bold tabular-nums text-wine-deep">
                    {g.pct}%
                  </span>
                </div>
                <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-sand">
                  <div
                    className="h-full rounded-full bg-wine transition-all"
                    style={{ width: `${g.pct}%` }}
                  />
                </div>
                <div className="mt-2 flex items-center justify-between text-xs text-ink-soft tabular-nums">
                  <span>
                    Realizado: {isCount ? `${g.achievedValue} atend.` : formatBRL(g.achievedValue)}
                  </span>
                  <span>Meta: {isCount ? `${g.targetValue} atend.` : formatBRL(g.targetValue)}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <MobileBottomSheet open={openNew} onClose={() => setOpenNew(false)} title="Nova meta do mês">
        <form onSubmit={(e) => void handleSave(e)} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-soft">Profissional</label>
            <select
              value={profId}
              onChange={(e) => setProfId(e.target.value)}
              className="h-12 w-full rounded-2xl border border-line bg-paper px-3.5 text-sm text-ink"
            >
              {bootstrap.professionals.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nickname || p.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-soft">Tipo</label>
            <select
              value={metric}
              onChange={(e) => setMetric(e.target.value)}
              className="h-12 w-full rounded-2xl border border-line bg-paper px-3.5 text-sm text-ink"
            >
              <option value="REVENUE">Faturamento (R$)</option>
              <option value="APPOINTMENTS">Quantidade de atendimentos</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-soft">
              Valor da meta *
            </label>
            <input
              required
              inputMode="decimal"
              placeholder={metric === "REVENUE" ? "5000,00" : "60"}
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              className="h-12 w-full rounded-2xl border border-line bg-paper px-3.5 text-base font-bold text-ink"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="h-13 w-full rounded-2xl bg-wine text-sm font-bold text-white"
          >
            {saving ? "Salvando..." : "Salvar meta"}
          </button>
        </form>
      </MobileBottomSheet>
    </div>
  );
}

/* ============================================================================
 * 7. MARKETING & PLANNER NATIVO
 * ========================================================================== */
export type MobileMarketingPayload = {
  instagramConnected: boolean;
  instagramUsername: string | null;
  plannerEnabled: boolean;
  posts: {
    id: string;
    title: string;
    caption: string;
    notes: string | null;
    imageUrl: string;
    publishTarget: string;
    status: string;
    scheduledFor: string | null;
    publishedAt: string | null;
  }[];
};

export function MobileMarketingModule({
  payload,
  onReload,
  onToast,
}: {
  payload: MobileMarketingPayload;
  onReload: () => Promise<void>;
  onToast: (msg: string) => void;
}) {
  const [filter, setFilter] = useState<"ALL" | "SCHEDULED" | "DRAFT" | "PUBLISHED">("ALL");
  const [editing, setEditing] = useState<MobileMarketingPayload["posts"][number] | null>(null);
  const [title, setTitle] = useState("");
  const [caption, setCaption] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("10:00");
  const [target, setTarget] = useState("FEED");
  const [busy, setBusy] = useState<string | null>(null);

  const visible = payload.posts.filter((p) => (filter === "ALL" ? true : p.status === filter));

  function openEdit(post: MobileMarketingPayload["posts"][number]) {
    setEditing(post);
    setTitle(post.title);
    setCaption(post.caption);
    setTarget(post.publishTarget || "FEED");
    if (post.scheduledFor) {
      const d = new Date(post.scheduledFor);
      setDate(d.toISOString().slice(0, 10));
      setTime(`${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`);
    } else {
      setDate(new Date().toISOString().slice(0, 10));
      setTime("10:00");
    }
  }

  async function handleSavePost(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setBusy("SAVE");
    try {
      const res = await fetch("/api/marketing/planner", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editing.id,
          title,
          caption,
          publishTarget: target,
          scheduledDate: date,
          scheduledTime: time,
          status: "SCHEDULED",
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        onToast(json.error || "Erro ao agendar post.");
        return;
      }
      onToast("Post agendado no Planner!");
      setEditing(null);
      await onReload();
    } finally {
      setBusy(null);
    }
  }

  async function handlePublishNow(postId: string) {
    setBusy(postId);
    try {
      const res = await fetch("/api/marketing/planner/publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: postId }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        onToast(json.error || "Não foi possível publicar agora.");
        return;
      }
      onToast("Post publicado no Instagram!");
      await onReload();
    } finally {
      setBusy(null);
    }
  }

  async function handleDelete(postId: string) {
    setBusy(postId);
    try {
      const res = await fetch(`/api/marketing/planner?id=${encodeURIComponent(postId)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        onToast("Não foi possível excluir o post.");
        return;
      }
      onToast("Post excluído.");
      await onReload();
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-4 pb-6">
      <div className="flex items-center justify-between rounded-2xl bg-[var(--brand-secondary,#0f172a)] px-4 py-3 text-white">
        <div className="flex items-center gap-2.5">
          <Camera size={18} className="text-amber-200" />
          <div>
            <p className="text-xs font-bold">
              {payload.instagramConnected
                ? `@${payload.instagramUsername || "Instagram conectado"}`
                : "Instagram não conectado"}
            </p>
            <p className="text-[11px] text-slate-300">{payload.posts.length} posts no Planner</p>
          </div>
        </div>
        <span
          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
            payload.instagramConnected ? "bg-emerald-500/25 text-emerald-200" : "bg-white/15 text-slate-200"
          }`}
        >
          {payload.instagramConnected ? "Online" : "Offline"}
        </span>
      </div>

      <div className="grid grid-cols-4 rounded-2xl border border-line bg-paper p-1">
        {(
          [
            { id: "ALL", label: "Todos" },
            { id: "SCHEDULED", label: "Agend." },
            { id: "DRAFT", label: "Rasc." },
            { id: "PUBLISHED", label: "Publ." },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setFilter(t.id)}
            className={`min-h-[40px] rounded-xl text-[11px] font-bold ${
              filter === t.id ? "bg-[var(--brand-secondary,#0f172a)] text-white" : "text-ink-soft"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-paper p-6 text-center text-xs text-ink-soft">
          Nenhuma postagem nesta aba.
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((post) => (
            <div key={post.id} className="rounded-2xl border border-line bg-paper p-3.5 shadow-xs">
              <div className="flex gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={post.imageUrl}
                  alt={post.title}
                  className="h-18 w-18 shrink-0 rounded-xl object-cover bg-sand"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className="truncate text-sm font-bold text-ink">{post.title}</p>
                    <span className="shrink-0 rounded-full bg-gold-soft/80 px-2 py-0.5 text-[10px] font-bold text-wine-deep">
                      {post.publishTarget}
                    </span>
                  </div>
                  <p className="mt-0.5 line-clamp-2 text-xs text-ink-soft">{post.caption || "Sem legenda"}</p>
                  {post.scheduledFor ? (
                    <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-wine">
                      <CalendarClock size={12} />
                      {new Date(post.scheduledFor).toLocaleString("pt-BR", {
                        day: "2-digit",
                        month: "2-digit",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  ) : null}
                </div>
              </div>

              {post.status !== "PUBLISHED" ? (
                <div className="mt-3 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openEdit(post)}
                    className="flex min-h-[40px] flex-1 items-center justify-center rounded-xl border border-line bg-sand/70 text-xs font-bold text-ink"
                  >
                    Agendar / Editar
                  </button>
                  {payload.instagramConnected ? (
                    <button
                      type="button"
                      disabled={busy !== null}
                      onClick={() => void handlePublishNow(post.id)}
                      className="flex min-h-[40px] flex-1 items-center justify-center gap-1 rounded-xl bg-wine text-xs font-bold text-white"
                    >
                      <Send size={13} />
                      Publicar
                    </button>
                  ) : null}
                  <button
                    type="button"
                    disabled={busy !== null}
                    onClick={() => void handleDelete(post.id)}
                    aria-label="Excluir post"
                    className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-600"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              ) : null}
            </div>
          ))}
        </div>
      )}

      <MobileBottomSheet
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title="Agendar postagem"
      >
        <form onSubmit={(e) => void handleSavePost(e)} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-soft">Título</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="h-12 w-full rounded-2xl border border-line bg-paper px-3.5 text-sm text-ink"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-soft">Legenda</label>
            <textarea
              rows={3}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              className="w-full rounded-2xl border border-line bg-paper p-3 text-sm text-ink"
            />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink-soft">Destino</label>
              <select
                value={target}
                onChange={(e) => setTarget(e.target.value)}
                className="h-12 w-full rounded-2xl border border-line bg-paper px-2.5 text-xs font-bold text-ink"
              >
                <option value="FEED">Feed</option>
                <option value="STORY">Story</option>
                <option value="BOTH">Ambos</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink-soft">Data</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="h-12 w-full rounded-2xl border border-line bg-paper px-2 text-xs text-ink"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink-soft">Hora</label>
              <input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="h-12 w-full rounded-2xl border border-line bg-paper px-2 text-xs text-ink"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={busy === "SAVE"}
            className="h-13 w-full rounded-2xl bg-wine text-sm font-bold text-white"
          >
            {busy === "SAVE" ? "Salvando..." : "Salvar agendamento"}
          </button>
        </form>
      </MobileBottomSheet>
    </div>
  );
}

/* ============================================================================
 * 8. RECEPCIONISTA IA NATIVO
 * ========================================================================== */
export type MobileReceptionistPayload = {
  canEdit: boolean;
  config: {
    enabled: boolean;
    name: string;
    style: string;
    personality: string;
    emoji: string;
    instructions: string;
    canBook: boolean;
    canCheckAvailability: boolean;
    canInformPrices: boolean;
    canCheckOwnAppointments: boolean;
    canHandover: boolean;
  };
};

export function MobileReceptionistModule({
  payload,
  onReload,
  onToast,
}: {
  payload: MobileReceptionistPayload;
  onReload: () => Promise<void>;
  onToast: (msg: string) => void;
}) {
  const [enabled, setEnabled] = useState(payload.config.enabled);
  const [name, setName] = useState(payload.config.name);
  const [instructions, setInstructions] = useState(payload.config.instructions);
  const [canBook, setCanBook] = useState(payload.config.canBook);
  const [canInformPrices, setCanInformPrices] = useState(payload.config.canInformPrices);
  const [saving, setSaving] = useState(false);

  const [testInput, setTestInput] = useState("");
  const [testReply, setTestReply] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const fd = new FormData();
      fd.set("enabled", enabled ? "1" : "0");
      fd.set("name", name);
      fd.set("style", payload.config.style);
      fd.set("personality", payload.config.personality);
      fd.set("emoji", payload.config.emoji);
      fd.set("instructions", instructions);
      fd.set("canBook", canBook ? "1" : "0");
      fd.set("canCheckAvailability", payload.config.canCheckAvailability ? "1" : "0");
      fd.set("canInformPrices", canInformPrices ? "1" : "0");
      fd.set("canCheckOwnAppointments", payload.config.canCheckOwnAppointments ? "1" : "0");
      fd.set("canHandover", payload.config.canHandover ? "1" : "0");
      const res = await saveReceptionist(fd);
      if (res && "error" in res && res.error) {
        onToast(res.error);
        return;
      }
      onToast("Recepcionista IA atualizada!");
      await onReload();
    } finally {
      setSaving(false);
    }
  }

  async function handleTest(e: React.FormEvent) {
    e.preventDefault();
    if (!testInput.trim()) return;
    setTesting(true);
    try {
      const fd = new FormData();
      fd.set("message", testInput);
      fd.set("name", name);
      fd.set("instructions", instructions);
      const res = await testReceptionist(fd);
      if (res && "error" in res && res.error) {
        onToast(res.error);
        return;
      }
      if (res && "text" in res && res.text) setTestReply(res.text);
    } finally {
      setTesting(false);
    }
  }

  return (
    <div className="space-y-4 pb-6">
      <form onSubmit={(e) => void handleSave(e)} className="space-y-3.5 rounded-[24px] border border-line bg-paper p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gold-soft/80 text-wine-deep">
              <Bot size={20} />
            </div>
            <div>
              <p className="text-sm font-bold text-ink">Atendimento automático</p>
              <p className="text-xs text-ink-soft">
                {enabled ? "Respondendo no WhatsApp" : "Desativada"}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={!payload.canEdit}
            onClick={() => setEnabled((v) => !v)}
            className={`h-8 w-14 rounded-full p-1 transition ${
              enabled ? "bg-wine" : "bg-slate-300"
            }`}
          >
            <span
              className={`block h-6 w-6 rounded-full bg-white shadow transition ${
                enabled ? "translate-x-6" : "translate-x-0"
              }`}
            />
          </button>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-ink-soft">Nome da recepcionista</label>
          <input
            value={name}
            disabled={!payload.canEdit}
            onChange={(e) => setName(e.target.value)}
            className="h-12 w-full rounded-2xl border border-line bg-paper px-3.5 text-sm text-ink"
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={!payload.canEdit}
            onClick={() => setCanBook((v) => !v)}
            className={`min-h-[44px] rounded-xl border px-3 text-xs font-bold ${
              canBook ? "border-wine bg-gold-soft/75 text-wine-deep" : "border-line text-ink-soft"
            }`}
          >
            Pode agendar
          </button>
          <button
            type="button"
            disabled={!payload.canEdit}
            onClick={() => setCanInformPrices((v) => !v)}
            className={`min-h-[44px] rounded-xl border px-3 text-xs font-bold ${
              canInformPrices
                ? "border-wine bg-gold-soft/75 text-wine-deep"
                : "border-line text-ink-soft"
            }`}
          >
            Informa preços
          </button>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-ink-soft">Instruções extras</label>
          <textarea
            rows={3}
            disabled={!payload.canEdit}
            value={instructions}
            onChange={(e) => setInstructions(e.target.value)}
            placeholder="Regras de atendimento, formas de pagamento, estacionamento..."
            className="w-full rounded-2xl border border-line bg-paper p-3 text-sm text-ink"
          />
        </div>

        {payload.canEdit ? (
          <button
            type="submit"
            disabled={saving}
            className="h-12 w-full rounded-2xl bg-wine text-sm font-bold text-white"
          >
            {saving ? "Salvando..." : "Salvar recepcionista"}
          </button>
        ) : null}
      </form>

      {/* Live AI simulator */}
      <form onSubmit={(e) => void handleTest(e)} className="space-y-3 rounded-[24px] border border-line bg-paper p-4">
        <p className="text-xs font-bold uppercase tracking-wide text-ink-soft">Testar resposta agora</p>
        <div className="flex gap-2">
          <input
            value={testInput}
            onChange={(e) => setTestInput(e.target.value)}
            placeholder="Ex.: Quanto custa escova hoje?"
            className="h-12 flex-1 rounded-2xl border border-line bg-sand/50 px-3.5 text-sm text-ink"
          />
          <button
            type="submit"
            disabled={testing || !testInput.trim()}
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--brand-secondary,#0f172a)] text-white"
          >
            <Send size={17} />
          </button>
        </div>
        {testReply ? (
          <div className="rounded-2xl bg-wine px-4 py-3 text-sm text-white">{testReply}</div>
        ) : null}
      </form>
    </div>
  );
}

/* ============================================================================
 * 9. PROMOÇÕES NATIVO
 * ========================================================================== */
export type MobilePromotionsPayload = {
  canEdit: boolean;
  promotions: {
    id: string;
    name: string;
    startsOn: string;
    endsOn: string;
    discountType: string;
    discountValue: number;
    active: boolean;
    items: string[];
  }[];
};

export function MobilePromotionsModule({
  payload,
  bootstrap,
  onReload,
  onToast,
}: {
  payload: MobilePromotionsPayload;
  bootstrap: MobileBootstrapPayload;
  onReload: () => Promise<void>;
  onToast: (msg: string) => void;
}) {
  const [openNew, setOpenNew] = useState(false);
  const [name, setName] = useState("");
  const [startsOn, setStartsOn] = useState(bootstrap.today);
  const [endsOn, setEndsOn] = useState(bootstrap.today);
  const [discountType, setDiscountType] = useState("PERCENT");
  const [discountValue, setDiscountValue] = useState("15");
  const [serviceId, setServiceId] = useState(bootstrap.services[0]?.id ?? "");
  const [saving, setSaving] = useState(false);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const fd = new FormData();
      fd.set("name", name);
      fd.set("startsOn", startsOn);
      fd.set("endsOn", endsOn);
      fd.set("discountType", discountType);
      fd.set("discountValue", discountValue);
      fd.set("active", "1");
      for (let d = 0; d <= 6; d += 1) fd.append("weekday", String(d));
      fd.append("itemType", "SERVICE");
      fd.append("itemId", serviceId);
      const res = await savePromotion(fd);
      if (res && "error" in res && res.error) {
        onToast(res.error);
        return;
      }
      onToast("Promoção criada!");
      setOpenNew(false);
      setName("");
      await onReload();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4 pb-6">
      {payload.canEdit ? (
        <button
          type="button"
          onClick={() => setOpenNew(true)}
          className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-wine text-sm font-bold text-white"
        >
          <Tag size={17} />
          Nova promoção
        </button>
      ) : null}

      <div className="space-y-2.5">
        {payload.promotions.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line bg-paper p-6 text-center text-xs text-ink-soft">
            Nenhuma promoção cadastrada.
          </div>
        ) : (
          payload.promotions.map((p) => (
            <div
              key={p.id}
              className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-paper p-4 shadow-xs"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="rounded-lg bg-gold-soft/80 px-2 py-0.5 text-xs font-bold text-wine-deep">
                    {p.discountType === "PERCENT"
                      ? `-${p.discountValue}%`
                      : `-${formatBRL(p.discountValue)}`}
                  </span>
                  <span className="truncate text-sm font-bold text-ink">{p.name}</span>
                </div>
                <p className="mt-1 truncate text-xs text-ink-soft">
                  {p.items.join(" · ") || "Itens"} · {p.startsOn} até {p.endsOn}
                </p>
              </div>
              {payload.canEdit ? (
                <button
                  type="button"
                  onClick={async () => {
                    const fd = new FormData();
                    fd.set("id", p.id);
                    await deletePromotion(fd);
                    onToast("Promoção excluída.");
                    await onReload();
                  }}
                  aria-label="Excluir promoção"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600"
                >
                  <Trash2 size={16} />
                </button>
              ) : (
                <CheckCircle2 size={16} className="text-emerald-600" />
              )}
            </div>
          ))
        )}
      </div>

      <MobileBottomSheet open={openNew} onClose={() => setOpenNew(false)} title="Nova promoção">
        <form onSubmit={(e) => void handleSave(e)} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-soft">Nome *</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex.: Terça da Escova"
              className="h-12 w-full rounded-2xl border border-line bg-paper px-3.5 text-sm text-ink"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-soft">Serviço</label>
            <select
              value={serviceId}
              onChange={(e) => setServiceId(e.target.value)}
              className="h-12 w-full rounded-2xl border border-line bg-paper px-3.5 text-sm text-ink"
            >
              {bootstrap.services.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({formatBRL(s.priceCents)})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink-soft">Tipo</label>
              <select
                value={discountType}
                onChange={(e) => setDiscountType(e.target.value)}
                className="h-12 w-full rounded-2xl border border-line bg-paper px-3 text-sm text-ink"
              >
                <option value="PERCENT">Percentual (%)</option>
                <option value="CENTS">Valor fixo (R$)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink-soft">Desconto *</label>
              <input
                required
                inputMode="decimal"
                value={discountValue}
                onChange={(e) => setDiscountValue(e.target.value)}
                className="h-12 w-full rounded-2xl border border-line bg-paper px-3.5 text-sm font-bold text-ink"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink-soft">Início</label>
              <input
                type="date"
                value={startsOn}
                onChange={(e) => setStartsOn(e.target.value)}
                className="h-12 w-full rounded-2xl border border-line bg-paper px-3 text-sm text-ink"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink-soft">Fim</label>
              <input
                type="date"
                value={endsOn}
                onChange={(e) => setEndsOn(e.target.value)}
                className="h-12 w-full rounded-2xl border border-line bg-paper px-3 text-sm text-ink"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="h-13 w-full rounded-2xl bg-wine text-sm font-bold text-white"
          >
            {saving ? "Salvando..." : "Criar promoção"}
          </button>
        </form>
      </MobileBottomSheet>
    </div>
  );
}
