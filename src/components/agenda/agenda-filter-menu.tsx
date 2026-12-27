"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, ChevronDown, ChevronRight, Filter, Settings } from "lucide-react";
import type { AgendaColorsConfig } from "@/lib/agenda-colors";
import type { AgendaProfessional } from "@/components/agenda/types";
import {
  AGENDA_FILTER_STATUS_KEYS,
  DEFAULT_AGENDA_FILTER_STATUSES,
  countActiveAgendaFilters,
  statusFilterLabel,
  toggleAgendaCategoryFilter,
  toggleAgendaProfessionalFilter,
  toggleAgendaStatusFilter,
  type AgendaFilterCategoryOption,
  type AgendaFilterState,
} from "@/lib/agenda-filters";

export function AgendaFilterMenu({
  professionals,
  categories,
  value,
  onChange,
  colorsConfig,
  canViewAll = true,
  canManageTeam = false,
  canManageServices = false,
}: {
  professionals: AgendaProfessional[];
  categories: AgendaFilterCategoryOption[];
  value: AgendaFilterState;
  onChange: (next: AgendaFilterState) => void;
  colorsConfig: AgendaColorsConfig;
  canViewAll?: boolean;
  canManageTeam?: boolean;
  canManageServices?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [prosExpanded, setProsExpanded] = useState(true);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const allProfessionalIds = professionals.map((p) => p.id);
  const selectedProSet = new Set(value.selectedProfessionalIds);
  const selectedCatSet = new Set(value.selectedCategoryIds);
  const selectedStatusSet = new Set(value.selectedStatuses);
  const allProsSelected =
    allProfessionalIds.length > 0 &&
    allProfessionalIds.every((id) => selectedProSet.has(id));
  const activeCount = countActiveAgendaFilters(value, allProfessionalIds);

  useEffect(() => {
    if (!open) return;
    function handlePointerDown(event: MouseEvent) {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  function handleShowAllCategoriesAndPros() {
    onChange({
      ...value,
      selectedCategoryIds: [],
      selectedProfessionalIds: [...allProfessionalIds],
    });
  }

  function handleToggleAllProfessionals() {
    if (allProsSelected) {
      onChange({
        ...value,
        selectedCategoryIds: [],
        selectedProfessionalIds: [],
      });
    } else {
      onChange({
        ...value,
        selectedCategoryIds: [],
        selectedProfessionalIds: [...allProfessionalIds],
      });
    }
  }

  function handleResetStatuses() {
    onChange({
      ...value,
      selectedStatuses: [...DEFAULT_AGENDA_FILTER_STATUSES],
    });
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="dialog"
        className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-sm font-medium transition whitespace-nowrap ${
          open || activeCount > 0
            ? "border-indigo-500 bg-indigo-50/70 text-indigo-700"
            : "border-line bg-paper text-ink hover:bg-sand"
        }`}
      >
        <Filter size={15} />
        <span>Filtrar</span>
        {activeCount > 0 ? (
          <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-indigo-600 px-1.5 text-[11px] font-semibold leading-none text-white tabular-nums">
            {activeCount}
          </span>
        ) : null}
      </button>

      {open ? (
        <div
          role="dialog"
          aria-label="Filtros da agenda"
          className="absolute right-0 top-full z-50 mt-2 w-[308px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xl"
        >
          <div className="max-h-[min(76vh,580px)] divide-y divide-slate-100 overflow-y-auto">
            {/* Categorias */}
            {canViewAll && professionals.length > 0 ? (
              <section className="px-4 py-3.5">
                <div className="mb-2.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-medium text-slate-400">Categorias</span>
                    {canManageServices ? (
                      <Link
                        href="/servicos?tab=categorias"
                        onClick={() => setOpen(false)}
                        className="rounded p-0.5 text-indigo-500 transition hover:bg-indigo-50 hover:text-indigo-700"
                        title="Gerenciar categorias de serviços"
                        aria-label="Gerenciar categorias de serviços"
                      >
                        <Settings size={13} />
                      </Link>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    onClick={handleShowAllCategoriesAndPros}
                    className="text-xs font-medium text-indigo-600 transition hover:text-indigo-800"
                  >
                    Mostrar todos
                  </button>
                </div>

                {categories.length > 0 ? (
                  <div className="space-y-1.5">
                    {categories.map((cat) => {
                      const checked = selectedCatSet.has(cat.id);
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() =>
                            onChange(
                              toggleAgendaCategoryFilter(
                                value,
                                cat.id,
                                categories,
                                allProfessionalIds,
                              ),
                            )
                          }
                          aria-pressed={checked}
                          className="flex w-full items-center gap-2.5 rounded-lg px-1 py-1 text-left transition hover:bg-slate-50"
                        >
                          <span
                            className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full border transition ${
                              checked
                                ? "border-indigo-600 bg-indigo-600 text-white"
                                : "border-slate-200 bg-white text-transparent"
                            }`}
                          >
                            <Check size={11} strokeWidth={3} />
                          </span>
                          <span
                            className={`truncate text-[13px] ${
                              checked ? "font-medium text-slate-900" : "text-slate-600"
                            }`}
                          >
                            {cat.name}{" "}
                            <span className="tabular-nums text-slate-400">
                              ({cat.professionalIds.length})
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400">
                    Nenhuma categoria vinculada aos profissionais.
                  </p>
                )}
              </section>
            ) : null}

            {/* Profissionais */}
            {canViewAll && professionals.length > 0 ? (
              <section className="px-4 py-3.5">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setProsExpanded((prev) => !prev)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 transition hover:text-indigo-800"
                  >
                    {prosExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                    <span className="tabular-nums">
                      Profissionais ({professionals.length})
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={handleToggleAllProfessionals}
                    className="text-xs font-medium text-indigo-600 transition hover:text-indigo-800"
                  >
                    {allProsSelected ? "Desmarcar tudo" : "Marcar tudo"}
                  </button>
                </div>

                {prosExpanded ? (
                  <div className="max-h-64 space-y-0.5 overflow-y-auto pr-0.5">
                    {professionals.map((pro) => {
                      const checked = selectedProSet.has(pro.id);
                      return (
                        <div
                          key={pro.id}
                          className="flex items-center justify-between gap-2 rounded-lg px-1 py-1 transition hover:bg-slate-50"
                        >
                          <button
                            type="button"
                            onClick={() =>
                              onChange(
                                toggleAgendaProfessionalFilter(
                                  value,
                                  pro.id,
                                  allProfessionalIds,
                                ),
                              )
                            }
                            aria-pressed={checked}
                            className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                          >
                            <span
                              className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-[5px] border transition ${
                                checked
                                  ? "border-indigo-600 bg-indigo-600 text-white"
                                  : "border-slate-300 bg-white text-transparent"
                              }`}
                            >
                              <Check size={12} strokeWidth={3} />
                            </span>
                            <span className="truncate text-[13px] text-slate-700">
                              {pro.name}
                            </span>
                          </button>
                          {canManageTeam ? (
                            <Link
                              href="/equipe"
                              onClick={() => setOpen(false)}
                              className="shrink-0 rounded p-1 text-indigo-500/80 transition hover:bg-indigo-50 hover:text-indigo-700"
                              title={`Configurar ${pro.name} na Equipe`}
                              aria-label={`Configurar ${pro.name}`}
                            >
                              <Settings size={14} />
                            </Link>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                ) : null}
              </section>
            ) : null}

            {/* Status */}
            <section className="px-4 py-3.5">
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-400">Status</span>
                <button
                  type="button"
                  onClick={handleResetStatuses}
                  className="text-xs font-medium text-indigo-600 transition hover:text-indigo-800"
                >
                  Padrão
                </button>
              </div>
              <div className="space-y-1">
                {AGENDA_FILTER_STATUS_KEYS.map((statusKey) => {
                  const checked = selectedStatusSet.has(statusKey);
                  const label = statusFilterLabel(statusKey, colorsConfig);
                  return (
                    <button
                      key={statusKey}
                      type="button"
                      onClick={() => onChange(toggleAgendaStatusFilter(value, statusKey))}
                      aria-pressed={checked}
                      className="flex w-full items-center gap-2.5 rounded-lg px-1 py-1 text-left transition hover:bg-slate-50"
                    >
                      <span
                        className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-[5px] border transition ${
                          checked
                            ? "border-indigo-600 bg-indigo-600 text-white"
                            : "border-slate-300 bg-white text-transparent"
                        }`}
                      >
                        <Check size={12} strokeWidth={3} />
                      </span>
                      <span className="truncate text-[13px] text-slate-700">{label}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>
        </div>
      ) : null}
    </div>
  );
}
