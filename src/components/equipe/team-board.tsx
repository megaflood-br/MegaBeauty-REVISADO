"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  Check,
  GripVertical,
  Loader2,
  Plus,
} from "lucide-react";
import { Button } from "@/components/ui";
import { ProfessionalDrawer } from "@/components/equipe/professional-drawer";
import { reorderProfessionals } from "@/app/actions/team";
import {
  moveIdByStep,
  reorderIdsByDrop,
  type DropPosition,
} from "@/lib/team-order";
import { cn, formatPhoneBR, initials } from "@/lib/utils";
import { formatWorkDaysSummary } from "@/lib/work-days";
import type { TenantTeamQuota } from "@/lib/plan-limits";
import type {
  ProfessionalFormValue,
  TeamCatalogProduct,
  TeamCatalogService,
} from "@/components/equipe/types";

function sortByOrderOverlay(
  items: ProfessionalFormValue[],
  overlayIds: string[] | null,
): ProfessionalFormValue[] {
  const baseSorted = [...items].sort(
    (a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name),
  );
  if (!overlayIds || overlayIds.length === 0) return baseSorted;

  const rank = new Map(overlayIds.map((id, idx) => [id, idx]));
  return [...baseSorted].sort((a, b) => {
    const ra = rank.get(a.id);
    const rb = rank.get(b.id);
    if (ra !== undefined && rb !== undefined) return ra - rb;
    if (ra !== undefined) return -1;
    if (rb !== undefined) return 1;
    return a.sortOrder - b.sortOrder || a.name.localeCompare(b.name);
  });
}

