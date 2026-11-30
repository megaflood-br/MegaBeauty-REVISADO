"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Calendar as CalendarIcon,
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Download,
  ExternalLink,
  ImagePlus,
  LayoutGrid,
  List,
  Loader2,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import {
  calendarDate,
  formatDayLabel,
  formatMonthLabel,
  shiftCalendarDate,
  shiftCalendarMonth,
} from "@/lib/dates";
import {
  buildPlannerMonthGrid,
  filterPlannerPosts,
  PLANNER_STATUS_LABEL,
  postPlannerDateKey,
  postPlannerTime,
  seasonalDatesForMonth,
  summarizePlannerMonth,
  type PlannerPostItem,
  type PlannerPostStatus,
  type PlannerPublishTarget,
  type SeasonalBeautyDate,
} from "@/lib/marketing-planner";

type ModalMode =
  | { kind: "closed" }
  | {
      kind: "create";
      presetDate: string;
      presetTitle?: string;
      presetCaption?: string;
      presetSourcePostId?: string;
    }
  | { kind: "edit"; post: PlannerPostItem };

const WEEKDAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"] as const;

function statusBadgeClasses(status: PlannerPostStatus) {
  if (status === "PUBLISHED") return "bg-emerald-50 text-emerald-700 border-emerald-200";
  if (status === "SCHEDULED") return "bg-gold-soft/75 text-wine-deep border-wine/25";
  if (status === "FAILED") return "bg-red-50 text-red-700 border-red-200";
  return "bg-sand text-ink-soft border-line";
}

function statusDotClasses(status: PlannerPostStatus) {
  if (status === "PUBLISHED") return "bg-emerald-500";
  if (status === "SCHEDULED") return "bg-wine";
  if (status === "FAILED") return "bg-red-500";
  return "bg-slate-400";
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Falha ao ler arquivo."));
    };
    reader.onerror = () => reject(new Error("Não foi possível ler a imagem."));
    reader.readAsDataURL(file);
  });
}

