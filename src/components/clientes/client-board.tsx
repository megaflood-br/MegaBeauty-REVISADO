"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronLeft, ChevronRight, CirclePlay, Loader2, Plus, Search } from "lucide-react";
import { Button, Input } from "@/components/ui";
import { ClientDrawer } from "@/components/clientes/client-drawer";
import { ConfirmProvider, useConfirm } from "@/components/confirm-dialog";
import { deleteClients } from "@/app/actions/clients";
import { clientDeleteCopy } from "@/lib/client-delete";
import { cn, displayPhoneBR, initials } from "@/lib/utils";
import type { ClientFormValue } from "@/components/clientes/types";

type ClientBoardProps = {
  clients: ClientFormValue[];
  tags: string[];
  totalCount?: number;
  filteredCount?: number;
  totalPages?: number;
  pageSize?: number;
  hidePhones?: boolean;
};

type ApiClientsResponse = {
  clients: ClientFormValue[];
  totalCount: number;
  filteredCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
  tags?: string[];
  error?: string;
};

export function ClientBoard(props: ClientBoardProps) {
  return (
    <ConfirmProvider>
      <ClientBoardInner {...props} />
    </ConfirmProvider>
  );
}

function ClientBoardInner({
  clients: initialClients,
  tags: initialTags,
  totalCount: initialTotalCount,
  filteredCount: initialFilteredCount,
  totalPages: initialTotalPages,
  pageSize = 50,
  hidePhones = false,
}: ClientBoardProps) {
  const [clients, setClients] = useState<ClientFormValue[]>(initialClients);
  const [tags, setTags] = useState<string[]>(initialTags);
  const [totalCount, setTotalCount] = useState<number>(initialTotalCount ?? initialClients.length);
  const [filteredCount, setFilteredCount] = useState<number>(
    initialFilteredCount ?? initialTotalCount ?? initialClients.length,
  );
  const [page, setPage] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(
    initialTotalPages ?? Math.max(1, Math.ceil((initialTotalCount ?? initialClients.length) / pageSize)),
  );
  const [loading, setLoading] = useState<boolean>(false);

  const [showActive, setShowActive] = useState(true);
  const [showInactive, setShowInactive] = useState(true);
  const [withPhone, setWithPhone] = useState(true);
  const [withoutPhone, setWithoutPhone] = useState(true);
  const [withDebt, setWithDebt] = useState(true);
  const [withoutDebt, setWithoutDebt] = useState(true);
  const [tagFilters, setTagFilters] = useState<string[]>(initialTags);
  const [includeUntagged, setIncludeUntagged] = useState(true);
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");

  const router = useRouter();
  const confirm = useConfirm();
  const [editing, setEditing] = useState<ClientFormValue | null | undefined>(undefined);
  const [selected, setSelected] = useState<string[]>([]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const listTopRef = useRef<HTMLDivElement>(null);
  const didMountRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(query.trim());
    }, 250);
    return () => window.clearTimeout(timer);
  }, [query]);

  const isTagSubsetFiltered = useMemo(() => {
    if (!includeUntagged) return true;
    return tags.some((tag) => !tagFilters.includes(tag));
  }, [includeUntagged, tagFilters, tags]);

  const fetchClientsPage = useCallback(
    async (
      targetPage: number,
      options?: { includeTags?: boolean; scrollToTop?: boolean },
    ) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      const params = new URLSearchParams();
      params.set("page", String(targetPage));
      params.set("limit", String(pageSize));
      if (debouncedQuery) params.set("q", debouncedQuery);
      if (!showActive) params.set("showActive", "0");
      if (!showInactive) params.set("showInactive", "0");
      if (!withPhone) params.set("withPhone", "0");
      if (!withoutPhone) params.set("withoutPhone", "0");
      if (!withDebt) params.set("withDebt", "0");
      if (!withoutDebt) params.set("withoutDebt", "0");
      if (isTagSubsetFiltered) {
        params.set("filterTags", "1");
        params.set("tags", tagFilters.join(","));
        if (!includeUntagged) params.set("includeUntagged", "0");
      }
      if (options?.includeTags) {
        params.set("includeTags", "1");
      }

      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/clientes?${params.toString()}`, {
          signal: controller.signal,
          cache: "no-store",
        });
        const payload = (await res.json()) as ApiClientsResponse;
        if (!res.ok) {
          setError(payload.error ?? "Não foi possível carregar os clientes.");
          return;
        }
        setClients(payload.clients);
        setTotalCount(payload.totalCount);
        setFilteredCount(payload.filteredCount);
        setPage(payload.page);
        setTotalPages(payload.totalPages);
        if (payload.tags) {
          const nextTags = payload.tags;
          setTags((prevTags) => {
            const addedTags = nextTags.filter((t) => !prevTags.includes(t));
            if (addedTags.length > 0) {
              setTagFilters((prev) => [...new Set([...prev, ...addedTags])]);
            }
            return nextTags;
          });
        }
        if (options?.scrollToTop) {
          const scrollParent = listTopRef.current?.closest<HTMLElement>('[data-main-scroll="true"]');
          if (scrollParent) {
            scrollParent.scrollTo({ top: 0, behavior: "smooth" });
          } else {
            window.scrollTo({ top: 0, behavior: "smooth" });
          }
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setError("Não foi possível carregar os clientes. Tente novamente.");
      } finally {
        if (abortRef.current === controller) {
          setLoading(false);
        }
      }
    },
    [
      debouncedQuery,
      includeUntagged,
      isTagSubsetFiltered,
      pageSize,
      showActive,
      showInactive,
      tagFilters,
      withDebt,
      withPhone,
      withoutDebt,
      withoutPhone,
    ],
  );

  // Trigger server query when search or any sidebar filter changes (skip initial mount)
  useEffect(() => {
    if (!didMountRef.current) {
      didMountRef.current = true;
      return;
    }
    setSelected([]);
    void fetchClientsPage(1);
  }, [fetchClientsPage]);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  const visibleIds = useMemo(() => clients.map((client) => client.id), [clients]);
  const allVisibleSelected =
    visibleIds.length > 0 && visibleIds.every((id) => selected.includes(id));

  const rangeStart = filteredCount === 0 ? 0 : (page - 1) * pageSize + 1;
  const rangeEnd = filteredCount === 0 ? 0 : Math.min(filteredCount, rangeStart + clients.length - 1);

  const countLabel = useMemo(() => {
    if (totalCount === 0) return "0 clientes";
    if (filteredCount === totalCount) {
      if (totalCount <= pageSize) {
        return `${totalCount.toLocaleString("pt-BR")} cliente${totalCount === 1 ? "" : "s"}`;
      }
      return `Mostrando ${rangeStart.toLocaleString("pt-BR")}–${rangeEnd.toLocaleString("pt-BR")} de ${totalCount.toLocaleString("pt-BR")} clientes`;
    }
    if (filteredCount === 0) {
      return `0 de ${totalCount.toLocaleString("pt-BR")} clientes`;
    }
    if (filteredCount <= pageSize) {
      return `${filteredCount.toLocaleString("pt-BR")} de ${totalCount.toLocaleString("pt-BR")} clientes`;
    }
    return `Mostrando ${rangeStart.toLocaleString("pt-BR")}–${rangeEnd.toLocaleString("pt-BR")} de ${filteredCount.toLocaleString("pt-BR")} encontrados (${totalCount.toLocaleString("pt-BR")} no total)`;
  }, [filteredCount, pageSize, rangeEnd, rangeStart, totalCount]);

  const drawerReferrerOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of clients) {
      map.set(c.id, c.name);
    }
    if (editing?.referredById && editing.referredByName && !map.has(editing.referredById)) {
      map.set(editing.referredById, editing.referredByName);
    }
    return [...map.entries()].map(([id, name]) => ({ id, name }));
  }, [clients, editing]);

  function toggleOne(id: string, on: boolean) {
    setSelected((current) =>
      on ? [...new Set([...current, id])] : current.filter((item) => item !== id),
    );
  }

  function toggleVisible(on: boolean) {
    setSelected((current) => {
      if (on) return [...new Set([...current, ...visibleIds])];
      return current.filter((id) => !visibleIds.includes(id));
    });
  }

  function goToPage(nextPage: number) {
    const clamped = Math.max(1, Math.min(totalPages, nextPage));
    if (clamped === page || loading) return;
    setSelected([]);
    void fetchClientsPage(clamped, { scrollToTop: true });
  }

  async function runDelete(scope: "selected" | "all") {
    const count = scope === "all" ? totalCount : selected.length;
    if (count === 0) {
      setError(
        scope === "selected"
          ? "Marque pelo menos um cliente para excluir."
          : "Não há clientes para excluir.",
      );
      return;
    }
    const copy = clientDeleteCopy(count, scope === "all" ? "all" : count === 1 ? "one" : "selected");
    if (!(await confirm(copy))) return;
    setPending(true);
    setError(null);
    const form = new FormData();
    form.set("scope", scope === "all" ? "all" : "ids");
    if (scope === "selected") {
      form.set("ids", selected.join(","));
    }
    try {
      const result = await deleteClients(form);
      if (result && "error" in result && result.error) {
        setError(result.error);
        return;
      }
      setSelected([]);
      setEditing(undefined);
      await fetchClientsPage(scope === "all" ? 1 : page, { includeTags: true });
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <div ref={listTopRef} className="space-y-4 pb-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-display text-3xl">Clientes</h1>
            <CirclePlay size={16} className="text-ink-soft" />
          </div>
          <p className="mt-1 text-sm tabular-nums text-ink-soft">{countLabel}</p>
        </div>
        <Button type="button" onClick={() => setEditing(null)}>
          <Plus size={16} />
          Novo cliente
        </Button>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[240px_minmax(0,1fr)]">
        <aside className="rounded-2xl border border-line bg-white p-4 lg:sticky lg:top-0 lg:max-h-[calc(100dvh-5rem)] lg:overflow-y-auto">
          <FilterGroup title="Status">
            <CheckRow label="Ativos" checked={showActive} onChange={setShowActive} />
            <CheckRow label="Inativos" checked={showInactive} onChange={setShowInactive} />
          </FilterGroup>
          <FilterGroup title="Celular">
            <CheckRow label="Com celular" checked={withPhone} onChange={setWithPhone} />
            <CheckRow label="Sem celular" checked={withoutPhone} onChange={setWithoutPhone} />
          </FilterGroup>
          <FilterGroup title="Débitos">
            <CheckRow label="Com débito" checked={withDebt} onChange={setWithDebt} />
            <CheckRow label="Sem débito" checked={withoutDebt} onChange={setWithoutDebt} />
          </FilterGroup>
          <FilterGroup title="Hashtags">
            {tags.map((tag) => (
              <CheckRow
                key={tag}
                label={`#${tag}`}
                checked={tagFilters.includes(tag)}
                onChange={(on) =>
                  setTagFilters((list) =>
                    on ? [...new Set([...list, tag])] : list.filter((item) => item !== tag),
                  )
                }
              />
            ))}
            <CheckRow label="Sem hashtag" checked={includeUntagged} onChange={setIncludeUntagged} />
          </FilterGroup>
        </aside>

        <div className="overflow-hidden rounded-2xl border border-line bg-white">
          <div className="border-b border-line p-3">
            <div className="relative">
              <Search
                size={16}
                className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-soft"
              />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Buscar nome, celular, e-mail ou hashtag"
                className="pr-9 pl-9"
                type="search"
              />
              {loading ? (
                <Loader2
                  size={16}
                  className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 animate-spin text-ink-soft"
                />
              ) : null}
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-slate-50 px-3 py-2.5">
            <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
              <SelectBox
                checked={allVisibleSelected}
                onChange={toggleVisible}
                label="Selecionar todos desta página"
              />
              Selecionar página
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm tabular-nums text-ink-soft">
                {selected.length.toLocaleString("pt-BR")} selecionado
                {selected.length === 1 ? "" : "s"}
              </span>
              <Button
                type="button"
                variant="ghost"
                disabled={pending || selected.length === 0}
                onClick={() => setSelected([])}
              >
                Limpar
              </Button>
              <Button
                type="button"
                variant="danger"
                disabled={pending || selected.length === 0}
                onClick={() => void runDelete("selected")}
              >
                {pending ? "Excluindo..." : "Excluir selecionados"}
              </Button>
              <Button
                type="button"
                variant="outline"
                className="text-red-600"
                disabled={pending || totalCount === 0}
                onClick={() => void runDelete("all")}
              >
                Excluir todos
              </Button>
            </div>
          </div>
          {error ? <p className="px-4 py-2 text-sm text-red-600">{error}</p> : null}
          {clients.length === 0 ? (
            <p className="px-4 py-12 text-center text-sm text-ink-soft">
              {loading
                ? "Carregando clientes..."
                : query.trim()
                  ? "Nenhum cliente encontrado nessa busca."
                  : "Nenhum cliente neste filtro."}
            </p>
          ) : (
            <>
              <div className="grid grid-cols-[44px_minmax(0,1fr)] items-center gap-2 border-b border-line px-3 py-2.5 text-sm font-medium text-ink-soft sm:grid-cols-[44px_1fr_10rem]">
                <span className="sr-only">Selecionar</span>
                <span>Nome</span>
                <span className="hidden text-right sm:block">Celular</span>
              </div>
              <ul className={cn("transition-opacity", loading ? "opacity-60" : "opacity-100")}>
                {clients.map((c) => (
                  <li key={c.id} className="border-b border-line last:border-0">
                    <div className="grid grid-cols-[44px_minmax(0,1fr)] items-center gap-2 px-3 py-3 hover:bg-slate-50 sm:grid-cols-[44px_1fr_10rem]">
                      <SelectBox
                        checked={selected.includes(c.id)}
                        onChange={(on) => toggleOne(c.id, on)}
                        label={`Selecionar ${c.name}`}
                      />
                      <button
                        type="button"
                        onClick={() => setEditing(c)}
                        className="flex min-w-0 items-center gap-3 text-left"
                      >
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-blue-600 text-xs font-semibold text-white">
                          {c.imageUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={c.imageUrl} alt="" className="h-full w-full object-cover" />
                          ) : (
                            initials(c.name)
                          )}
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate font-medium text-blue-700">{c.name}</span>
                          <span className="block truncate text-xs text-ink-soft sm:hidden">
                            {displayPhoneBR(c.phone, hidePhones)}
                          </span>
                          <span className="block truncate text-xs text-ink-soft">
                            {c.tags
                              ? c.tags
                                  .split(",")
                                  .map((t) => t.trim())
                                  .filter(Boolean)
                                  .map((t) => `#${t}`)
                                  .join(" ")
                              : c.lastService ?? "Sem histórico"}
                          </span>
                        </span>
                      </button>
                      <span className="hidden text-right text-sm text-ink-soft sm:block">
                        {displayPhoneBR(c.phone, hidePhones)}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>

              {totalPages > 1 ? (
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-slate-50/70 px-4 py-3">
                  <span className="text-xs font-medium tabular-nums text-ink-soft">
                    Exibindo {rangeStart.toLocaleString("pt-BR")}–{rangeEnd.toLocaleString("pt-BR")}{" "}
                    de {filteredCount.toLocaleString("pt-BR")} (50 por página)
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      disabled={loading || page <= 1}
                      onClick={() => goToPage(page - 1)}
                      className="h-9 px-3 text-xs"
                    >
                      <ChevronLeft size={14} />
                      Anterior
                    </Button>
                    <span className="px-2 text-xs font-semibold tabular-nums text-ink">
                      Página {page} de {totalPages}
                    </span>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={loading || page >= totalPages}
                      onClick={() => goToPage(page + 1)}
                      className="h-9 px-3 text-xs"
                    >
                      Próxima
                      <ChevronRight size={14} />
                    </Button>
                  </div>
                </div>
              ) : null}
            </>
          )}
        </div>
      </div>

      {editing !== undefined ? (
        <ClientDrawer
          key={editing?.id ?? "new"}
          open
          client={editing}
          clients={drawerReferrerOptions}
          tags={tags}
          hidePhones={hidePhones}
          onClose={() => setEditing(undefined)}
          onSaved={() => void fetchClientsPage(page, { includeTags: true })}
        />
      ) : null}
    </div>
  );
}

function SelectBox({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
}) {
  return (
    <label className="flex h-10 w-10 cursor-pointer items-center justify-center">
      <input
        type="checkbox"
        className="sr-only"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span
        aria-hidden
        className={cn(
          "flex h-5 w-5 items-center justify-center rounded border-2",
          checked ? "border-blue-600 bg-blue-600 text-white" : "border-slate-400 bg-white",
        )}
      >
        {checked ? <Check size={12} strokeWidth={3} /> : null}
      </span>
      <span className="sr-only">{label}</span>
    </label>
  );
}

function FilterGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mb-5 last:mb-0">
      <div className="mb-2 text-xs font-semibold tracking-wide text-ink-soft uppercase">{title}</div>
      <div className="space-y-1.5">{children}</div>
    </div>
  );
}

function CheckRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-sm">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="accent-blue-600"
      />
      {label}
    </label>
  );
}
