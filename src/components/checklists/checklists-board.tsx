"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronLeft,
  ChevronRight,
  ListChecks,
  Pencil,
  Plus,
  Search,
  Trash2,
  Users,
  X,
} from "lucide-react";
import type {
  ChecklistExecutionCard,
  ChecklistsBoardData,
  ChecklistTemplateView,
} from "@/lib/checklists-server";
import {
  CHECKLIST_CATEGORIES,
  CHECKLIST_CATEGORY_LABEL,
  CHECKLIST_FREQUENCIES,
  CHECKLIST_FREQUENCY_LABEL,
  CHECKLIST_STARTER_TEMPLATES,
  computeChecklistProgress,
} from "@/lib/checklists";
import { shiftCalendarDate } from "@/lib/dates";
import {
  deleteChecklist,
  saveChecklist,
  toggleChecklistActive,
  toggleChecklistItem,
} from "@/app/actions/checklists";
import { useConfirm } from "@/components/confirm-dialog";

type DraftItem = {
  key: string;
  id?: string;
  title: string;
  required: boolean;
};

function makeKey() {
  return `it_${Math.random().toString(36).slice(2, 9)}`;
}

function formatDateHeading(dateStr: string): string {
  const [y, m, d] = dateStr.split("-");
  if (!y || !m || !d) return dateStr;
  return `${d}/${m}/${y}`;
}

