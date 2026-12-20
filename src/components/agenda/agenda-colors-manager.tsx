"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Palette, Pencil, Plus, RotateCcw, Trash2, X } from "lucide-react";
import { Button, Input } from "@/components/ui";
import { useConfirm } from "@/components/confirm-dialog";
import { saveAgendaColors } from "@/app/actions/settings";
import {
  CUSTOM_COLOR_PRESETS,
  DEFAULT_SYSTEM_AGENDA_COLORS,
  SYSTEM_AGENDA_COLOR_KEYS,
  normalizeHexColor,
  sanitizeAgendaColorId,
  type AgendaColorsConfig,
  type CustomAgendaColor,
  type SystemAgendaColorKey,
} from "@/lib/agenda-colors";

type EditingTarget =
  | { kind: "new" }
  | { kind: "system"; key: SystemAgendaColorKey }
  | { kind: "custom"; id: string };

export function AgendaColorsManager({
  initialConfig,
  canEdit = true,
  onSaved,
}: {
  initialConfig: AgendaColorsConfig;
  canEdit?: boolean;
  onSaved?: (config: AgendaColorsConfig) => void;
}) {
  const router = useRouter();
  const confirm = useConfirm();
  const [config, setConfig] = useState<AgendaColorsConfig>(initialConfig);
  const [editing, setEditing] = useState<EditingTarget | null>(null);
  const [draftName, setDraftName] = useState("");
  const [draftLabel, setDraftLabel] = useState("");
  const [draftColor, setDraftColor] = useState("#8B5CF6");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function openNew() {
    const usedColors = new Set([
      ...Object.values(config.system).map((s) => s.color.toUpperCase()),
      ...config.custom.map((c) => c.color.toUpperCase()),
    ]);
    const preset = CUSTOM_COLOR_PRESETS.find((p) => !usedColors.has(p.color.toUpperCase())) ?? CUSTOM_COLOR_PRESETS[0];
    setEditing({ kind: "new" });
    setDraftName(preset.name);
    setDraftLabel("");
    setDraftColor(preset.color);
    setError(null);
    setNotice(null);
  }

  function openEditSystem(key: SystemAgendaColorKey) {
    const entry = config.system[key];
    setEditing({ kind: "system", key });
    setDraftName(entry.name);
    setDraftLabel(entry.label);
    setDraftColor(entry.color);
    setError(null);
    setNotice(null);
  }

  function openEditCustom(item: CustomAgendaColor) {
    setEditing({ kind: "custom", id: item.id });
    setDraftName(item.name);
    setDraftLabel(item.label);
    setDraftColor(item.color);
    setError(null);
    setNotice(null);
  }

  function persist(next: AgendaColorsConfig, successMsg: string) {
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const result = await saveAgendaColors(next);
      if (result && "error" in result && result.error) {
        setError(result.error);
        return;
      }
      const saved = result && "config" in result && result.config ? result.config : next;
      setConfig(saved);
      setEditing(null);
      setNotice(successMsg);
      onSaved?.(saved);
      router.refresh();
    });
  }

  function handleSaveDraft() {
    if (!editing) return;
    const name = draftName.trim();
    const label = draftLabel.trim();
    const color = normalizeHexColor(draftColor, "#8B5CF6");

    if (!name) {
      setError("Informe o nome da cor (ex.: Roxo, Rosa).");
      return;
    }
    if (!label) {
      setError("Informe a etiqueta ou significado (ex.: Cliente VIP, Retorno).");
      return;
    }

    if (editing.kind === "system") {
      const next: AgendaColorsConfig = {
        ...config,
        system: {
          ...config.system,
          [editing.key]: { name, label, color },
        },
      };
      persist(next, "Cor padrão atualizada.");
      return;
    }

    if (editing.kind === "custom") {
      const next: AgendaColorsConfig = {
        ...config,
        custom: config.custom.map((item) =>
          item.id === editing.id ? { ...item, name, label, color } : item,
        ),
      };
      persist(next, "Cor personalizada atualizada.");
      return;
    }

    const baseId = sanitizeAgendaColorId(label || name);
    let uniqueId = baseId;
    let suffix = 2;
    const existingIds = new Set(config.custom.map((c) => c.id));
    while (existingIds.has(uniqueId)) {
      uniqueId = `${baseId}-${suffix}`;
      suffix += 1;
    }

    const next: AgendaColorsConfig = {
      ...config,
      custom: [...config.custom, { id: uniqueId, name, label, color }],
    };
    persist(next, `Cor "${label}" cadastrada.`);
  }

  async function handleDeleteCustom(item: CustomAgendaColor) {
    const ok = await confirm({
      title: `Excluir a cor "${item.label}"?`,
      description: "Agendamentos que usavam esta cor voltarão a seguir automaticamente a cor do status.",
      confirmLabel: "Excluir cor",
      cancelLabel: "Cancelar",
      danger: true,
    });
    if (!ok) return;

    const next: AgendaColorsConfig = {
      ...config,
      custom: config.custom.filter((c) => c.id !== item.id),
    };
    persist(next, `Cor "${item.label}" excluída.`);
  }

  async function handleResetDefaults() {
    const ok = await confirm({
      title: "Restaurar cores padrão da agenda?",
      description: "As 6 cores padrão (Confirmado, Não confirmado, Aguardando, Cancelado, Faturado e Ocupação) voltarão ao padrão original. Suas cores personalizadas serão mantidas.",
      confirmLabel: "Restaurar padrão",
      cancelLabel: "Cancelar",
    });
    if (!ok) return;

    const next: AgendaColorsConfig = {
      system: { ...DEFAULT_SYSTEM_AGENDA_COLORS },
      custom: config.custom,
    };
    persist(next, "Cores padrão restauradas.");
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-medium text-ink">Padrão de cores dos agendamentos</p>
          <p className="text-xs text-ink-soft">
            As 6 cores padrão seguem automaticamente o status na agenda. Você também pode cadastrar novas cores personalizadas para destacar agendamentos.
          </p>
        </div>
        {canEdit ? (
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" disabled={pending} onClick={() => void handleResetDefaults()}>
              <RotateCcw size={14} />
              Restaurar padrão
            </Button>
            <Button type="button" disabled={pending} onClick={openNew}>
              <Plus size={15} />
              Nova cor
            </Button>
          </div>
        ) : null}
      </div>

      {notice ? (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-medium text-emerald-800">
          <Check size={14} />
          <span>{notice}</span>
        </div>
      ) : null}

      {error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-medium text-red-700">
          {error}
        </div>
      ) : null}

      {editing && canEdit ? (
        <div className="rounded-2xl border border-blue-200 bg-blue-50/40 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-semibold text-ink">
              {editing.kind === "new"
                ? "Cadastrar nova cor de agendamento"
                : editing.kind === "system"
                  ? `Editar cor padrão (${config.system[editing.key].label})`
                  : "Editar cor personalizada"}
            </span>
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setError(null);
              }}
              className="rounded-lg p-1 text-ink-soft hover:bg-white"
              aria-label="Fechar formulário"
            >
              <X size={16} />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {CUSTOM_COLOR_PRESETS.map((preset) => {
              const active = normalizeHexColor(draftColor) === preset.color.toUpperCase();
              return (
                <button
                  key={preset.color}
                  type="button"
                  onClick={() => {
                    setDraftColor(preset.color);
                    if (editing.kind === "new" || CUSTOM_COLOR_PRESETS.some((p) => p.name === draftName)) {
                      setDraftName(preset.name);
                    }
                  }}
                  title={preset.name}
                  className={`h-7 w-7 rounded-md border transition ${
                    active ? "scale-110 border-slate-900 ring-2 ring-slate-900/20" : "border-black/10 hover:scale-105"
                  }`}
                  style={{ backgroundColor: preset.color }}
                />
              );
            })}
            <label className="ml-1 inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-white px-2.5 py-1 text-xs text-ink-soft hover:text-ink">
              <input
                type="color"
                value={normalizeHexColor(draftColor)}
                onChange={(e) => setDraftColor(e.target.value)}
                className="h-5 w-5 cursor-pointer border-0 bg-transparent p-0"
              />
              <span>Escolher</span>
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1 text-xs">
              <span className="font-medium text-ink-soft">Nome da cor</span>
              <Input
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                placeholder="Ex.: Roxo, Rosa, Amarelo"
                maxLength={40}
              />
            </label>
            <label className="grid gap-1 text-xs">
              <span className="font-medium text-ink-soft">Status / Etiqueta</span>
              <Input
                value={draftLabel}
                onChange={(e) => setDraftLabel(e.target.value)}
                placeholder="Ex.: Cliente VIP, Retorno, Primeira vez"
                maxLength={40}
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-2.5 text-sm">
              <span
                className="inline-block h-6 w-6 rounded-md border border-black/10 shadow-2xs"
                style={{ backgroundColor: normalizeHexColor(draftColor) }}
              />
              <span className="text-ink-soft">{draftName || "Cor"}</span>
              <span className="rounded-full border border-line bg-white px-3 py-0.5 text-xs text-ink">
                {draftLabel || "Etiqueta"}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                disabled={pending}
                onClick={() => {
                  setEditing(null);
                  setError(null);
                }}
              >
                Cancelar
              </Button>
              <Button type="button" disabled={pending} onClick={handleSaveDraft}>
                {pending ? "Salvando..." : editing.kind === "new" ? "Cadastrar cor" : "Salvar alterações"}
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Standard colors list (exact Belasis-style layout) */}
      <div className="overflow-hidden rounded-2xl border border-line bg-white">
        <div className="divide-y divide-line">
          {SYSTEM_AGENDA_COLOR_KEYS.map((key) => {
            const item = config.system[key];
            return (
              <div
                key={key}
                className="grid grid-cols-[1fr_auto_auto] items-center gap-4 px-5 py-3.5 transition hover:bg-slate-50/70"
              >
                <div className="flex items-center gap-3.5">
                  <span
                    className="inline-block h-7 w-7 shrink-0 rounded-md border border-black/5 shadow-2xs"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="text-sm text-ink">{item.name}</span>
                </div>
                <span className="rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1 text-xs font-medium text-slate-600">
                  {item.label}
                </span>
                {canEdit ? (
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => openEditSystem(key)}
                    className="rounded-lg p-1.5 text-ink-soft transition hover:bg-sand hover:text-ink"
                    title={`Editar cor ${item.label}`}
                    aria-label={`Editar cor ${item.label}`}
                  >
                    <Pencil size={15} />
                  </button>
                ) : (
                  <span />
                )}
              </div>
            );
          })}

          {config.custom.map((item) => (
            <div
              key={item.id}
              className="grid grid-cols-[1fr_auto_auto] items-center gap-4 px-5 py-3.5 transition hover:bg-slate-50/70"
            >
              <div className="flex items-center gap-3.5">
                <span
                  className="inline-block h-7 w-7 shrink-0 rounded-md border border-black/5 shadow-2xs"
                  style={{ backgroundColor: item.color }}
                />
                <span className="text-sm text-ink">{item.name}</span>
              </div>
              <span className="rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1 text-xs font-medium text-slate-600">
                {item.label}
              </span>
              {canEdit ? (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => openEditCustom(item)}
                    className="rounded-lg p-1.5 text-ink-soft transition hover:bg-sand hover:text-ink"
                    title={`Editar ${item.label}`}
                    aria-label={`Editar ${item.label}`}
                  >
                    <Pencil size={15} />
                  </button>
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => void handleDeleteCustom(item)}
                    className="rounded-lg p-1.5 text-red-500 transition hover:bg-red-50 hover:text-red-700"
                    title={`Excluir ${item.label}`}
                    aria-label={`Excluir ${item.label}`}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              ) : (
                <span />
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function AgendaColorsModal({
  open,
  config,
  canEdit,
  onSaved,
  onClose,
}: {
  open: boolean;
  config: AgendaColorsConfig;
  canEdit: boolean;
  onSaved: (next: AgendaColorsConfig) => void;
  onClose: () => void;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" onClick={onClose}>
      <div
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-line px-6 py-4">
          <div className="flex items-center gap-2">
            <Palette size={18} className="text-wine" />
            <h2 className="text-lg font-semibold">Cores da agenda</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-ink-soft hover:bg-sand"
            aria-label="Fechar"
          >
            <X size={20} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5">
          <AgendaColorsManager initialConfig={config} canEdit={canEdit} onSaved={onSaved} />
        </div>
      </div>
    </div>
  );
}