export function TeamBoard({
  professionals,
  services,
  products,
  canEdit = true,
  teamQuota,
}: {
  professionals: ProfessionalFormValue[];
  services: TeamCatalogService[];
  products: TeamCatalogProduct[];
  canEdit?: boolean;
  teamQuota?: TenantTeamQuota;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<"ativos" | "inativos">("ativos");
  const [editing, setEditing] = useState<ProfessionalFormValue | null | undefined>(undefined);
  const [optimisticIds, setOptimisticIds] = useState<string[] | null>(null);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<{ id: string; position: DropPosition } | null>(null);
  const [statusMessage, setStatusMessage] = useState<{
    tone: "saved" | "error";
    text: string;
  } | null>(null);
  const [isSavingOrder, startSavingTransition] = useTransition();
  const feedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const orderedAll = useMemo(
    () => sortByOrderOverlay(professionals, optimisticIds),
    [professionals, optimisticIds],
  );

  const activeList = useMemo(() => orderedAll.filter((p) => p.active), [orderedAll]);
  const inactiveList = useMemo(() => orderedAll.filter((p) => !p.active), [orderedAll]);
  const visible = tab === "ativos" ? activeList : inactiveList;
  const canReorder = canEdit && visible.length > 1;

  const persistVisibleOrder = (nextVisibleIds: string[]) => {
    const fullIds =
      tab === "ativos"
        ? [...nextVisibleIds, ...inactiveList.map((p) => p.id)]
        : [...activeList.map((p) => p.id), ...nextVisibleIds];

    if (feedbackTimerRef.current) {
      clearTimeout(feedbackTimerRef.current);
      feedbackTimerRef.current = null;
    }

    setOptimisticIds(fullIds);
    setStatusMessage(null);

    startSavingTransition(async () => {
      const result = await reorderProfessionals(fullIds);
      if (result?.error) {
        setOptimisticIds(null);
        setStatusMessage({ tone: "error", text: result.error });
        return;
      }
      setStatusMessage({
        tone: "saved",
        text: "Ordem salva e refletida na agenda.",
      });
      router.refresh();
      feedbackTimerRef.current = setTimeout(() => {
        setStatusMessage(null);
      }, 3000);
    });
  };

  const handleDropOnRow = (targetId: string, position: DropPosition) => {
    const sourceId = draggedId;
    setDraggedId(null);
    setDropTarget(null);
    if (!sourceId || !canReorder) return;

    const visibleIds = visible.map((p) => p.id);
    const nextVisibleIds = reorderIdsByDrop(visibleIds, sourceId, targetId, position);
    if (!nextVisibleIds) return;
    persistVisibleOrder(nextVisibleIds);
  };

  const handleStepMove = (id: string, delta: -1 | 1) => {
    if (!canReorder || isSavingOrder) return;
    const visibleIds = visible.map((p) => p.id);
    const nextVisibleIds = moveIdByStep(visibleIds, id, delta);
    if (!nextVisibleIds) return;
    persistVisibleOrder(nextVisibleIds);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl">Profissionais</h1>
          {canEdit ? (
            <p className="mt-1 text-sm text-ink-soft">
              Arraste os profissionais para definir a ordem em que aparecem na agenda.
            </p>
          ) : null}
        </div>
        {canEdit ? (
          <Button type="button" onClick={() => setEditing(null)}>
            <Plus size={16} />
            Novo profissional
          </Button>
        ) : null}
      </div>

      {teamQuota && teamQuota.maxProfessionals !== null ? (
        <div
          className={cn(
            "flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-2.5 text-xs",
            teamQuota.reached
              ? "border-amber-200 bg-amber-50/70 text-amber-950"
              : "border-line bg-white text-ink-soft",
          )}
        >
          <div>
            <span className="font-medium text-ink">
              Plano {teamQuota.planName}:
            </span>{" "}
            <span className="font-mono font-semibold text-ink tabular-nums">
              {activeList.length}/{teamQuota.maxProfessionals}
            </span>{" "}
            profissionais ativos.
            {teamQuota.reached
              ? " Limite atingido — desative um profissional ou solicite upgrade para adicionar mais."
              : null}
          </div>
          {!teamQuota.reached && teamQuota.remaining !== null ? (
            <span className="font-mono tabular-nums">
              {teamQuota.remaining === 1
                ? "1 vaga disponível"
                : `${teamQuota.remaining} vagas disponíveis`}
            </span>
          ) : null}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line">
        <div className="flex gap-1">
          <button
            type="button"
            onClick={() => setTab("ativos")}
            className={cn(
              "-mb-px border-b-2 px-4 py-2.5 text-sm transition-colors",
              tab === "ativos"
                ? "border-wine font-medium text-wine"
                : "border-transparent text-ink-soft hover:text-ink",
            )}
          >
            Ativos
            <span className="ml-1.5 font-mono text-xs tabular-nums text-ink-soft">
              {activeList.length}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setTab("inativos")}
            className={cn(
              "-mb-px border-b-2 px-4 py-2.5 text-sm transition-colors",
              tab === "inativos"
                ? "border-wine font-medium text-wine"
                : "border-transparent text-ink-soft hover:text-ink",
            )}
          >
            Inativos
            <span className="ml-1.5 font-mono text-xs tabular-nums text-ink-soft">
              {inactiveList.length}
            </span>
          </button>
        </div>

        <div aria-live="polite" className="pb-2 text-xs">
          {isSavingOrder ? (
            <span className="inline-flex items-center gap-1.5 font-medium text-ink-soft">
              <Loader2 size={13} className="animate-spin" />
              Salvando ordem...
            </span>
          ) : statusMessage?.tone === "saved" ? (
            <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700">
              <Check size={14} />
              {statusMessage.text}
            </span>
          ) : statusMessage?.tone === "error" ? (
            <span className="font-medium text-rose-600">{statusMessage.text}</span>
          ) : null}
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-line bg-white">
        {visible.length === 0 ? (
          <p className="px-4 py-12 text-center text-sm text-ink-soft">
            {tab === "ativos" ? "Nenhum profissional ativo." : "Nenhum profissional inativo."}
          </p>
        ) : (
          <>
            <div className="grid grid-cols-[1fr_auto] items-center gap-2 border-b border-line bg-cream/40 px-4 py-2.5 text-xs font-semibold tracking-wide text-ink-soft uppercase sm:grid-cols-[1fr_10rem_auto]">
              <span className={cn(canReorder ? "pl-14" : "pl-12")}>Nome</span>
              <span className="hidden text-right sm:block">Celular</span>
              {canReorder ? <span className="w-14 text-right">Ordem</span> : <span className="w-0" />}
            </div>

            <ul>
              {visible.map((p, index) => {
                const isDragging = draggedId === p.id;
                const isDropBefore = dropTarget?.id === p.id && dropTarget.position === "before";
                const isDropAfter = dropTarget?.id === p.id && dropTarget.position === "after";

                return (
                  <li
                    key={p.id}
                    draggable={canReorder}
                    onDragStart={(event) => {
                      if (!canReorder) return;
                      setDraggedId(p.id);
                      setDropTarget(null);
                      event.dataTransfer.effectAllowed = "move";
                      event.dataTransfer.setData("text/plain", p.id);
                    }}
                    onDragOver={(event) => {
                      if (!canReorder || !draggedId || draggedId === p.id) return;
                      event.preventDefault();
                      event.dataTransfer.dropEffect = "move";
                      const rect = event.currentTarget.getBoundingClientRect();
                      const position: DropPosition =
                        event.clientY < rect.top + rect.height / 2 ? "before" : "after";
                      setDropTarget((prev) =>
                        prev?.id === p.id && prev.position === position
                          ? prev
                          : { id: p.id, position },
                      );
                    }}
                    onDragLeave={(event) => {
                      if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
                      setDropTarget((prev) => (prev?.id === p.id ? null : prev));
                    }}
                    onDrop={(event) => {
                      event.preventDefault();
                      if (!canReorder) return;
                      const rect = event.currentTarget.getBoundingClientRect();
                      const position: DropPosition =
                        event.clientY < rect.top + rect.height / 2 ? "before" : "after";
                      handleDropOnRow(p.id, position);
                    }}
                    onDragEnd={() => {
                      setDraggedId(null);
                      setDropTarget(null);
                    }}
                    className={cn(
                      "group relative border-b border-line transition-colors last:border-0",
                      isDragging && "bg-sand/80 opacity-45",
                      !isDragging && "hover:bg-slate-50/90",
                    )}
                  >
                    {isDropBefore ? (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-3 top-0 z-10 h-0.5 -translate-y-px rounded-full bg-wine"
                      />
                    ) : null}
                    {isDropAfter ? (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-3 bottom-0 z-10 h-0.5 translate-y-px rounded-full bg-wine"
                      />
                    ) : null}

                    <div className="grid grid-cols-[1fr_auto] items-center gap-2 px-4 py-2.5 sm:grid-cols-[1fr_10rem_auto]">
                      <div className="flex min-w-0 items-center gap-3">
                        {canReorder ? (
                          <div
                            title="Arraste para reordenar na agenda"
                            className="flex shrink-0 cursor-grab items-center gap-1.5 rounded-lg px-1 py-1.5 text-slate-400 transition-colors hover:bg-sand hover:text-ink active:cursor-grabbing"
                          >
                            <GripVertical size={16} strokeWidth={1.75} />
                            <span className="w-4 text-center font-mono text-[11px] font-medium tabular-nums text-ink-soft">
                              {index + 1}
                            </span>
                          </div>
                        ) : (
                          <span className="w-6 shrink-0 text-center font-mono text-[11px] font-medium tabular-nums text-ink-soft">
                            {index + 1}
                          </span>
                        )}

                        <button
                          type="button"
                          onClick={() => setEditing(p)}
                          className="flex min-w-0 flex-1 items-center gap-3 rounded-lg py-0.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-wine"
                        >
                          <span
                            className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full text-xs font-semibold text-white"
                            style={{ background: p.color }}
                          >
                            {p.imageUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={p.imageUrl} alt="" className="h-full w-full object-cover" />
                            ) : (
                              initials(p.name)
                            )}
                          </span>
                          <span className="flex min-w-0 flex-col">
                            <span className="flex min-w-0 items-center gap-2">
                              <span className="truncate font-medium text-ink">{p.name}</span>
                              {p.user?.role === "OWNER" || p.user?.role === "MANAGER" ? (
                                <span className="rounded bg-blue-100 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700">
                                  Admin
                                </span>
                              ) : null}
                              {!p.generateAgenda && p.active ? (
                                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                                  Sem agenda
                                </span>
                              ) : null}
                            </span>
                            <span className="truncate text-xs text-ink-soft">
                              {formatWorkDaysSummary(p.workDays)} · {p.workStart}–{p.workEnd}
                              {p.phone ? (
                                <span className="sm:hidden"> · {formatPhoneBR(p.phone)}</span>
                              ) : null}
                            </span>
                          </span>
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => setEditing(p)}
                        className="hidden text-right text-sm text-ink-soft hover:text-ink sm:block"
                      >
                        {formatPhoneBR(p.phone)}
                      </button>

                      {canReorder ? (
                        <div className="flex shrink-0 items-center justify-end gap-0.5">
                          <button
                            type="button"
                            disabled={index === 0 || isSavingOrder}
                            onClick={() => handleStepMove(p.id, -1)}
                            title="Mover para cima"
                            aria-label={`Mover ${p.name} para cima`}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-sand hover:text-ink disabled:pointer-events-none disabled:opacity-25"
                          >
                            <ArrowUp size={14} strokeWidth={1.9} />
                          </button>
                          <button
                            type="button"
                            disabled={index === visible.length - 1 || isSavingOrder}
                            onClick={() => handleStepMove(p.id, 1)}
                            title="Mover para baixo"
                            aria-label={`Mover ${p.name} para baixo`}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-sand hover:text-ink disabled:pointer-events-none disabled:opacity-25"
                          >
                            <ArrowDown size={14} strokeWidth={1.9} />
                          </button>
                        </div>
                      ) : (
                        <span className="w-0" />
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>

      {editing !== undefined ? (
        <ProfessionalDrawer
          key={editing?.id ?? "new"}
          open
          professional={editing}
          services={services}
          products={products}
          onClose={() => setEditing(undefined)}
        />
      ) : null}
    </div>
  );
}