export function ChecklistsBoard({ initialData }: { initialData: ChecklistsBoardData }) {
  const router = useRouter();
  const confirm = useConfirm();
  const [isPending, startTransition] = useTransition();

  const [view, setView] = useState<"execution" | "templates">("execution");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "PENDING" | "DONE">("ALL");
  const [professionalFilter, setProfessionalFilter] = useState<string>("ALL");
  const [query, setQuery] = useState("");
  const [toast, setToast] = useState<string | null>(null);

  // Optimistic toggle state keyed by `${checklistId}:${professionalId}:${periodKey}:${itemId}`
  const [optimisticMap, setOptimisticMap] = useState<Record<string, boolean>>({});

  // Modal state for creating/editing checklist
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string>("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<string>("ABERTURA");
  const [frequency, setFrequency] = useState<string>("DAILY");
  const [dueTime, setDueTime] = useState("");
  const [selectedProfIds, setSelectedProfIds] = useState<string[]>([]);
  const [draftItems, setDraftItems] = useState<DraftItem[]>([]);
  const [newItemText, setNewItemText] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  function notify(msg: string) {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3200);
  }

  function navigateDate(nextDate: string) {
    setOptimisticMap({});
    startTransition(() => {
      router.push(`/checklists?date=${encodeURIComponent(nextDate)}`);
    });
  }

  const hydratedExecutions = useMemo<ChecklistExecutionCard[]>(() => {
    return initialData.executions.map((exec) => {
      const completedSet = new Set<string>();
      const items = exec.items.map((item) => {
        const key = `${exec.checklistId}:${exec.professionalId}:${exec.periodKey}:${item.id}`;
        const completed = key in optimisticMap ? optimisticMap[key] : item.completed;
        if (completed) completedSet.add(item.id);
        return { ...item, completed };
      });
      const progress = computeChecklistProgress(items, completedSet);
      return { ...exec, items, progress };
    });
  }, [initialData.executions, optimisticMap]);

  const liveSummary = useMemo(() => {
    const total = hydratedExecutions.length;
    const done = hydratedExecutions.filter((e) => e.progress.isComplete).length;
    return {
      activeTemplatesCount: initialData.summary.activeTemplatesCount,
      totalAssignmentsCount: total,
      completedAssignmentsCount: done,
      pendingAssignmentsCount: Math.max(0, total - done),
      completionRatePct: total > 0 ? Math.round((done / total) * 100) : 0,
    };
  }, [hydratedExecutions, initialData.summary.activeTemplatesCount]);

  const filteredExecutions = useMemo(() => {
    const q = query.trim().toLowerCase();
    return hydratedExecutions.filter((exec) => {
      if (professionalFilter !== "ALL" && exec.professionalId !== professionalFilter) return false;
      if (statusFilter === "PENDING" && exec.progress.isComplete) return false;
      if (statusFilter === "DONE" && !exec.progress.isComplete) return false;
      if (!q) return true;
      return `${exec.title} ${exec.professionalName} ${CHECKLIST_CATEGORY_LABEL[exec.category] ?? ""} ${exec.items.map((i) => i.title).join(" ")}`
        .toLowerCase()
        .includes(q);
    });
  }, [hydratedExecutions, professionalFilter, query, statusFilter]);

  const filteredTemplates = useMemo(() => {
    const q = query.trim().toLowerCase();
    return initialData.templates.filter((tpl) => {
      if (professionalFilter !== "ALL" && !tpl.professionalIds.includes(professionalFilter)) {
        return false;
      }
      if (!q) return true;
      return `${tpl.title} ${tpl.description ?? ""} ${tpl.professionals.map((p) => p.name).join(" ")}`
        .toLowerCase()
        .includes(q);
    });
  }, [initialData.templates, professionalFilter, query]);

  function openNewModal(starterIndex?: number) {
    setEditingId("");
    setFormError(null);
    setNewItemText("");
    if (typeof starterIndex === "number" && CHECKLIST_STARTER_TEMPLATES[starterIndex]) {
      const tpl = CHECKLIST_STARTER_TEMPLATES[starterIndex];
      setTitle(tpl.title);
      setDescription(tpl.description);
      setCategory(tpl.category);
      setFrequency(tpl.frequency);
      setDueTime(tpl.dueTime);
      setDraftItems(tpl.items.map((text) => ({ key: makeKey(), title: text, required: true })));
    } else {
      setTitle("");
      setDescription("");
      setCategory("ABERTURA");
      setFrequency("DAILY");
      setDueTime("");
      setDraftItems([
        { key: makeKey(), title: "", required: true },
        { key: makeKey(), title: "", required: true },
      ]);
    }
    setSelectedProfIds(initialData.professionals.map((p) => p.id));
    setModalOpen(true);
  }

  function openEditModal(tpl: ChecklistTemplateView) {
    setEditingId(tpl.id);
    setTitle(tpl.title);
    setDescription(tpl.description ?? "");
    setCategory(tpl.category);
    setFrequency(tpl.frequency);
    setDueTime(tpl.dueTime ?? "");
    setSelectedProfIds(tpl.professionalIds);
    setDraftItems(
      tpl.items.length > 0
        ? tpl.items.map((item) => ({
            key: item.id,
            id: item.id,
            title: item.title,
            required: item.required,
          }))
        : [{ key: makeKey(), title: "", required: true }],
    );
    setNewItemText("");
    setFormError(null);
    setModalOpen(true);
  }

  function applyStarter(index: number) {
    const tpl = CHECKLIST_STARTER_TEMPLATES[index];
    if (!tpl) return;
    setTitle(tpl.title);
    setDescription(tpl.description);
    setCategory(tpl.category);
    setFrequency(tpl.frequency);
    setDueTime(tpl.dueTime);
    setDraftItems(tpl.items.map((text) => ({ key: makeKey(), title: text, required: true })));
  }

  function toggleProfSelection(profId: string) {
    setSelectedProfIds((prev) =>
      prev.includes(profId) ? prev.filter((id) => id !== profId) : [...prev, profId],
    );
  }

  function addDraftItem() {
    const trimmed = newItemText.trim();
    if (!trimmed) {
      setDraftItems((prev) => [...prev, { key: makeKey(), title: "", required: true }]);
      return;
    }
    setDraftItems((prev) => [...prev, { key: makeKey(), title: trimmed, required: true }]);
    setNewItemText("");
  }

  function moveDraftItem(index: number, delta: -1 | 1) {
    setDraftItems((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next;
    });
  }

  async function handleSaveChecklist(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    const cleanedItems = draftItems
      .map((item) => ({ id: item.id, title: item.title.trim(), required: item.required }))
      .filter((item) => item.title.length > 0);
    if (newItemText.trim()) {
      cleanedItems.push({ id: undefined, title: newItemText.trim(), required: true });
    }

    if (!title.trim()) {
      setFormError("Informe o título do checklist.");
      return;
    }
    if (cleanedItems.length === 0) {
      setFormError("Adicione pelo menos uma tarefa ao checklist.");
      return;
    }

    setSaving(true);
    try {
      const fd = new FormData();
      if (editingId) fd.set("id", editingId);
      fd.set("title", title.trim());
      fd.set("description", description.trim());
      fd.set("category", category);
      fd.set("frequency", frequency);
      fd.set("dueTime", dueTime);
      fd.set("itemsJson", JSON.stringify(cleanedItems));
      for (const profId of selectedProfIds) {
        fd.append("professionalId", profId);
      }

      const res = await saveChecklist(fd);
      if (res && "error" in res && res.error) {
        setFormError(res.error);
        return;
      }

      setModalOpen(false);
      notify(editingId ? "Checklist atualizado." : "Checklist criado e vinculado.");
      startTransition(() => {
        router.refresh();
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleItem(exec: ChecklistExecutionCard, itemId: string, nextCompleted: boolean) {
    const key = `${exec.checklistId}:${exec.professionalId}:${exec.periodKey}:${itemId}`;
    setOptimisticMap((prev) => ({ ...prev, [key]: nextCompleted }));

    const fd = new FormData();
    fd.set("checklistId", exec.checklistId);
    fd.set("itemId", itemId);
    fd.set("professionalId", exec.professionalId);
    fd.set("date", initialData.date);
    fd.set("completed", nextCompleted ? "1" : "0");

    const res = await toggleChecklistItem(fd);
    if (res && "error" in res && res.error) {
      setOptimisticMap((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
      notify(res.error);
      return;
    }

    startTransition(() => {
      router.refresh();
    });
  }

  async function handleToggleActive(tpl: ChecklistTemplateView) {
    const res = await toggleChecklistActive(tpl.id, !tpl.active);
    if (res && "error" in res && res.error) {
      notify(res.error);
      return;
    }
    notify(tpl.active ? "Checklist pausado." : "Checklist ativado.");
    startTransition(() => {
      router.refresh();
    });
  }

  async function handleDelete(tpl: ChecklistTemplateView) {
    const ok = await confirm({
      title: `Excluir "${tpl.title}"?`,
      description: "O checklist, suas tarefas e o histórico de marcações serão removidos.",
      confirmLabel: "Excluir",
      danger: true,
    });
    if (!ok) return;
    const res = await deleteChecklist(tpl.id);
    if (res && "error" in res && res.error) {
      notify(res.error);
      return;
    }
    notify("Checklist excluído.");
    startTransition(() => {
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      {toast ? (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 rounded-xl bg-[var(--brand-secondary,#0f172a)] px-4 py-2.5 text-sm font-medium text-white shadow-lg"
        >
          {toast}
        </div>
      ) : null}

      {/* Top Workspace Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight text-ink">Checklists da equipe</h1>
          <p className="mt-1 text-sm text-ink-soft">
            Crie rotinas operacionais, vincule às profissionais e acompanhe o cumprimento em tempo real.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Period Date Stepper */}
          <div className="flex items-center rounded-xl border border-line bg-paper p-1">
            <button
              type="button"
              onClick={() => navigateDate(shiftCalendarDate(initialData.date, -1))}
              aria-label="Dia anterior"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-ink-soft transition hover:bg-sand hover:text-ink"
            >
              <ChevronLeft size={16} />
            </button>
            <input
              type="date"
              value={initialData.date}
              onChange={(e) => {
                if (e.target.value) navigateDate(e.target.value);
              }}
              aria-label="Selecionar data"
              className="h-9 bg-transparent px-2 text-xs font-medium tabular-nums text-ink focus:outline-none"
            />
            <button
              type="button"
              onClick={() => navigateDate(shiftCalendarDate(initialData.date, 1))}
              aria-label="Próximo dia"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-ink-soft transition hover:bg-sand hover:text-ink"
            >
              <ChevronRight size={16} />
            </button>
            {initialData.date !== initialData.today ? (
              <button
                type="button"
                onClick={() => navigateDate(initialData.today)}
                className="ml-1 rounded-lg bg-sand px-2.5 py-1.5 text-xs font-medium text-ink transition hover:bg-gold-soft/70 whitespace-nowrap shrink-0"
              >
                Hoje
              </button>
            ) : null}
          </div>

          {initialData.canCreate ? (
            <button
              type="button"
              onClick={() => openNewModal()}
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-wine px-4 text-sm font-semibold text-white transition hover:bg-wine-deep active:scale-[0.99] whitespace-nowrap shrink-0"
            >
              <Plus size={17} />
              Novo checklist
            </button>
          ) : null}
        </div>
      </div>

      {/* 4-Column Operational KPI Strip */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-line bg-paper p-4">
          <p className="text-xs font-medium text-ink-soft">Modelos ativos</p>
          <p className="mt-1.5 text-2xl font-semibold tabular-nums text-ink">
            {liveSummary.activeTemplatesCount}
          </p>
        </div>
        <div className="rounded-xl border border-line bg-paper p-4">
          <p className="text-xs font-medium text-ink-soft">
            Vinculados em {formatDateHeading(initialData.date)}
          </p>
          <p className="mt-1.5 text-2xl font-semibold tabular-nums text-ink">
            {liveSummary.totalAssignmentsCount}
          </p>
        </div>
        <div className="rounded-xl border border-line bg-paper p-4">
          <p className="text-xs font-medium text-ink-soft">Concluídos</p>
          <p className="mt-1.5 text-2xl font-semibold tabular-nums text-emerald-700">
            {liveSummary.completedAssignmentsCount}
            <span className="text-sm font-normal text-ink-soft">
              /{liveSummary.totalAssignmentsCount}
            </span>
          </p>
        </div>
        <div className="rounded-xl border border-line bg-paper p-4">
          <p className="text-xs font-medium text-ink-soft">Taxa de conclusão</p>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <p className="text-2xl font-semibold tabular-nums text-ink">
              {liveSummary.completionRatePct}%
            </p>
            <span className="text-xs text-ink-soft tabular-nums">
              {liveSummary.pendingAssignmentsCount} pendente
              {liveSummary.pendingAssignmentsCount === 1 ? "" : "s"}
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-sand">
            <div
              className="h-full rounded-full bg-wine transition-all duration-200"
              style={{ width: `${liveSummary.completionRatePct}%` }}
            />
          </div>
        </div>
      </section>

      {/* Toolbar: Segmented View + Filters */}
      <section className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
        <div className="inline-flex rounded-xl border border-line bg-paper p-1">
          <button
            type="button"
            onClick={() => setView("execution")}
            className={`h-9 rounded-lg px-3.5 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
              view === "execution"
                ? "bg-[var(--brand-secondary,#0f172a)] text-white"
                : "text-ink-soft hover:text-ink"
            }`}
          >
            Acompanhamento ({liveSummary.totalAssignmentsCount})
          </button>
          <button
            type="button"
            onClick={() => setView("templates")}
            className={`h-9 rounded-lg px-3.5 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
              view === "templates"
                ? "bg-[var(--brand-secondary,#0f172a)] text-white"
                : "text-ink-soft hover:text-ink"
            }`}
          >
            Modelos e vínculos ({initialData.templates.length})
          </button>
        </div>

        <div className="flex flex-1 flex-wrap items-center justify-end gap-2.5">
          <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
            <Search
              size={15}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar checklist, tarefa ou profissional..."
              className="h-10 w-full rounded-xl border border-line bg-paper pl-9 pr-3 text-sm text-ink placeholder:text-ink-soft focus:border-wine focus:outline-none"
            />
          </div>

          {initialData.canViewAll && initialData.professionals.length > 0 ? (
            <select
              value={professionalFilter}
              onChange={(e) => setProfessionalFilter(e.target.value)}
              aria-label="Filtrar por profissional"
              className="h-10 rounded-xl border border-line bg-paper px-3 text-xs font-medium text-ink focus:border-wine focus:outline-none"
            >
              <option value="ALL">Todas as profissionais</option>
              {initialData.professionals.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nickname || p.name}
                </option>
              ))}
            </select>
          ) : null}

          {view === "execution" ? (
            <div className="inline-flex rounded-xl border border-line bg-paper p-1">
              {(
                [
                  { id: "ALL", label: "Todos" },
                  { id: "PENDING", label: "Pendentes" },
                  { id: "DONE", label: "Concluídos" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`h-8 rounded-lg px-2.5 text-xs font-medium transition whitespace-nowrap shrink-0 ${
                    statusFilter === tab.id
                      ? "bg-sand font-semibold text-ink"
                      : "text-ink-soft hover:text-ink"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </section>

      {/* VIEW 1: Execution per linked professional */}
      {view === "execution" ? (
        filteredExecutions.length === 0 ? (
          <div className="rounded-2xl border border-line bg-paper p-8 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-sand text-wine">
              <ListChecks size={22} />
            </div>
            <h2 className="mt-3 text-base font-semibold text-ink">
              {initialData.templates.length === 0
                ? "Nenhum checklist criado ainda"
                : "Nenhum checklist pendente para este filtro"}
            </h2>
            <p className="mx-auto mt-1 max-w-md text-sm text-ink-soft">
              {initialData.templates.length === 0
                ? "Comece criando uma rotina do zero ou escolha um dos modelos prontos abaixo e vincule às profissionais."
                : "Ajuste os filtros acima ou selecione outra data para acompanhar as rotinas."}
            </p>

            {initialData.canCreate && initialData.templates.length === 0 ? (
              <div className="mx-auto mt-6 grid max-w-3xl grid-cols-1 gap-3 text-left sm:grid-cols-3">
                {CHECKLIST_STARTER_TEMPLATES.map((starter, idx) => (
                  <button
                    key={starter.title}
                    type="button"
                    onClick={() => openNewModal(idx)}
                    className="flex flex-col justify-between rounded-xl border border-line bg-cream/60 p-4 text-left transition hover:border-wine/50 hover:bg-paper"
                  >
                    <div>
                      <p className="text-sm font-semibold text-ink">{starter.title}</p>
                      <p className="mt-1 text-xs text-ink-soft">
                        {CHECKLIST_CATEGORY_LABEL[starter.category]} ·{" "}
                        {CHECKLIST_FREQUENCY_LABEL[starter.frequency]} · {starter.items.length}{" "}
                        tarefas
                      </p>
                    </div>
                    <span className="mt-3 text-xs font-semibold text-wine">Usar modelo</span>
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        ) : (
          <div
            className={`grid grid-cols-1 gap-4 lg:grid-cols-2 ${isPending ? "opacity-75" : ""}`}
          >
            {filteredExecutions.map((exec) => (
              <article
                key={`${exec.assignmentId}:${exec.periodKey}`}
                className="flex flex-col rounded-2xl border border-line bg-paper p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <div
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xs font-bold text-white"
                      style={{ backgroundColor: exec.professionalColor || "#b45309" }}
                    >
                      {exec.professionalName.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <h3 className="truncate text-base font-semibold text-ink">{exec.title}</h3>
                      <p className="mt-0.5 truncate text-xs text-ink-soft">
                        <span className="font-medium text-ink">{exec.professionalName}</span>
                        {" · "}
                        {CHECKLIST_CATEGORY_LABEL[exec.category] ?? exec.category}
                        {" · "}
                        {CHECKLIST_FREQUENCY_LABEL[exec.frequency] ?? exec.frequency}
                        {exec.dueTime ? ` · até ${exec.dueTime}` : ""}
                      </p>
                    </div>
                  </div>

                  <div className="shrink-0 text-right">
                    <p
                      className={`text-sm font-semibold tabular-nums ${
                        exec.progress.isComplete ? "text-emerald-700" : "text-ink"
                      }`}
                    >
                      {exec.progress.done}/{exec.progress.total}
                    </p>
                    <p className="text-xs text-ink-soft">
                      {exec.progress.isComplete ? "Concluído" : `${exec.progress.pct}%`}
                    </p>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="mt-3.5 h-1.5 w-full overflow-hidden rounded-full bg-sand">
                  <div
                    className={`h-full rounded-full transition-all duration-200 ${
                      exec.progress.isComplete ? "bg-emerald-600" : "bg-wine"
                    }`}
                    style={{ width: `${exec.progress.pct}%` }}
                  />
                </div>

                {/* Task Rows */}
                <ul className="mt-3 divide-y divide-line/70">
                  {exec.items.map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => void handleToggleItem(exec, item.id, !item.completed)}
                        className="flex min-h-[44px] w-full items-center gap-3 py-2 text-left transition hover:bg-cream/60"
                      >
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
                            item.completed
                              ? "border-emerald-600 bg-emerald-600 text-white"
                              : "border-line bg-paper text-transparent"
                          }`}
                        >
                          <Check size={13} strokeWidth={3} />
                        </span>
                        <span
                          className={`min-w-0 flex-1 text-sm ${
                            item.completed ? "text-ink-soft line-through" : "text-ink"
                          }`}
                        >
                          {item.title}
                        </span>
                        {!item.required ? (
                          <span className="shrink-0 text-[11px] text-ink-soft">Opcional</span>
                        ) : null}
                      </button>
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        )
      ) : (
        /* VIEW 2: Templates & Professional Links Management */
        <div className="space-y-3">
          {filteredTemplates.length === 0 ? (
            <div className="rounded-2xl border border-line bg-paper p-8 text-center text-sm text-ink-soft">
              Nenhum modelo de checklist encontrado.
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-line bg-paper">
              <div className="divide-y divide-line">
                {filteredTemplates.map((tpl) => (
                  <div
                    key={tpl.id}
                    className={`flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between ${
                      tpl.active ? "" : "opacity-65"
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline gap-2">
                        <h3 className="text-base font-semibold text-ink">{tpl.title}</h3>
                        <span className="text-xs text-ink-soft">
                          {CHECKLIST_CATEGORY_LABEL[tpl.category] ?? tpl.category}
                          {" · "}
                          {CHECKLIST_FREQUENCY_LABEL[tpl.frequency] ?? tpl.frequency}
                          {tpl.dueTime ? ` · até ${tpl.dueTime}` : ""}
                          {" · "}
                          {tpl.items.length} tarefa{tpl.items.length === 1 ? "" : "s"}
                          {" · "}
                          {tpl.active ? "Ativo" : "Pausado"}
                        </span>
                      </div>

                      {tpl.description ? (
                        <p className="mt-1 text-xs text-ink-soft">{tpl.description}</p>
                      ) : null}

                      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-soft">
                        <span className="inline-flex items-center gap-1 font-medium text-ink">
                          <Users size={13} className="text-wine" />
                          Vinculado a:
                        </span>
                        {tpl.professionals.length === 0 ? (
                          <span>Nenhuma profissional vinculada</span>
                        ) : (
                          <span>{tpl.professionals.map((p) => p.name).join(", ")}</span>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      {initialData.canEdit ? (
                        <>
                          <button
                            type="button"
                            onClick={() => void handleToggleActive(tpl)}
                            className="h-9 rounded-lg border border-line bg-cream px-3 text-xs font-medium text-ink transition hover:bg-sand whitespace-nowrap shrink-0"
                          >
                            {tpl.active ? "Pausar" : "Ativar"}
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(tpl)}
                            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-paper px-3 text-xs font-medium text-ink transition hover:bg-sand whitespace-nowrap shrink-0"
                          >
                            <Pencil size={13} />
                            Editar
                          </button>
                        </>
                      ) : null}
                      {initialData.canRemove ? (
                        <button
                          type="button"
                          onClick={() => void handleDelete(tpl)}
                          aria-label={`Excluir ${tpl.title}`}
                          className="flex h-9 w-9 items-center justify-center rounded-lg border border-rose-200 bg-rose-50/70 text-rose-700 transition hover:bg-rose-100"
                        >
                          <Trash2 size={14} />
                        </button>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Create / Edit Checklist Modal */}
      {modalOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-line bg-paper shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-line px-6 py-4">
              <div>
                <h2 className="text-lg font-semibold text-ink">
                  {editingId ? "Editar checklist" : "Novo checklist"}
                </h2>
                <p className="text-xs text-ink-soft">
                  Defina as tarefas e vincule às profissionais responsáveis.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Fechar"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-ink-soft hover:bg-sand hover:text-ink"
              >
                <X size={18} />
              </button>
            </div>

            <form
              onSubmit={(e) => void handleSaveChecklist(e)}
              className="flex flex-1 flex-col overflow-hidden"
            >
              <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
                {!editingId ? (
                  <div>
                    <p className="mb-2 text-xs font-medium text-ink-soft">Modelos rápidos</p>
                    <div className="flex flex-wrap gap-2">
                      {CHECKLIST_STARTER_TEMPLATES.map((starter, idx) => (
                        <button
                          key={starter.title}
                          type="button"
                          onClick={() => applyStarter(idx)}
                          className="h-8 rounded-lg border border-line bg-cream px-3 text-xs font-medium text-ink transition hover:border-wine/50 hover:bg-sand"
                        >
                          {starter.title}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}

                {formError ? (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
                    {formError}
                  </div>
                ) : null}

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-medium text-ink-soft">
                      Título do checklist *
                    </label>
                    <input
                      required
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="Ex.: Abertura do salão, Higienização de estação..."
                      className="h-11 w-full rounded-xl border border-line bg-paper px-3.5 text-sm text-ink focus:border-wine focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-ink-soft">Categoria</label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="h-11 w-full rounded-xl border border-line bg-paper px-3 text-sm text-ink focus:border-wine focus:outline-none"
                    >
                      {CHECKLIST_CATEGORIES.map((c) => (
                        <option key={c.value} value={c.value}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-ink-soft">
                        Frequência
                      </label>
                      <select
                        value={frequency}
                        onChange={(e) => setFrequency(e.target.value)}
                        className="h-11 w-full rounded-xl border border-line bg-paper px-3 text-sm text-ink focus:border-wine focus:outline-none"
                      >
                        {CHECKLIST_FREQUENCIES.map((f) => (
                          <option key={f.value} value={f.value}>
                            {f.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-ink-soft">
                        Horário limite
                      </label>
                      <input
                        type="time"
                        value={dueTime}
                        onChange={(e) => setDueTime(e.target.value)}
                        className="h-11 w-full rounded-xl border border-line bg-paper px-3 text-sm text-ink focus:border-wine focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-medium text-ink-soft">
                      Descrição (opcional)
                    </label>
                    <input
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Orientação breve sobre quando e como executar este checklist"
                      className="h-11 w-full rounded-xl border border-line bg-paper px-3.5 text-sm text-ink focus:border-wine focus:outline-none"
                    />
                  </div>
                </div>

                {/* Linked Professionals Picker */}
                <div>
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <label className="text-xs font-medium text-ink-soft">
                      Profissionais vinculadas ({selectedProfIds.length} de{" "}
                      {initialData.professionals.length})
                    </label>
                    <div className="flex items-center gap-3 text-xs">
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedProfIds(initialData.professionals.map((p) => p.id))
                        }
                        className="font-medium text-wine hover:underline"
                      >
                        Selecionar todas
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedProfIds([])}
                        className="text-ink-soft hover:text-ink hover:underline"
                      >
                        Limpar
                      </button>
                    </div>
                  </div>

                  {initialData.professionals.length === 0 ? (
                    <p className="rounded-xl border border-line bg-cream p-3 text-xs text-ink-soft">
                      Cadastre profissionais em Equipe para vincular checklists.
                    </p>
                  ) : (
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {initialData.professionals.map((prof) => {
                        const checked = selectedProfIds.includes(prof.id);
                        return (
                          <button
                            key={prof.id}
                            type="button"
                            onClick={() => toggleProfSelection(prof.id)}
                            className={`flex min-h-[44px] items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-xs font-medium transition ${
                              checked
                                ? "border-wine bg-gold-soft/50 text-ink"
                                : "border-line bg-paper text-ink-soft hover:bg-cream"
                            }`}
                          >
                            <span
                              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[10px] font-bold text-white"
                              style={{ backgroundColor: prof.color || "#b45309" }}
                            >
                              {checked ? (
                                <Check size={12} strokeWidth={3} />
                              ) : (
                                (prof.nickname || prof.name).slice(0, 2).toUpperCase()
                              )}
                            </span>
                            <span className="truncate">{prof.nickname || prof.name}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Ordered Tasks Builder */}
                <div>
                  <label className="mb-2 block text-xs font-medium text-ink-soft">
                    Tarefas do checklist *
                  </label>
                  <div className="space-y-2">
                    {draftItems.map((item, idx) => (
                      <div key={item.key} className="flex items-center gap-2">
                        <span className="w-5 shrink-0 text-right text-xs tabular-nums text-ink-soft">
                          {idx + 1}.
                        </span>
                        <input
                          value={item.title}
                          onChange={(e) =>
                            setDraftItems((prev) =>
                              prev.map((row) =>
                                row.key === item.key ? { ...row, title: e.target.value } : row,
                              ),
                            )
                          }
                          placeholder="Descreva a tarefa..."
                          className="h-10 min-w-0 flex-1 rounded-xl border border-line bg-paper px-3 text-sm text-ink focus:border-wine focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setDraftItems((prev) =>
                              prev.map((row) =>
                                row.key === item.key
                                  ? { ...row, required: !row.required }
                                  : row,
                              ),
                            )
                          }
                          className={`h-10 shrink-0 rounded-xl border px-2.5 text-[11px] font-medium ${
                            item.required
                              ? "border-line bg-sand text-ink"
                              : "border-line bg-paper text-ink-soft"
                          }`}
                        >
                          {item.required ? "Obrig." : "Opcional"}
                        </button>
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveDraftItem(idx, -1)}
                          aria-label="Mover para cima"
                          className="flex h-9 w-8 shrink-0 items-center justify-center rounded-lg text-ink-soft hover:bg-sand disabled:opacity-30"
                        >
                          <ArrowUp size={14} />
                        </button>
                        <button
                          type="button"
                          disabled={idx === draftItems.length - 1}
                          onClick={() => moveDraftItem(idx, 1)}
                          aria-label="Mover para baixo"
                          className="flex h-9 w-8 shrink-0 items-center justify-center rounded-lg text-ink-soft hover:bg-sand disabled:opacity-30"
                        >
                          <ArrowDown size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDraftItems((prev) => prev.filter((row) => row.key !== item.key))
                          }
                          aria-label="Remover tarefa"
                          className="flex h-9 w-8 shrink-0 items-center justify-center rounded-lg text-rose-600 hover:bg-rose-50"
                        >
                          <X size={14} />
                        </button>
                      </div>
                    ))}

                    <div className="flex items-center gap-2 pt-1">
                      <input
                        value={newItemText}
                        onChange={(e) => setNewItemText(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            addDraftItem();
                          }
                        }}
                        placeholder="Adicionar nova tarefa e pressionar Enter..."
                        className="h-10 flex-1 rounded-xl border border-dashed border-line bg-cream/60 px-3 text-sm text-ink focus:border-wine focus:bg-paper focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={addDraftItem}
                        className="inline-flex h-10 items-center gap-1 rounded-xl border border-line bg-paper px-3 text-xs font-semibold text-ink hover:bg-sand whitespace-nowrap shrink-0"
                      >
                        <Plus size={14} />
                        Adicionar
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-line bg-cream/50 px-6 py-3.5">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="h-10 rounded-xl border border-line bg-paper px-4 text-sm font-medium text-ink hover:bg-sand"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="h-10 rounded-xl bg-wine px-5 text-sm font-semibold text-white transition hover:bg-wine-deep disabled:opacity-55"
                >
                  {saving ? "Salvando..." : editingId ? "Salvar alterações" : "Criar checklist"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