export function PlannerBoard({
  initialPosts,
  initialMonth,
  salonName,
  canManage,
  aiStudioEnabled,
  instagramPublishEnabled,
  instagram,
}: {
  initialPosts: PlannerPostItem[];
  initialMonth: string;
  salonName: string;
  canManage: boolean;
  aiStudioEnabled: boolean;
  instagramPublishEnabled: boolean;
  instagram: {
    connected: boolean;
    username: string | null;
    pageName: string | null;
  };
}) {
  const todayStr = calendarDate();
  const [posts, setPosts] = useState<PlannerPostItem[]>(initialPosts);
  const [month, setMonth] = useState<string>(initialMonth);
  const [view, setView] = useState<"calendar" | "list">("calendar");
  const [statusFilter, setStatusFilter] = useState<"ALL" | PlannerPostStatus>("ALL");
  const [targetFilter, setTargetFilter] = useState<"ALL" | PlannerPublishTarget>("ALL");
  const [modal, setModal] = useState<ModalMode>({ kind: "closed" });
  const [feedback, setFeedback] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [runningDue, setRunningDue] = useState(false);

  // Form states for Create/Edit Modal
  const [formSourceMode, setFormSourceMode] = useState<"upload" | "studio">("studio");
  const [formSourcePostId, setFormSourcePostId] = useState<string>("");
  const [formImageDataUrl, setFormImageDataUrl] = useState<string>("");
  const [formTitle, setFormTitle] = useState<string>("");
  const [formCaption, setFormCaption] = useState<string>("");
  const [formNotes, setFormNotes] = useState<string>("");
  const [formTarget, setFormTarget] = useState<PlannerPublishTarget>("FEED");
  const [formDate, setFormDate] = useState<string>(todayStr);
  const [formTime, setFormTime] = useState<string>("10:00");
  const [formStatus, setFormStatus] = useState<"SCHEDULED" | "DRAFT">("SCHEDULED");
  const [saving, setSaving] = useState(false);
  const [publishingId, setPublishingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filteredPosts = useMemo(
    () => filterPlannerPosts(posts, statusFilter, targetFilter),
    [posts, statusFilter, targetFilter],
  );

  const summary = useMemo(() => summarizePlannerMonth(posts, month), [posts, month]);
  const cells = useMemo(() => buildPlannerMonthGrid(month, todayStr), [month, todayStr]);
  const seasonalDates = useMemo(() => seasonalDatesForMonth(month), [month]);

  const seasonalByDate = useMemo(() => {
    const map = new Map<string, SeasonalBeautyDate[]>();
    for (const item of seasonalDates) {
      const list = map.get(item.dateStr) ?? [];
      list.push(item);
      map.set(item.dateStr, list);
    }
    return map;
  }, [seasonalDates]);

  const postsByDate = useMemo(() => {
    const map = new Map<string, PlannerPostItem[]>();
    for (const post of filteredPosts) {
      const key = postPlannerDateKey(post);
      if (!key) continue;
      const list = map.get(key) ?? [];
      list.push(post);
      map.set(key, list);
    }
    for (const [key, list] of map.entries()) {
      list.sort((a, b) => postPlannerTime(a).localeCompare(postPlannerTime(b)));
      map.set(key, list);
    }
    return map;
  }, [filteredPosts]);

  const monthPostsGrouped = useMemo(() => {
    const entries: { dateStr: string; items: PlannerPostItem[] }[] = [];
    for (const [dateStr, items] of postsByDate.entries()) {
      if (dateStr.slice(0, 7) !== month) continue;
      entries.push({ dateStr, items });
    }
    return entries.sort((a, b) => a.dateStr.localeCompare(b.dateStr));
  }, [postsByDate, month]);

  const unscheduledDrafts = useMemo(
    () => posts.filter((post) => !postPlannerDateKey(post) && post.status === "DRAFT"),
    [posts],
  );

  // Deduplicated studio artwork choices for quick reuse
  const reusableArtworks = useMemo(() => {
    const seen = new Set<string>();
    const list: PlannerPostItem[] = [];
    for (const post of posts) {
      if (!post.imageUrl || seen.has(post.imageUrl)) continue;
      seen.add(post.imageUrl);
      list.push(post);
    }
    return list;
  }, [posts]);

  function openCreateModal(options?: {
    date?: string;
    title?: string;
    caption?: string;
    sourcePostId?: string;
  }) {
    if (!canManage) return;
    const defaultSource = options?.sourcePostId ?? reusableArtworks[0]?.id ?? "";
    const pickedSource = reusableArtworks.find((item) => item.id === defaultSource);
    setFormSourceMode(defaultSource ? "studio" : "upload");
    setFormSourcePostId(defaultSource);
    setFormImageDataUrl("");
    setFormTitle(options?.title ?? pickedSource?.title ?? "");
    setFormCaption(options?.caption ?? pickedSource?.caption ?? "");
    setFormNotes("");
    setFormTarget(pickedSource?.publishTarget ?? "FEED");
    setFormDate(options?.date ?? todayStr);
    setFormTime("10:00");
    setFormStatus("SCHEDULED");
    setConfirmDeleteId(null);
    setModal({
      kind: "create",
      presetDate: options?.date ?? todayStr,
      presetTitle: options?.title,
      presetCaption: options?.caption,
      presetSourcePostId: options?.sourcePostId,
    });
  }

  function openEditModal(post: PlannerPostItem) {
    const dateKey = postPlannerDateKey(post);
    setFormTitle(post.title);
    setFormCaption(post.caption);
    setFormNotes(post.notes ?? "");
    setFormTarget(post.publishTarget);
    setFormDate(dateKey ?? todayStr);
    setFormTime(postPlannerTime(post));
    setFormStatus(post.status === "DRAFT" && !dateKey ? "SCHEDULED" : post.status === "DRAFT" ? "DRAFT" : "SCHEDULED");
    setFormImageDataUrl("");
    setConfirmDeleteId(null);
    setModal({ kind: "edit", post });
  }

  function closeModal() {
    setModal({ kind: "closed" });
    setConfirmDeleteId(null);
  }

  async function handleFileSelect(file: File | null) {
    if (!file) return;
    if (file.size > 7 * 1024 * 1024) {
      setFeedback({ kind: "error", text: "A imagem deve ter no máximo 7 MB." });
      return;
    }
    try {
      const dataUrl = await readFileAsDataUrl(file);
      setFormImageDataUrl(dataUrl);
    } catch (cause) {
      setFeedback({
        kind: "error",
        text: cause instanceof Error ? cause.message : "Erro ao carregar imagem.",
      });
    }
  }

  async function handleSaveCreate(event: React.FormEvent) {
    event.preventDefault();
    if (!canManage || saving) return;

    if (formSourceMode === "upload" && !formImageDataUrl) {
      setFeedback({ kind: "error", text: "Envie uma imagem para a postagem." });
      return;
    }
    if (formSourceMode === "studio" && !formSourcePostId) {
      setFeedback({ kind: "error", text: "Selecione uma arte salva ou envie uma imagem própria." });
      return;
    }

    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/marketing/planner", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          title: formTitle.trim() || "Postagem agendada",
          caption: formCaption,
          notes: formNotes,
          publishTarget: formTarget,
          scheduledDate: formStatus === "SCHEDULED" ? formDate : null,
          scheduledTime: formTime,
          status: formStatus,
          ...(formSourceMode === "studio"
            ? { sourcePostId: formSourcePostId }
            : { imageDataUrl: formImageDataUrl }),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        post?: PlannerPostItem;
        error?: string;
      };
      if (!res.ok || !data.post) {
        setFeedback({ kind: "error", text: data.error || "Não foi possível agendar a postagem." });
        return;
      }
      setPosts((prev) => [data.post!, ...prev]);
      if (formStatus === "SCHEDULED" && formDate) {
        setMonth(formDate.slice(0, 7));
      }
      setFeedback({
        kind: "ok",
        text: formStatus === "SCHEDULED" ? "Postagem agendada no calendário." : "Rascunho salvo no planner.",
      });
      closeModal();
    } catch {
      setFeedback({ kind: "error", text: "Falha de rede ao salvar postagem." });
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveEdit(event: React.FormEvent) {
    event.preventDefault();
    if (modal.kind !== "edit" || !canManage || saving) return;

    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/marketing/planner", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          id: modal.post.id,
          title: formTitle.trim() || modal.post.title,
          caption: formCaption,
          notes: formNotes,
          publishTarget: formTarget,
          scheduledDate: formStatus === "SCHEDULED" ? formDate : null,
          scheduledTime: formTime,
          status: modal.post.status === "PUBLISHED" ? "PUBLISHED" : formStatus,
          ...(formImageDataUrl ? { imageDataUrl: formImageDataUrl } : {}),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        post?: PlannerPostItem;
        error?: string;
      };
      if (!res.ok || !data.post) {
        setFeedback({ kind: "error", text: data.error || "Não foi possível salvar alterações." });
        return;
      }
      setPosts((prev) => prev.map((item) => (item.id === data.post!.id ? data.post! : item)));
      setFeedback({ kind: "ok", text: "Postagem atualizada no planner." });
      closeModal();
    } catch {
      setFeedback({ kind: "error", text: "Falha de rede ao atualizar postagem." });
    } finally {
      setSaving(false);
    }
  }

  async function handlePublishNow(post: PlannerPostItem) {
    if (!canManage || publishingId) return;
    setPublishingId(post.id);
    setFeedback(null);
    try {
      const res = await fetch("/api/marketing/planner/publish", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id: post.id }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        post?: PlannerPostItem;
        error?: string;
      };
      if (data.post) {
        setPosts((prev) => prev.map((item) => (item.id === data.post!.id ? data.post! : item)));
        if (modal.kind === "edit" && modal.post.id === data.post.id) {
          setModal({ kind: "edit", post: data.post });
        }
      }
      if (!res.ok || !data.ok) {
        setFeedback({ kind: "error", text: data.error || "Não foi possível publicar no Instagram." });
        return;
      }
      setFeedback({ kind: "ok", text: "Postagem publicada no Instagram com sucesso!" });
    } catch {
      setFeedback({ kind: "error", text: "Falha de rede ao publicar no Instagram." });
    } finally {
      setPublishingId(null);
    }
  }

  async function handleDuplicate(post: PlannerPostItem) {
    if (!canManage || saving) return;
    const baseDate = postPlannerDateKey(post) ?? todayStr;
    const nextDate = shiftCalendarDate(baseDate, 1);
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/marketing/planner", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          sourcePostId: post.id,
          title: `${post.title} (cópia)`.slice(0, 120),
          caption: post.caption,
          notes: post.notes ?? "",
          publishTarget: post.publishTarget,
          scheduledDate: nextDate,
          scheduledTime: postPlannerTime(post),
          status: "SCHEDULED",
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        post?: PlannerPostItem;
        error?: string;
      };
      if (!res.ok || !data.post) {
        setFeedback({ kind: "error", text: data.error || "Não foi possível duplicar a postagem." });
        return;
      }
      setPosts((prev) => [data.post!, ...prev]);
      setFeedback({ kind: "ok", text: `Postagem duplicada para ${nextDate.split("-").reverse().join("/")}.` });
      closeModal();
    } catch {
      setFeedback({ kind: "error", text: "Falha de rede ao duplicar postagem." });
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(postId: string) {
    if (!canManage || saving) return;
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/marketing/planner?id=${encodeURIComponent(postId)}`, {
        method: "DELETE",
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok) {
        setFeedback({ kind: "error", text: data.error || "Não foi possível excluir a postagem." });
        return;
      }
      setPosts((prev) => prev.filter((item) => item.id !== postId));
      setFeedback({ kind: "ok", text: "Postagem removida do planner." });
      closeModal();
    } catch {
      setFeedback({ kind: "error", text: "Falha de rede ao excluir postagem." });
    } finally {
      setSaving(false);
    }
  }

  async function handleRunDueNow() {
    if (runningDue) return;
    setRunningDue(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/marketing/planner/run-due", { method: "POST" });
      const data = (await res.json().catch(() => ({}))) as {
        checked?: number;
        published?: number;
        failed?: number;
        error?: string;
      };
      if (!res.ok) {
        setFeedback({ kind: "error", text: data.error || "Não foi possível verificar a fila agendada." });
        return;
      }
      if ((data.checked ?? 0) === 0) {
        setFeedback({ kind: "ok", text: "Nenhuma postagem pendente para este horário." });
      } else {
        setFeedback({
          kind: data.failed ? "error" : "ok",
          text: `Fila verificada: ${data.published ?? 0} publicada(s)${data.failed ? `, ${data.failed} com erro` : ""}. Recarregue para ver os novos status.`,
        });
        window.location.reload();
      }
    } catch {
      setFeedback({ kind: "error", text: "Falha ao verificar fila de publicação." });
    } finally {
      setRunningDue(false);
    }
  }

  const selectedStudioPreview =
    formSourceMode === "studio"
      ? reusableArtworks.find((item) => item.id === formSourcePostId)?.imageUrl ?? ""
      : formImageDataUrl;

  return (
    <div className="space-y-4">
      {feedback ? (
        <div
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
            feedback.kind === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-red-200 bg-red-50 text-red-900"
          }`}
        >
          <span className="flex items-center gap-2">
            {feedback.kind === "ok" ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
            <span>{feedback.text}</span>
          </span>
          <button type="button" onClick={() => setFeedback(null)} className="opacity-70 hover:opacity-100">
            <X size={15} />
          </button>
        </div>
      ) : null}

      {/* Top KPI Strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-line bg-paper px-4 py-3.5 shadow-xs">
          <div className="text-xs font-medium text-ink-soft">Agendados no mês</div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-ink">{summary.scheduled}</div>
          <div className="mt-0.5 text-xs text-ink-soft">
            {summary.failed > 0 ? `${summary.failed} com erro para revisar` : "Prontos para publicação"}
          </div>
        </div>

        <div className="rounded-xl border border-line bg-paper px-4 py-3.5 shadow-xs">
          <div className="text-xs font-medium text-ink-soft">Publicados no mês</div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-emerald-700">{summary.published}</div>
          <div className="mt-0.5 text-xs text-ink-soft">Enviados ao Instagram</div>
        </div>

        <div className="rounded-xl border border-line bg-paper px-4 py-3.5 shadow-xs">
          <div className="text-xs font-medium text-ink-soft">Artes sem data</div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-ink">{summary.unscheduledDrafts}</div>
          <div className="mt-0.5 text-xs text-ink-soft">Rascunhos prontos para agendar</div>
        </div>

        <div className="rounded-xl border border-line bg-paper px-4 py-3.5 shadow-xs">
          <div className="flex items-center justify-between gap-2 text-xs font-medium text-ink-soft">
            <span>Publicação automática</span>
            <Camera size={14} className="text-wine" />
          </div>
          {instagramPublishEnabled ? (
            instagram.connected ? (
              <>
                <div className="mt-1 truncate text-sm font-semibold text-ink">
                  @{instagram.username}
                </div>
                <div className="mt-1 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 text-xs text-emerald-700">
                    <span className="h-2 w-2 rounded-full bg-emerald-500" />
                    Conectado
                  </span>
                  {canManage ? (
                    <button
                      type="button"
                      onClick={() => void handleRunDueNow()}
                      disabled={runningDue}
                      className="inline-flex items-center gap-1 text-xs font-medium text-wine hover:underline disabled:opacity-50"
                    >
                      <RefreshCw size={11} className={runningDue ? "animate-spin" : ""} />
                      <span>Verificar fila</span>
                    </button>
                  ) : null}
                </div>
              </>
            ) : (
              <>
                <div className="mt-1 text-sm font-semibold text-ink">Instagram desconectado</div>
                <Link
                  href="/marketing?tab=estudio"
                  className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-wine hover:underline"
                >
                  Conectar no Estúdio IA
                </Link>
              </>
            )
          ) : (
            <>
              <div className="mt-1 text-sm font-semibold text-ink">Modo editorial</div>
              <div className="mt-0.5 text-xs text-ink-soft">Organize e baixe suas artes</div>
            </>
          )}
        </div>
      </div>

      {/* Controls Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-paper p-3.5 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-lg border border-line bg-cream/60 p-0.5">
            <button
              type="button"
              onClick={() => setMonth((prev) => shiftCalendarMonth(prev, -1))}
              aria-label="Mês anterior"
              className="rounded-md p-1.5 text-ink-soft hover:bg-paper hover:text-ink"
            >
              <ChevronLeft size={16} />
            </button>
            <span className="min-w-36 px-3 text-center text-sm font-semibold text-ink">
              {formatMonthLabel(month)}
            </span>
            <button
              type="button"
              onClick={() => setMonth((prev) => shiftCalendarMonth(prev, 1))}
              aria-label="Próximo mês"
              className="rounded-md p-1.5 text-ink-soft hover:bg-paper hover:text-ink"
            >
              <ChevronRight size={16} />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setMonth(todayStr.slice(0, 7))}
            className="rounded-lg border border-line bg-paper px-3 py-1.5 text-xs font-medium text-ink hover:bg-sand"
          >
            Hoje
          </button>

          <div className="inline-flex rounded-lg border border-line bg-cream/60 p-0.5">
            <button
              type="button"
              onClick={() => setView("calendar")}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition ${
                view === "calendar"
                  ? "bg-[var(--brand-secondary,#0f172a)] text-white"
                  : "text-ink-soft hover:text-ink"
              }`}
            >
              <LayoutGrid size={13} />
              <span>Calendário</span>
            </button>
            <button
              type="button"
              onClick={() => setView("list")}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition ${
                view === "list"
                  ? "bg-[var(--brand-secondary,#0f172a)] text-white"
                  : "text-ink-soft hover:text-ink"
              }`}
            >
              <List size={13} />
              <span>Lista</span>
            </button>
          </div>

          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value as "ALL" | PlannerPostStatus)}
            aria-label="Filtrar por status"
            className="h-8 rounded-lg border border-line bg-paper px-2.5 text-xs font-medium text-ink focus:border-wine focus:outline-none"
          >
            <option value="ALL">Todos os status</option>
            <option value="SCHEDULED">Agendados</option>
            <option value="PUBLISHED">Publicados</option>
            <option value="DRAFT">Rascunhos</option>
            <option value="FAILED">Com erro</option>
          </select>

          <select
            value={targetFilter}
            onChange={(event) => setTargetFilter(event.target.value as "ALL" | PlannerPublishTarget)}
            aria-label="Filtrar por formato"
            className="h-8 rounded-lg border border-line bg-paper px-2.5 text-xs font-medium text-ink focus:border-wine focus:outline-none"
          >
            <option value="ALL">Feed e Stories</option>
            <option value="FEED">Somente Feed</option>
            <option value="STORY">Somente Stories</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {aiStudioEnabled ? (
            <Link
              href="/marketing?tab=estudio"
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-line bg-paper px-3 py-2 text-xs font-semibold text-ink transition hover:bg-sand"
            >
              <Sparkles size={14} className="text-wine" />
              <span>Criar arte no Estúdio IA</span>
            </Link>
          ) : null}

          {canManage ? (
            <button
              type="button"
              onClick={() => openCreateModal({ date: todayStr })}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-wine px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-wine-deep"
            >
              <Plus size={15} />
              <span>Agendar postagem</span>
            </button>
          ) : null}
        </div>
      </div>

      {/* Main View: Calendar OR List */}
      {view === "calendar" ? (
        <div className="overflow-x-auto rounded-2xl border border-line bg-paper shadow-xs">
          <div className="min-w-[760px]">
            <div className="grid grid-cols-7 border-b border-line bg-cream/80">
              {WEEKDAYS.map((day) => (
                <div
                  key={day}
                  className="px-3 py-2.5 text-center text-[11px] font-semibold uppercase tracking-wider text-ink-soft"
                >
                  {day}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 divide-x divide-y divide-line">
              {cells.map((cell) => {
                const dayPosts = postsByDate.get(cell.dateStr) ?? [];
                const daySeasonals = seasonalByDate.get(cell.dateStr) ?? [];

                return (
                  <div
                    key={cell.dateStr}
                    className={`group flex min-h-[132px] flex-col gap-1.5 p-2 transition-colors ${
                      cell.inCurrentMonth ? "bg-paper" : "bg-cream/50 text-ink-soft/60"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-xs font-semibold tabular-nums ${
                          cell.isToday
                            ? "bg-wine text-white"
                            : cell.inCurrentMonth
                              ? "text-ink"
                              : "text-ink-soft/60"
                        }`}
                      >
                        {cell.day}
                      </span>

                      {canManage ? (
                        <button
                          type="button"
                          onClick={() => openCreateModal({ date: cell.dateStr })}
                          title={`Agendar para ${cell.dateStr.split("-").reverse().join("/")}`}
                          className="flex h-6 w-6 items-center justify-center rounded-md text-ink-soft opacity-0 transition hover:bg-gold-soft hover:text-wine-deep group-hover:opacity-100 focus:opacity-100"
                        >
                          <Plus size={14} />
                        </button>
                      ) : null}
                    </div>

                    {/* Seasonal Beauty Date Suggestion */}
                    {daySeasonals.map((seasonal) => (
                      <button
                        key={seasonal.title}
                        type="button"
                        disabled={!canManage}
                        onClick={() =>
                          openCreateModal({
                            date: cell.dateStr,
                            title: seasonal.title,
                            caption: `${seasonal.suggestion}\n\nAgende seu horário no ${salonName}!`,
                          })
                        }
                        title={seasonal.suggestion}
                        className="flex items-center gap-1 rounded-md bg-gold-soft/65 px-1.5 py-1 text-left text-[10.5px] font-semibold text-wine-deep transition hover:bg-gold-soft disabled:cursor-default"
                      >
                        <Sparkles size={10} className="shrink-0" />
                        <span className="truncate">{seasonal.title}</span>
                      </button>
                    ))}

                    {/* Scheduled / Published Posts in Day */}
                    <div className="flex flex-col gap-1.5">
                      {dayPosts.map((post) => (
                        <button
                          key={post.id}
                          type="button"
                          onClick={() => openEditModal(post)}
                          className="flex items-center gap-2 rounded-lg border border-line bg-paper p-1.5 text-left shadow-2xs transition hover:border-wine/50 hover:bg-cream/60"
                        >
                          <img
                            src={post.imageUrl}
                            alt=""
                            className="h-8 w-8 shrink-0 rounded-md object-cover bg-sand"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1 text-[10px] font-medium tabular-nums text-ink-soft">
                              <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${statusDotClasses(post.status)}`} />
                              <span>{postPlannerTime(post)}</span>
                              <span>·</span>
                              <span className="uppercase">{post.publishTarget === "STORY" ? "Story" : "Feed"}</span>
                            </div>
                            <div className="truncate text-[11.5px] font-semibold text-ink">
                              {post.title}
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        /* List View */
        <div className="space-y-3">
          {monthPostsGrouped.length ? (
            monthPostsGrouped.map(({ dateStr, items }) => (
              <div key={dateStr} className="rounded-2xl border border-line bg-paper shadow-xs overflow-hidden">
                <div className="flex items-center justify-between border-b border-line bg-cream/70 px-4 py-2.5">
                  <span className="text-xs font-semibold capitalize text-ink">
                    {formatDayLabel(dateStr)}
                  </span>
                  <span className="text-xs tabular-nums text-ink-soft">
                    {items.length} {items.length === 1 ? "postagem" : "postagens"}
                  </span>
                </div>
                <div className="divide-y divide-line">
                  {items.map((post) => (
                    <div key={post.id} className="flex flex-wrap items-center gap-4 p-4">
                      <button
                        type="button"
                        onClick={() => openEditModal(post)}
                        className="shrink-0 overflow-hidden rounded-xl border border-line bg-sand"
                      >
                        <img src={post.imageUrl} alt="" className="h-16 w-16 object-cover" />
                      </button>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-ink">{post.title}</span>
                          <span
                            className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${statusBadgeClasses(
                              post.status,
                            )}`}
                          >
                            {PLANNER_STATUS_LABEL[post.status]}
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-full bg-sand px-2 py-0.5 text-[11px] font-medium tabular-nums text-ink-soft">
                            <Clock size={11} />
                            {postPlannerTime(post)} · {post.publishTarget === "STORY" ? "Stories" : "Feed"}
                          </span>
                        </div>
                        {post.caption ? (
                          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-ink-soft">
                            {post.caption}
                          </p>
                        ) : null}
                        {post.errorMessage ? (
                          <p className="mt-1 text-xs font-medium text-red-600">{post.errorMessage}</p>
                        ) : null}
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditModal(post)}
                          className="rounded-lg border border-line bg-paper px-3 py-1.5 text-xs font-semibold text-ink hover:bg-sand"
                        >
                          {post.status === "PUBLISHED" ? "Detalhes" : "Editar / Reagendar"}
                        </button>
                        {canManage && instagramPublishEnabled && post.status !== "PUBLISHED" ? (
                          <button
                            type="button"
                            disabled={publishingId === post.id}
                            onClick={() => void handlePublishNow(post)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-wine px-3 py-1.5 text-xs font-semibold text-white hover:bg-wine-deep disabled:opacity-50"
                          >
                            {publishingId === post.id ? (
                              <Loader2 size={13} className="animate-spin" />
                            ) : (
                              <Send size={13} />
                            )}
                            <span>Publicar agora</span>
                          </button>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))
          ) : (
            <div className="rounded-2xl border border-line bg-paper px-6 py-12 text-center shadow-xs">
              <CalendarIcon size={28} className="mx-auto mb-2.5 text-ink-soft/60" />
              <p className="text-sm font-semibold text-ink">
                Nenhuma postagem agendada em {formatMonthLabel(month)}
              </p>
              <p className="mt-1 text-xs text-ink-soft">
                Agende uma arte do Estúdio IA ou envie uma imagem pronta para montar seu calendário.
              </p>
              {canManage ? (
                <button
                  type="button"
                  onClick={() => openCreateModal({ date: todayStr })}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-wine px-4 py-2 text-xs font-semibold text-white hover:bg-wine-deep"
                >
                  <Plus size={14} />
                  <span>Agendar primeira postagem</span>
                </button>
              ) : null}
            </div>
          )}
        </div>
      )}

      {/* Unscheduled Drafts Tray (Studio IA arts ready to put on the calendar) */}
      {unscheduledDrafts.length > 0 ? (
        <div className="rounded-2xl border border-line bg-paper p-4 shadow-xs">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-ink">
                Artes prontas para agendar ({unscheduledDrafts.length})
              </h2>
              <p className="text-xs text-ink-soft">
                Rascunhos salvos no Estúdio IA ou no Planner que ainda estão sem data definida.
              </p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {unscheduledDrafts.slice(0, 8).map((draft) => (
              <div
                key={draft.id}
                className="flex items-center gap-3 rounded-xl border border-line bg-cream/40 p-2.5"
              >
                <img
                  src={draft.imageUrl}
                  alt=""
                  className="h-14 w-14 shrink-0 rounded-lg object-cover bg-sand"
                />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-semibold text-ink">{draft.title}</div>
                  <div className="mt-0.5 text-[11px] text-ink-soft">
                    {draft.publishTarget === "STORY" ? "Stories" : "Feed"}
                  </div>
                  <button
                    type="button"
                    onClick={() => openEditModal(draft)}
                    className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-wine hover:underline"
                  >
                    <CalendarIcon size={12} />
                    <span>Definir data</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* CREATE / EDIT MODAL */}
      {modal.kind !== "closed" ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-[1px]">
          <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-line bg-paper shadow-2xl">
            <div className="flex items-center justify-between border-b border-line bg-[var(--brand-secondary,#0f172a)] px-5 py-4 text-white">
              <div>
                <h2 className="text-base font-semibold">
                  {modal.kind === "create" ? "Agendar postagem" : modal.post.title}
                </h2>
                <p className="text-xs text-slate-300">
                  {modal.kind === "create"
                    ? "Escolha uma arte do Estúdio IA ou envie sua própria imagem."
                    : `Status atual: ${PLANNER_STATUS_LABEL[modal.post.status]}`}
                </p>
              </div>
              <button
                type="button"
                onClick={closeModal}
                aria-label="Fechar"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
              >
                <X size={16} />
              </button>
            </div>

            <form
              onSubmit={modal.kind === "create" ? handleSaveCreate : handleSaveEdit}
              className="grid min-h-0 flex-1 gap-5 overflow-y-auto p-5 md:grid-cols-[260px_minmax(0,1fr)]"
            >
              {/* Left Preview Column */}
              <div className="flex flex-col gap-3">
                {modal.kind === "create" ? (
                  <div className="grid grid-cols-2 gap-1 rounded-lg border border-line bg-cream p-1">
                    <button
                      type="button"
                      onClick={() => setFormSourceMode("studio")}
                      className={`rounded-md px-2 py-1.5 text-xs font-semibold transition ${
                        formSourceMode === "studio"
                          ? "bg-paper text-ink shadow-2xs"
                          : "text-ink-soft hover:text-ink"
                      }`}
                    >
                      Estúdio IA
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormSourceMode("upload")}
                      className={`rounded-md px-2 py-1.5 text-xs font-semibold transition ${
                        formSourceMode === "upload"
                          ? "bg-paper text-ink shadow-2xs"
                          : "text-ink-soft hover:text-ink"
                      }`}
                    >
                      Enviar foto
                    </button>
                  </div>
                ) : null}

                {/* Artwork Preview Box */}
                <div className="relative flex aspect-[4/5] w-full items-center justify-center overflow-hidden rounded-xl border border-line bg-sand">
                  {modal.kind === "edit" ? (
                    <img
                      src={formImageDataUrl || modal.post.imageUrl}
                      alt={modal.post.title}
                      className="h-full w-full object-cover"
                    />
                  ) : selectedStudioPreview ? (
                    <img
                      src={selectedStudioPreview}
                      alt="Prévia da arte"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="px-4 text-center text-xs text-ink-soft">
                      <ImagePlus size={26} className="mx-auto mb-2 opacity-60" />
                      Selecione uma arte ou envie uma imagem JPG/PNG.
                    </div>
                  )}
                </div>

                {/* Source Picker */}
                {modal.kind === "create" && formSourceMode === "studio" ? (
                  reusableArtworks.length ? (
                    <div className="space-y-1.5">
                      <span className="text-[11px] font-semibold uppercase tracking-wide text-ink-soft">
                        Artes salvas do salão
                      </span>
                      <div className="grid max-h-36 grid-cols-4 gap-1.5 overflow-y-auto pr-1">
                        {reusableArtworks.map((art) => (
                          <button
                            key={art.id}
                            type="button"
                            onClick={() => {
                              setFormSourcePostId(art.id);
                              if (!formTitle) setFormTitle(art.title);
                              if (!formCaption) setFormCaption(art.caption);
                              setFormTarget(art.publishTarget);
                            }}
                            className={`overflow-hidden rounded-lg border-2 transition ${
                              formSourcePostId === art.id ? "border-wine" : "border-transparent hover:border-line"
                            }`}
                          >
                            <img src={art.imageUrl} alt={art.title} className="aspect-square w-full object-cover" />
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-ink-soft">
                      Nenhuma arte salva ainda. Envie uma foto na aba ao lado ou crie no Estúdio IA.
                    </p>
                  )
                ) : null}

                {modal.kind === "create" && formSourceMode === "upload" ? (
                  <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-wine/40 bg-gold-soft/25 px-3 py-2.5 text-xs font-semibold text-wine-deep transition hover:bg-gold-soft/45">
                    <ImagePlus size={15} />
                    <span>{formImageDataUrl ? "Trocar imagem" : "Escolher imagem"}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(event) => void handleFileSelect(event.target.files?.[0] ?? null)}
                    />
                  </label>
                ) : null}

                {modal.kind === "edit" ? (
                  <div className="flex flex-wrap gap-2">
                    <a
                      href={modal.post.imageUrl}
                      download
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-line bg-paper px-3 py-2 text-xs font-semibold text-ink hover:bg-sand"
                    >
                      <Download size={13} />
                      <span>Baixar</span>
                    </a>
                    {modal.post.instagramPermalink ? (
                      <a
                        href={modal.post.instagramPermalink}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-line bg-paper px-3 py-2 text-xs font-semibold text-wine hover:bg-sand"
                      >
                        <ExternalLink size={13} />
                        <span>Ver no IG</span>
                      </a>
                    ) : null}
                  </div>
                ) : null}
              </div>

              {/* Right Form Column */}
              <div className="flex flex-col gap-3.5">
                {modal.kind === "edit" && modal.post.errorMessage ? (
                  <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
                    <strong>Erro na última tentativa:</strong> {modal.post.errorMessage}
                  </div>
                ) : null}

                <label className="grid gap-1 text-xs font-medium text-ink-soft">
                  <span>Título interno</span>
                  <input
                    value={formTitle}
                    onChange={(event) => setFormTitle(event.target.value)}
                    required
                    placeholder="Ex.: Promoção Escova + Hidratação"
                    className="h-10 rounded-lg border border-line bg-paper px-3 text-sm text-ink focus:border-wine focus:outline-none"
                  />
                </label>

                <div className="grid gap-3 sm:grid-cols-3">
                  <label className="grid gap-1 text-xs font-medium text-ink-soft">
                    <span>Formato</span>
                    <select
                      value={formTarget}
                      onChange={(event) => setFormTarget(event.target.value as PlannerPublishTarget)}
                      disabled={modal.kind === "edit" && modal.post.status === "PUBLISHED"}
                      className="h-10 rounded-lg border border-line bg-paper px-2.5 text-sm text-ink focus:border-wine focus:outline-none disabled:opacity-60"
                    >
                      <option value="FEED">Feed</option>
                      <option value="STORY">Stories</option>
                    </select>
                  </label>

                  <label className="grid gap-1 text-xs font-medium text-ink-soft">
                    <span>Data</span>
                    <input
                      type="date"
                      value={formDate}
                      onChange={(event) => setFormDate(event.target.value)}
                      disabled={
                        formStatus === "DRAFT" ||
                        (modal.kind === "edit" && modal.post.status === "PUBLISHED")
                      }
                      className="h-10 rounded-lg border border-line bg-paper px-2.5 text-sm tabular-nums text-ink focus:border-wine focus:outline-none disabled:opacity-50"
                    />
                  </label>

                  <label className="grid gap-1 text-xs font-medium text-ink-soft">
                    <span>Horário</span>
                    <input
                      type="time"
                      value={formTime}
                      onChange={(event) => setFormTime(event.target.value)}
                      disabled={
                        formStatus === "DRAFT" ||
                        (modal.kind === "edit" && modal.post.status === "PUBLISHED")
                      }
                      className="h-10 rounded-lg border border-line bg-paper px-2.5 text-sm tabular-nums text-ink focus:border-wine focus:outline-none disabled:opacity-50"
                    />
                  </label>
                </div>

                {modal.kind === "create" || modal.post.status !== "PUBLISHED" ? (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setFormStatus("SCHEDULED")}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                        formStatus === "SCHEDULED"
                          ? "border-wine bg-gold-soft/60 text-wine-deep"
                          : "border-line bg-paper text-ink-soft hover:text-ink"
                      }`}
                    >
                      Agendar para esta data
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormStatus("DRAFT")}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                        formStatus === "DRAFT"
                          ? "border-ink bg-sand text-ink"
                          : "border-line bg-paper text-ink-soft hover:text-ink"
                      }`}
                    >
                      Salvar como rascunho (sem data)
                    </button>
                  </div>
                ) : null}

                <label className="grid gap-1 text-xs font-medium text-ink-soft">
                  <span>Legenda do Instagram</span>
                  <textarea
                    value={formCaption}
                    onChange={(event) => setFormCaption(event.target.value)}
                    rows={5}
                    placeholder="Escreva a legenda, chamada para agendamento e hashtags..."
                    className="rounded-lg border border-line bg-paper p-3 text-sm leading-relaxed text-ink focus:border-wine focus:outline-none"
                  />
                </label>

                <label className="grid gap-1 text-xs font-medium text-ink-soft">
                  <span>Observações internas (não vai para o Instagram)</span>
                  <input
                    value={formNotes}
                    onChange={(event) => setFormNotes(event.target.value)}
                    placeholder="Ex.: Marcar profissional @maria e colocar figurinha de link nos Stories"
                    className="h-10 rounded-lg border border-line bg-paper px-3 text-sm text-ink focus:border-wine focus:outline-none"
                  />
                </label>

                {/* Modal Footer Actions */}
                <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4">
                  {modal.kind === "edit" && canManage ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void handleDuplicate(modal.post)}
                        className="inline-flex items-center gap-1 rounded-lg border border-line bg-paper px-3 py-2 text-xs font-semibold text-ink hover:bg-sand"
                      >
                        <Copy size={13} />
                        <span>Duplicar</span>
                      </button>

                      {confirmDeleteId === modal.post.id ? (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => void handleDelete(modal.post.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-3 py-2 text-xs font-semibold text-white hover:bg-red-700"
                        >
                          <Trash2 size={13} />
                          <span>Confirmar exclusão</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(modal.post.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
                        >
                          <Trash2 size={13} />
                          <span>Excluir</span>
                        </button>
                      )}
                    </div>
                  ) : (
                    <div />
                  )}

                  <div className="flex flex-wrap items-center gap-2">
                    {modal.kind === "edit" &&
                    canManage &&
                    instagramPublishEnabled &&
                    modal.post.status !== "PUBLISHED" ? (
                      <button
                        type="button"
                        disabled={publishingId === modal.post.id}
                        onClick={() => void handlePublishNow(modal.post)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-wine/35 bg-gold-soft/45 px-3.5 py-2 text-xs font-semibold text-wine-deep hover:bg-gold-soft disabled:opacity-50"
                      >
                        {publishingId === modal.post.id ? (
                          <Loader2 size={13} className="animate-spin" />
                        ) : (
                          <Send size={13} />
                        )}
                        <span>Publicar agora</span>
                      </button>
                    ) : null}

                    {canManage ? (
                      <button
                        type="submit"
                        disabled={saving}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-wine px-4 py-2 text-xs font-semibold text-white hover:bg-wine-deep disabled:opacity-50"
                      >
                        {saving ? <Loader2 size={13} className="animate-spin" /> : null}
                        <span>{modal.kind === "create" ? "Salvar no Planner" : "Salvar alterações"}</span>
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
