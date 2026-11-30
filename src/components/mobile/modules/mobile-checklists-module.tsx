"use client";

import { useMemo, useState } from "react";
import { Check, ListChecks, Plus } from "lucide-react";
import type { ChecklistsBoardData } from "@/lib/checklists-server";
import {
  CHECKLIST_CATEGORIES,
  CHECKLIST_CATEGORY_LABEL,
  CHECKLIST_FREQUENCIES,
  CHECKLIST_FREQUENCY_LABEL,
  CHECKLIST_STARTER_TEMPLATES,
  computeChecklistProgress,
} from "@/lib/checklists";
import { saveChecklist, toggleChecklistItem } from "@/app/actions/checklists";
import { MobileBottomSheet } from "@/components/mobile/mobile-sheet";

export type MobileChecklistsPayload = ChecklistsBoardData;

export function MobileChecklistsModule({
  payload,
  onReload,
  onToast,
}: {
  payload: MobileChecklistsPayload;
  onReload: () => Promise<void>;
  onToast: (msg: string) => void;
}) {
  const [filter, setFilter] = useState<"ALL" | "PENDING" | "DONE">("ALL");
  const [profFilter, setProfFilter] = useState("ALL");
  const [optimistic, setOptimistic] = useState<Record<string, boolean>>({});
  const [openNew, setOpenNew] = useState(false);

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("ABERTURA");
  const [frequency, setFrequency] = useState("DAILY");
  const [dueTime, setDueTime] = useState("");
  const [itemsText, setItemsText] = useState("");
  const [selectedProfs, setSelectedProfs] = useState<string[]>(
    payload.professionals.map((p) => p.id),
  );
  const [saving, setSaving] = useState(false);

  const executions = useMemo(() => {
    return payload.executions.map((exec) => {
      const doneSet = new Set<string>();
      const items = exec.items.map((item) => {
        const key = `${exec.checklistId}:${exec.professionalId}:${exec.periodKey}:${item.id}`;
        const completed = key in optimistic ? optimistic[key] : item.completed;
        if (completed) doneSet.add(item.id);
        return { ...item, completed };
      });
      return {
        ...exec,
        items,
        progress: computeChecklistProgress(items, doneSet),
      };
    });
  }, [optimistic, payload.executions]);

  const visible = useMemo(() => {
    return executions.filter((exec) => {
      if (profFilter !== "ALL" && exec.professionalId !== profFilter) return false;
      if (filter === "PENDING" && exec.progress.isComplete) return false;
      if (filter === "DONE" && !exec.progress.isComplete) return false;
      return true;
    });
  }, [executions, filter, profFilter]);

  const totalCount = executions.length;
  const completedCount = executions.filter((e) => e.progress.isComplete).length;
  const pct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  async function handleToggle(
    exec: MobileChecklistsPayload["executions"][number],
    itemId: string,
    nextVal: boolean,
  ) {
    const key = `${exec.checklistId}:${exec.professionalId}:${exec.periodKey}:${itemId}`;
    setOptimistic((prev) => ({ ...prev, [key]: nextVal }));

    const fd = new FormData();
    fd.set("checklistId", exec.checklistId);
    fd.set("itemId", itemId);
    fd.set("professionalId", exec.professionalId);
    fd.set("date", payload.date);
    fd.set("completed", nextVal ? "1" : "0");

    const res = await toggleChecklistItem(fd);
    if (res && "error" in res && res.error) {
      setOptimistic((prev) => {
        const copy = { ...prev };
        delete copy[key];
        return copy;
      });
      onToast(res.error);
      return;
    }
    await onReload();
  }

  function applyStarter(idx: number) {
    const starter = CHECKLIST_STARTER_TEMPLATES[idx];
    if (!starter) return;
    setTitle(starter.title);
    setCategory(starter.category);
    setFrequency(starter.frequency);
    setDueTime(starter.dueTime);
    setItemsText(starter.items.join("\n"));
  }

  function toggleProf(profId: string) {
    setSelectedProfs((prev) =>
      prev.includes(profId) ? prev.filter((id) => id !== profId) : [...prev, profId],
    );
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const fd = new FormData();
      fd.set("title", title.trim());
      fd.set("category", category);
      fd.set("frequency", frequency);
      fd.set("dueTime", dueTime);
      fd.set("itemsText", itemsText);
      for (const pid of selectedProfs) {
        fd.append("professionalId", pid);
      }
      const res = await saveChecklist(fd);
      if (res && "error" in res && res.error) {
        onToast(res.error);
        return;
      }
      onToast("Checklist criado e vinculado!");
      setOpenNew(false);
      setTitle("");
      setItemsText("");
      setDueTime("");
      await onReload();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4 pb-6">
      {/* Summary Header Card */}
      <section className="rounded-[24px] bg-[var(--brand-secondary,#0f172a)] p-4 text-white">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs text-slate-300">Progresso de hoje</p>
            <p className="mt-1 text-2xl font-bold tabular-nums">
              {completedCount}
              <span className="text-base font-normal text-slate-300">/{totalCount}</span>
              <span className="ml-2 text-sm font-semibold text-amber-200">{pct}%</span>
            </p>
          </div>
          {payload.canCreate ? (
            <button
              type="button"
              onClick={() => {
                setSelectedProfs(payload.professionals.map((p) => p.id));
                setOpenNew(true);
              }}
              className="flex min-h-[44px] items-center gap-1.5 rounded-2xl bg-wine px-3.5 text-xs font-bold text-white active:scale-95"
            >
              <Plus size={16} />
              Novo
            </button>
          ) : null}
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/15">
          <div
            className="h-full rounded-full bg-emerald-400 transition-all duration-200"
            style={{ width: `${pct}%` }}
          />
        </div>
      </section>

      {/* Segmented Status Filter */}
      <div className="grid grid-cols-3 rounded-2xl border border-line bg-paper p-1">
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
            onClick={() => setFilter(tab.id)}
            className={`min-h-[40px] rounded-xl text-xs font-bold ${
              filter === tab.id ? "bg-[var(--brand-secondary,#0f172a)] text-white" : "text-ink-soft"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Professional Filter */}
      {payload.canViewAll && payload.professionals.length > 1 ? (
        <select
          value={profFilter}
          onChange={(e) => setProfFilter(e.target.value)}
          className="h-12 w-full rounded-2xl border border-line bg-paper px-3.5 text-sm font-medium text-ink"
        >
          <option value="ALL">Todas as profissionais</option>
          {payload.professionals.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nickname || p.name}
            </option>
          ))}
        </select>
      ) : null}

      {/* Execution Cards */}
      {visible.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-paper p-6 text-center">
          <ListChecks size={24} className="mx-auto text-ink-soft" />
          <p className="mt-2 text-sm font-bold text-ink">Nenhum checklist nesta visão</p>
          <p className="mt-1 text-xs text-ink-soft">
            {payload.templates.length === 0
              ? "Toque em Novo para criar o primeiro checklist da equipe."
              : "Tudo certo por aqui neste filtro."}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((exec) => (
            <div
              key={`${exec.assignmentId}:${exec.periodKey}`}
              className="rounded-2xl border border-line bg-paper p-4 shadow-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[11px] font-bold text-white"
                    style={{ backgroundColor: exec.professionalColor || "#b45309" }}
                  >
                    {exec.professionalName.slice(0, 2).toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-ink">{exec.title}</p>
                    <p className="truncate text-xs text-ink-soft">
                      {exec.professionalName} ·{" "}
                      {CHECKLIST_CATEGORY_LABEL[exec.category] ?? exec.category} ·{" "}
                      {CHECKLIST_FREQUENCY_LABEL[exec.frequency] ?? exec.frequency}
                      {exec.dueTime ? ` · ${exec.dueTime}` : ""}
                    </p>
                  </div>
                </div>
                <span
                  className={`shrink-0 text-xs font-bold tabular-nums ${
                    exec.progress.isComplete ? "text-emerald-700" : "text-wine-deep"
                  }`}
                >
                  {exec.progress.done}/{exec.progress.total}
                </span>
              </div>

              <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-sand">
                <div
                  className={`h-full rounded-full transition-all ${
                    exec.progress.isComplete ? "bg-emerald-600" : "bg-wine"
                  }`}
                  style={{ width: `${exec.progress.pct}%` }}
                />
              </div>

              <div className="mt-2.5 divide-y divide-line/60">
                {exec.items.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => void handleToggle(exec, item.id, !item.completed)}
                    className="flex min-h-[48px] w-full items-center gap-3 py-2 text-left active:scale-[0.99]"
                  >
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border transition ${
                        item.completed
                          ? "border-emerald-600 bg-emerald-600 text-white"
                          : "border-line bg-paper text-transparent"
                      }`}
                    >
                      <Check size={14} strokeWidth={3} />
                    </span>
                    <span
                      className={`flex-1 text-sm ${
                        item.completed ? "text-ink-soft line-through" : "font-medium text-ink"
                      }`}
                    >
                      {item.title}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* New Checklist Bottom Sheet */}
      <MobileBottomSheet open={openNew} onClose={() => setOpenNew(false)} title="Novo checklist">
        <form onSubmit={(e) => void handleCreate(e)} className="space-y-3.5">
          <div className="flex flex-wrap gap-1.5">
            {CHECKLIST_STARTER_TEMPLATES.map((starter, idx) => (
              <button
                key={starter.title}
                type="button"
                onClick={() => applyStarter(idx)}
                className="min-h-[34px] rounded-xl border border-line bg-sand/70 px-2.5 text-[11px] font-semibold text-ink"
              >
                {starter.title}
              </button>
            ))}
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-soft">Título *</label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex.: Abertura do salão"
              className="h-12 w-full rounded-2xl border border-line bg-paper px-3.5 text-sm text-ink"
            />
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink-soft">Categoria</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="h-12 w-full rounded-2xl border border-line bg-paper px-2 text-xs text-ink"
              >
                {CHECKLIST_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink-soft">Frequência</label>
              <select
                value={frequency}
                onChange={(e) => setFrequency(e.target.value)}
                className="h-12 w-full rounded-2xl border border-line bg-paper px-2 text-xs text-ink"
              >
                {CHECKLIST_FREQUENCIES.map((f) => (
                  <option key={f.value} value={f.value}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink-soft">Limite</label>
              <input
                type="time"
                value={dueTime}
                onChange={(e) => setDueTime(e.target.value)}
                className="h-12 w-full rounded-2xl border border-line bg-paper px-2 text-xs text-ink"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-ink-soft">
              Vincular às profissionais ({selectedProfs.length})
            </label>
            <div className="grid grid-cols-2 gap-2">
              {payload.professionals.map((p) => {
                const checked = selectedProfs.includes(p.id);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => toggleProf(p.id)}
                    className={`flex min-h-[44px] items-center gap-2 rounded-xl border px-3 text-xs font-semibold ${
                      checked
                        ? "border-wine bg-gold-soft/60 text-ink"
                        : "border-line bg-paper text-ink-soft"
                    }`}
                  >
                    <span
                      className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[10px] font-bold text-white"
                      style={{ backgroundColor: p.color || "#b45309" }}
                    >
                      {checked ? <Check size={11} strokeWidth={3} /> : ""}
                    </span>
                    <span className="truncate">{p.nickname || p.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-soft">
              Tarefas (uma por linha) *
            </label>
            <textarea
              required
              rows={4}
              value={itemsText}
              onChange={(e) => setItemsText(e.target.value)}
              placeholder={"Higienizar bancada\nSeparar toalhas limpas\nConferir agenda"}
              className="w-full rounded-2xl border border-line bg-paper p-3 text-sm text-ink"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="h-13 w-full rounded-2xl bg-wine text-sm font-bold text-white"
          >
            {saving ? "Salvando..." : "Criar e vincular checklist"}
          </button>
        </form>
      </MobileBottomSheet>
    </div>
  );
}
