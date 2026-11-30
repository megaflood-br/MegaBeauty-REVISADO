"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Bot,
  CheckCheck,
  Gem,
  MessageCircle,
  PauseCircle,
  PlayCircle,
  Search,
  Send,
  UserRound,
} from "lucide-react";
import type {
  MobileBootstrapPayload,
  MobileConversationSummary,
} from "@/lib/mobile-api-server";
import {
  filterInboxConversations,
  firstNameOf,
  formatCompactBRL,
  formatConversationTimestamp,
  isAutomaticMessageSource,
  type ClientChatInsights,
  type InboxFilterTab,
} from "@/lib/inbox-insights";
import { formatTime } from "@/lib/dates";
import { setConversationBotPaused } from "@/app/actions/receptionist";
import { MobileBottomSheet } from "@/components/mobile/mobile-sheet";

type MobileChatMessage = {
  id: string;
  direction: string;
  body: string;
  source: string;
  createdAt: string;
};

type MobileThreadDetail = {
  id: string;
  phone: string;
  botPaused: boolean;
  client: {
    id: string;
    name: string;
    phone: string;
    email: string | null;
    district: string | null;
    city: string | null;
    notes: string | null;
    creditCents: number;
    cashbackCents: number;
  } | null;
  insights: ClientChatInsights | null;
  messages: MobileChatMessage[];
};

function initialsOf(name: string | null | undefined): string {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[parts.length - 1][0] ?? ""}`.toUpperCase();
}

export function MobileChatTab({
  data,
  onRefresh,
  onToast,
}: {
  data: MobileBootstrapPayload;
  onRefresh: () => Promise<void>;
  onToast: (message: string) => void;
}) {
  const [tab, setTab] = useState<InboxFilterTab>("all");
  const [query, setQuery] = useState("");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [thread, setThread] = useState<MobileThreadDetail | null>(null);
  const [loadingThread, setLoadingThread] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [togglingBot, setTogglingBot] = useState(false);

  const filterable = useMemo(
    () =>
      data.conversations.map((conv) => ({
        ...conv,
        clientName: conv.client?.name ?? null,
        locationLabel: conv.client?.locationLabel ?? null,
        vipLabel: conv.client?.vipLabel ?? null,
        lastMessageBody: conv.lastMessage?.body ?? "",
        lastMessageDirection: conv.lastMessage?.direction ?? null,
      })),
    [data.conversations],
  );

  const filtered = useMemo(
    () => filterInboxConversations(filterable, tab, query),
    [filterable, tab, query],
  );

  const openThread = useCallback(
    async (conv: MobileConversationSummary) => {
      setActiveId(conv.id);
      setLoadingThread(true);
      try {
        const res = await fetch(`/api/mobile/inbox?id=${encodeURIComponent(conv.id)}`, {
          cache: "no-store",
        });
        const json = (await res.json()) as { ok?: boolean; conversation?: MobileThreadDetail; error?: string };
        if (!res.ok || !json.conversation) {
          onToast(json.error || "Não foi possível abrir a conversa.");
          return;
        }
        setThread(json.conversation);
        if (conv.unread > 0) {
          void onRefresh();
        }
      } catch {
        onToast("Falha de conexão ao carregar conversa.");
      } finally {
        setLoadingThread(false);
      }
    },
    [onRefresh, onToast],
  );

  async function handleToggleBot() {
    if (!thread) return;
    setTogglingBot(true);
    try {
      const fd = new FormData();
      fd.set("conversationId", thread.id);
      fd.set("paused", thread.botPaused ? "0" : "1");
      const res = await setConversationBotPaused(fd);
      if (res && "error" in res && res.error) {
        onToast(res.error);
        return;
      }
      setThread((prev) => (prev ? { ...prev, botPaused: !prev.botPaused } : prev));
      onToast(thread.botPaused ? "Recepcionista IA reativada nesta conversa." : "IA pausada nesta conversa.");
      void onRefresh();
    } finally {
      setTogglingBot(false);
    }
  }

  const activeSummary = useMemo(
    () => data.conversations.find((c) => c.id === activeId) ?? null,
    [data.conversations, activeId],
  );

  return (
    <div className="lg:grid lg:min-h-[calc(100dvh-130px)] lg:grid-cols-[360px_1fr] lg:gap-4">
      {/* Screen 1: Conversation List */}
      <div className={`${activeId ? "hidden lg:flex" : "flex"} flex-col space-y-3 pb-4`}>
        {/* Segmented pills */}
        <div className="grid grid-cols-3 rounded-2xl border border-line bg-paper p-1 shadow-xs">
          {(
            [
              { id: "all", label: "Todas" },
              { id: "open", label: "Abertas" },
              { id: "unread", label: "Não lidas" },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`min-h-[42px] rounded-xl text-xs font-bold transition ${
                tab === item.id
                  ? "bg-[var(--brand-secondary,#0f172a)] text-white shadow-xs"
                  : "text-ink-soft hover:text-ink"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Search input */}
        <div className="relative">
          <Search
            size={16}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-soft"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar cliente, bairro ou mensagem..."
            className="h-12 w-full rounded-2xl border border-line bg-paper pl-10 pr-4 text-sm text-ink placeholder:text-ink-soft focus:border-wine focus:outline-none"
          />
        </div>

        {/* Conversations */}
        {filtered.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-line bg-paper p-8 text-center">
            <MessageCircle size={28} className="mx-auto text-ink-soft" />
            <p className="mt-2 text-sm font-bold text-ink">Nenhuma conversa encontrada</p>
            <p className="mt-1 text-xs text-ink-soft">
              As mensagens do WhatsApp aparecem aqui em tempo real.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {filtered.map((conv) => {
              const displayName = conv.client?.name || conv.phone;
              const isSelected = conv.id === activeId;
              const previewPrefix =
                conv.lastMessage?.direction === "OUT" ? "Você: " : "";
              return (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => void openThread(conv)}
                  className={`flex min-h-[76px] w-full items-center gap-3 rounded-2xl border p-3.5 text-left transition active:scale-[0.99] ${
                    isSelected
                      ? "border-wine bg-paper ring-2 ring-wine/20"
                      : "border-line bg-paper shadow-xs"
                  }`}
                >
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gold-soft/80 text-sm font-bold text-wine-deep">
                    {initialsOf(displayName)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-bold text-ink">{displayName}</span>
                      <span
                        className={`shrink-0 text-[11px] tabular-nums ${
                          conv.unread > 0 ? "font-bold text-wine" : "text-ink-soft"
                        }`}
                      >
                        {formatConversationTimestamp(conv.lastMessageAt)}
                      </span>
                    </div>
                    <div className="mt-0.5 flex items-center justify-between gap-2">
                      <p className="truncate text-xs text-ink-soft">
                        {conv.lastMessage
                          ? `${previewPrefix}${conv.lastMessage.body}`
                          : "Sem mensagens"}
                      </p>
                      {conv.unread > 0 ? (
                        <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-wine px-1.5 text-[10px] font-bold text-white tabular-nums">
                          {conv.unread}
                        </span>
                      ) : null}
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      {conv.client?.locationLabel ? (
                        <span className="text-[11px] text-ink-soft">
                          {conv.client.locationLabel}
                        </span>
                      ) : null}
                      {conv.client?.isTopClient && conv.client.vipLabel ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-gold-soft/85 px-2 py-0.5 text-[10px] font-bold text-wine-deep">
                          <Gem size={10} />
                          {conv.client.vipLabel}
                        </span>
                      ) : null}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Screen 2: Active Thread */}
      <div
        className={`${
          activeId ? "flex" : "hidden lg:flex"
        } min-h-[72dvh] flex-col overflow-hidden rounded-[26px] border border-line bg-paper shadow-xs`}
      >
        {!activeId ? (
          <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gold-soft/75 text-wine-deep">
              <MessageCircle size={26} />
            </div>
            <p className="mt-3 text-base font-bold text-ink">Selecione uma conversa</p>
            <p className="mt-1 max-w-xs text-xs text-ink-soft">
              Responda clientes, use atalhos com <code className="font-bold">/</code> e consulte o histórico completo sem sair do app.
            </p>
          </div>
        ) : (
          <>
            {/* Dark brand-secondary thread header */}
            <div className="flex items-center justify-between gap-2 bg-[var(--brand-secondary,#0f172a)] px-3 py-3 text-white">
              <div className="flex min-w-0 items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setActiveId(null)}
                  aria-label="Voltar para lista"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/10 text-white transition active:scale-95 lg:hidden"
                >
                  <ArrowLeft size={18} />
                </button>
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/15 text-xs font-bold text-white">
                  {initialsOf(thread?.client?.name || activeSummary?.client?.name || activeSummary?.phone)}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-sm font-bold">
                      {thread?.client?.name || activeSummary?.client?.name || activeSummary?.phone}
                    </span>
                    {thread?.insights?.isTopClient && thread.insights.vipLabel ? (
                      <span className="hidden shrink-0 items-center gap-1 rounded-full bg-gold-soft px-2 py-0.5 text-[10px] font-bold text-wine-deep sm:inline-flex">
                        <Gem size={10} />
                        {thread.insights.vipLabel}
                      </span>
                    ) : null}
                  </div>
                  <p className="truncate text-[11px] text-slate-300">
                    {[thread?.phone || activeSummary?.phone, thread?.insights?.locationLabel || activeSummary?.client?.locationLabel]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                {thread ? (
                  <button
                    type="button"
                    disabled={togglingBot}
                    onClick={() => void handleToggleBot()}
                    title={thread.botPaused ? "Reativar IA" : "Pausar IA"}
                    className="flex h-10 items-center gap-1 rounded-xl bg-white/10 px-2.5 text-[11px] font-semibold text-white transition hover:bg-white/20"
                  >
                    {thread.botPaused ? <PlayCircle size={15} /> : <PauseCircle size={15} />}
                    <span className="hidden sm:inline">{thread.botPaused ? "Reativar IA" : "Pausar IA"}</span>
                  </button>
                ) : null}
                {thread?.client ? (
                  <button
                    type="button"
                    onClick={() => setProfileOpen(true)}
                    className="flex h-10 items-center gap-1.5 rounded-xl bg-wine px-3 text-xs font-bold text-white transition hover:bg-wine-deep active:scale-95"
                  >
                    <UserRound size={15} />
                    Perfil
                  </button>
                ) : null}
              </div>
            </div>

            {/* Messages canvas */}
            <div className="flex-1 space-y-2.5 overflow-y-auto bg-cream/65 px-3.5 py-4">
              {loadingThread && !thread ? (
                <div className="space-y-2.5">
                  <div className="h-14 w-3/4 animate-pulse rounded-2xl bg-paper" />
                  <div className="ml-auto h-16 w-3/4 animate-pulse rounded-2xl bg-wine/20" />
                </div>
              ) : (thread?.messages ?? []).length === 0 ? (
                <div className="py-12 text-center text-xs text-ink-soft">
                  Nenhuma mensagem nesta conversa ainda.
                </div>
              ) : (
                (thread?.messages ?? []).map((msg) => {
                  const isOut = msg.direction === "OUT";
                  const isAuto = isOut && isAutomaticMessageSource(msg.source);
                  return (
                    <div
                      key={msg.id}
                      className={`flex ${isOut ? "justify-end" : "justify-start"}`}
                    >
                      <div
                        className={`max-w-[85%] rounded-[20px] px-4 py-2.5 text-sm leading-relaxed shadow-xs ${
                          isOut
                            ? "rounded-br-md bg-wine text-white"
                            : "rounded-bl-md border border-line bg-paper text-ink"
                        }`}
                      >
                        <p className="whitespace-pre-wrap break-words">{msg.body}</p>
                        <div
                          className={`mt-1 flex items-center justify-end gap-1 text-[10px] tabular-nums ${
                            isOut ? "text-white/80" : "text-ink-soft"
                          }`}
                        >
                          {isAuto ? (
                            <span className="inline-flex items-center gap-0.5">
                              <Bot size={10} />
                              envio automático ·
                            </span>
                          ) : null}
                          <span>{formatTime(new Date(msg.createdAt))}</span>
                          {isOut ? <CheckCheck size={12} /> : null}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Composer with slash quick replies */}
            <MobileChatComposer
              key={activeId}
              conversationId={activeId}
              clientName={thread?.client?.name ?? activeSummary?.client?.name ?? null}
              quickReplies={data.quickReplies}
              onSent={(newMsg) => {
                setThread((prev) =>
                  prev
                    ? { ...prev, botPaused: true, messages: [...prev.messages, newMsg] }
                    : prev,
                );
                void onRefresh();
              }}
              onToast={onToast}
            />
          </>
        )}
      </div>

      {/* Dark Client Intelligence Sheet */}
      <MobileBottomSheet
        open={profileOpen && Boolean(thread?.client)}
        onClose={() => setProfileOpen(false)}
        title={thread?.client?.name ?? "Cliente"}
        subtitle={
          thread?.insights
            ? `Última visita: ${thread.insights.lastVisitLabel}`
            : undefined
        }
        dark
      >
        {thread?.client && thread.insights ? (
          <div className="space-y-3.5">
            {thread.insights.isTopClient && thread.insights.vipLabel ? (
              <div className="flex justify-center">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-gold-soft px-3.5 py-1 text-xs font-bold text-wine-deep">
                  <Gem size={13} />
                  {thread.insights.vipLabel}
                </span>
              </div>
            ) : null}

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <div className="rounded-2xl bg-white/10 p-3.5">
                <p className="text-[11px] text-slate-300">Pacotes</p>
                <p className="mt-1 text-lg font-bold tabular-nums text-white">
                  {thread.insights.packagesBought} comprado
                  {thread.insights.packagesBought === 1 ? "" : "s"}
                </p>
                <p className="text-[11px] text-amber-200">
                  restam {thread.insights.packagesRemaining} atendimento
                  {thread.insights.packagesRemaining === 1 ? "" : "s"}
                </p>
              </div>
              <div className="rounded-2xl bg-white/10 p-3.5">
                <p className="text-[11px] text-slate-300">Contas fechadas</p>
                <p className="mt-1 text-lg font-bold tabular-nums text-white">
                  {thread.insights.closedComandasCount}
                </p>
              </div>
              <div className="rounded-2xl bg-white/10 p-3.5">
                <p className="text-[11px] text-slate-300">Já gastou</p>
                <p className="mt-1 text-lg font-bold tabular-nums text-white">
                  {formatCompactBRL(thread.insights.totalSpentCents)}
                </p>
              </div>
            </div>

            {thread.insights.topServices.length > 0 ? (
              <div>
                <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-300">
                  Serviços que mais faz
                </p>
                <div className="divide-y divide-white/10 rounded-2xl bg-white/10">
                  {thread.insights.topServices.map((srv) => (
                    <div
                      key={srv.name}
                      className="flex items-center justify-between px-4 py-2.5 text-sm"
                    >
                      <span className="font-semibold text-white">{srv.name}</span>
                      <span className="tabular-nums text-slate-300">{srv.count}x</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {thread.insights.topProfessionals.length > 0 ? (
              <div>
                <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-300">
                  Quem mais atende
                </p>
                <div className="divide-y divide-white/10 rounded-2xl bg-white/10">
                  {thread.insights.topProfessionals.map((prof) => (
                    <div
                      key={prof.name}
                      className="flex items-center justify-between px-4 py-2.5 text-sm"
                    >
                      <span className="font-semibold text-white">{prof.name}</span>
                      <span className="tabular-nums text-slate-300">
                        {prof.visits} visita{prof.visits === 1 ? "" : "s"}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {thread.client.notes ? (
              <div className="rounded-2xl bg-white/10 p-3.5 text-xs text-slate-200">
                <strong className="block text-slate-300">Observações</strong>
                <p className="mt-1">{thread.client.notes}</p>
              </div>
            ) : null}
          </div>
        ) : null}
      </MobileBottomSheet>
    </div>
  );
}

function MobileChatComposer({
  conversationId,
  clientName,
  quickReplies,
  onSent,
  onToast,
}: {
  conversationId: string;
  clientName: string | null;
  quickReplies: MobileBootstrapPayload["quickReplies"];
  onSent: (message: MobileChatMessage) => void;
  onToast: (message: string) => void;
}) {
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const slashOpen = text.startsWith("/");
  const matchingReplies = useMemo(() => {
    if (!slashOpen) return [];
    const filter = text.slice(1).trim().toLowerCase();
    return quickReplies.filter(
      (item) =>
        !filter ||
        item.command.toLowerCase().includes(filter) ||
        item.title.toLowerCase().includes(filter),
    );
  }, [quickReplies, slashOpen, text]);

  function applyQuickReply(templateText: string) {
    const first = firstNameOf(clientName);
    const personalized = first
      ? templateText.replace(/^Oi!/, `Oi ${first}!`)
      : templateText;
    setText(personalized);
    inputRef.current?.focus();
  }

  async function handleSend() {
    const clean = text.trim();
    if (!clean || sending) return;
    setSending(true);
    try {
      const res = await fetch("/api/mobile/inbox", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId, body: clean }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        message?: MobileChatMessage;
        error?: string;
      };
      if (!res.ok || !json.message) {
        onToast(json.error || "Não foi possível enviar a mensagem.");
        return;
      }
      setText("");
      onSent(json.message);
    } catch {
      onToast("Erro de rede ao enviar mensagem.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="relative border-t border-line bg-paper p-3">
      {slashOpen && matchingReplies.length > 0 ? (
        <div className="absolute bottom-full left-3 right-3 mb-2 max-h-56 overflow-y-auto rounded-2xl border border-line bg-paper p-1.5 shadow-xl">
          {matchingReplies.map((reply) => (
            <button
              key={reply.id}
              type="button"
              onClick={() => applyQuickReply(reply.text)}
              className="flex w-full flex-col rounded-xl px-3 py-2.5 text-left transition hover:bg-sand"
            >
              <div className="flex items-center gap-2">
                <span className="rounded-md bg-gold-soft/80 px-1.5 py-0.5 text-[11px] font-bold text-wine-deep">
                  {reply.command}
                </span>
                <span className="text-xs font-bold text-ink">{reply.title}</span>
              </div>
              <p className="mt-0.5 line-clamp-1 text-xs text-ink-soft">{reply.text}</p>
            </button>
          ))}
        </div>
      ) : null}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleSend();
        }}
        className="flex items-center gap-2"
      >
        <input
          ref={inputRef}
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Escreva uma mensagem, ou / para prontas"
          className="h-12 flex-1 rounded-full border border-line bg-sand/55 px-4 text-sm text-ink placeholder:text-ink-soft focus:border-wine focus:bg-paper focus:outline-none"
        />
        <button
          type="submit"
          disabled={sending || !text.trim()}
          aria-label="Enviar mensagem"
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-wine text-white shadow-xs transition hover:bg-wine-deep active:scale-95 disabled:opacity-45"
        >
          <Send size={18} />
        </button>
      </form>
    </div>
  );
}
