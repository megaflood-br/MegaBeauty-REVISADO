"use client";

import { useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import {
  CheckCheck,
  Gem,
  MessageSquare,
  PanelRightOpen,
  Pause,
  Play,
  Search,
  X,
} from "lucide-react";
import { setConversationBotPaused } from "@/app/actions/receptionist";
import { calendarDate, formatTime } from "@/lib/dates";
import {
  filterInboxConversations,
  formatConversationTimestamp,
  isAutomaticMessageSource,
  type InboxFilterTab,
  type QuickReplyTemplate,
} from "@/lib/inbox-insights";
import { displayPhoneBR, formAction, initials } from "@/lib/utils";
import { InboxComposer, InboxDbRefresh, InboxScrollAnchor } from "@/components/whatsapp/inbox-live";

export type InboxMessageItem = {
  id: string;
  direction: string;
  body: string;
  source?: string | null;
  createdAt: string;
};

export type InboxConversationItem = {
  id: string;
  phone: string;
  unread: number;
  lastMessageAt: string;
  botPaused: boolean;
  whatsappLine?: "primary" | "marketing";
  client: {
    id: string;
    name: string;
    imageUrl: string | null;
    locationLabel: string | null;
    isTopClient: boolean;
    vipLabel: string | null;
  } | null;
  messages: InboxMessageItem[];
};

function formatDayDivider(dateIso: string) {
  const date = new Date(dateIso);
  const msgDay = calendarDate(date);
  const today = calendarDate(new Date());
  if (msgDay === today) return "Hoje";
  const diffDays = Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${msgDay}T00:00:00Z`)) / 86_400_000);
  if (diffDays === 1) return "Ontem";
  const [, mm, dd] = msgDay.split("-");
  return `${dd}/${mm}`;
}

export function InboxBoard({
  conversations,
  selectedId,
  clientPanel,
  quickReplies,
  hidePhones = false,
  receptionistEnabled = false,
  receptionistName = "Luna",
}: {
  conversations: InboxConversationItem[];
  selectedId: string | null;
  clientPanel: ReactNode;
  quickReplies: QuickReplyTemplate[];
  hidePhones?: boolean;
  receptionistEnabled?: boolean;
  receptionistName?: string;
}) {
  const [tab, setTab] = useState<InboxFilterTab>("all");
  const [query, setQuery] = useState("");
  const [mobileProfileOpen, setMobileProfileOpen] = useState(false);

  const selected = conversations.find((row) => row.id === selectedId) ?? conversations[0] ?? null;

  const totalUnreadChats = useMemo(
    () => conversations.filter((item) => item.unread > 0).length,
    [conversations],
  );

  const filteredConversations = useMemo(() => {
    const mapped = conversations.map((item) => {
      const last = item.messages.at(-1);
      return {
        ...item,
        clientName: item.client?.name ?? null,
        locationLabel: item.client?.locationLabel ?? null,
        vipLabel: item.client?.vipLabel ?? null,
        lastMessageBody: last?.body ?? "",
        lastMessageDirection: last?.direction ?? null,
      };
    });
    return filterInboxConversations(mapped, tab, query);
  }, [conversations, tab, query]);

  const distinctMessageDays = useMemo(() => {
    if (!selected) return 0;
    const days = new Set(selected.messages.map((msg) => calendarDate(new Date(msg.createdAt))));
    return days.size;
  }, [selected]);

  const selectedTitle = selected
    ? selected.client?.name ?? (hidePhones ? "Conversa" : displayPhoneBR(selected.phone))
    : "Selecione uma conversa";

  const selectedSubtitleParts: string[] = [];
  if (selected) {
    selectedSubtitleParts.push(hidePhones ? "Telefone oculto" : displayPhoneBR(selected.phone));
    if (selected.client?.locationLabel) {
      selectedSubtitleParts.push(selected.client.locationLabel);
    }
  }

  return (
    <div className="relative grid min-h-0 flex-1 gap-4 rounded-[28px] border border-line/80 bg-sand/70 p-3 sm:p-4 lg:grid-cols-[310px_minmax(0,1fr)] xl:grid-cols-[310px_minmax(0,1fr)_305px]">
      <InboxDbRefresh conversationId={selected?.id ?? null} />

      {/* LEFT COLUMN: Filter Tabs + Search + Floating Conversation Cards */}
      <aside className="flex max-h-72 min-h-0 flex-col gap-3 lg:max-h-none">
        {/* Segmented Filter Bar */}
        <div
          role="tablist"
          aria-label="Filtrar conversas"
          className="grid shrink-0 grid-cols-3 gap-1 rounded-2xl border border-line/70 bg-paper p-1.5 shadow-xs"
        >
          {(
            [
              { id: "all", label: "Todas" },
              { id: "open", label: "Abertas" },
              { id: "unread", label: "Não lidas" },
            ] as const
          ).map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 py-2 text-xs transition-all ${
                  active
                    ? "bg-[var(--brand-secondary,#0f172a)] font-semibold text-white shadow-xs"
                    : "font-medium text-ink-soft hover:bg-sand hover:text-ink"
                }`}
              >
                <span>{item.label}</span>
                {item.id === "unread" && totalUnreadChats > 0 ? (
                  <span
                    className={`inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-bold tabular-nums ${
                      active ? "bg-wine text-white" : "bg-gold-soft text-wine-deep"
                    }`}
                  >
                    {totalUnreadChats}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        {/* Compact Search */}
        <div className="relative shrink-0">
          <Search
            size={14}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-soft"
          />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar cliente, bairro ou mensagem..."
            className="w-full rounded-xl border border-line bg-paper py-2 pl-9 pr-8 text-xs text-ink placeholder:text-ink-soft/80 focus:border-wine focus:outline-none"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Limpar busca"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-soft hover:text-ink"
            >
              <X size={13} />
            </button>
          ) : null}
        </div>

        {/* Conversation Cards */}
        <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto pr-0.5">
          {filteredConversations.length ? (
            filteredConversations.map((conversation) => {
              const isSelected = selected?.id === conversation.id;
              const lastMsg = conversation.messages.at(-1);
              const name =
                conversation.client?.name ??
                (hidePhones ? "Conversa" : displayPhoneBR(conversation.phone));
              const avatarLetters = initials(name || "C");
              const previewText = lastMsg
                ? lastMsg.direction === "OUT"
                  ? `Você: ${lastMsg.body}`
                  : lastMsg.body
                : "Sem mensagens ainda";
              const timeLabel = formatConversationTimestamp(
                lastMsg?.createdAt ?? conversation.lastMessageAt,
              );
              const hasUnread = conversation.unread > 0;

              return (
                <Link
                  key={conversation.id}
                  href={`/atendimento?c=${conversation.id}`}
                  className={`flex items-start gap-3 rounded-2xl px-3.5 py-3.5 transition-all ${
                    isSelected
                      ? "border-2 border-wine bg-gold-soft/45 shadow-sm"
                      : "border border-line/60 bg-paper shadow-xs hover:border-wine/35"
                  }`}
                >
                  {conversation.client?.imageUrl ? (
                    <img
                      src={conversation.client.imageUrl}
                      alt=""
                      className="h-10 w-10 shrink-0 rounded-full object-cover"
                    />
                  ) : (
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-bold tracking-tight ${
                        isSelected ? "bg-gold-soft text-wine-deep" : "bg-sand text-ink"
                      }`}
                    >
                      {avatarLetters}
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    {/* Row 1: Name + Time */}
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="min-w-0 truncate text-[14px] font-semibold text-ink">
                        {name}
                      </span>
                      <span
                        className={`shrink-0 text-[11px] tabular-nums ${
                          hasUnread ? "font-bold text-wine" : "font-medium text-ink-soft"
                        }`}
                      >
                        {timeLabel}
                      </span>
                    </div>

                    {/* Row 2: Preview + Unread Badge */}
                    <div className="mt-0.5 flex items-center justify-between gap-2">
                      <p
                        className={`min-w-0 truncate text-[12.5px] ${
                          hasUnread ? "font-medium text-ink" : "text-ink-soft"
                        }`}
                      >
                        {previewText}
                      </p>
                      {hasUnread ? (
                        <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-wine px-1.5 text-[11px] font-bold tabular-nums text-white">
                          {conversation.unread}
                        </span>
                      ) : null}
                    </div>

                    {/* Row 3: Location + TOP Clientes Badge + Marketing Line + Bot Paused */}
                    {conversation.client?.locationLabel ||
                    (conversation.client?.isTopClient && conversation.client.vipLabel) ||
                    conversation.whatsappLine === "marketing" ||
                    (receptionistEnabled && conversation.botPaused) ? (
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        {conversation.client?.locationLabel ? (
                          <span className="truncate text-[11.5px] font-medium text-ink-soft">
                            {conversation.client.locationLabel}
                          </span>
                        ) : null}
                        {conversation.whatsappLine === "marketing" ? (
                          <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                            Marketing (B)
                          </span>
                        ) : null}
                        {conversation.client?.isTopClient && conversation.client.vipLabel ? (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-gold-soft px-2.5 py-0.5 text-[10.5px] font-semibold text-wine-deep">
                            <Gem size={10} className="shrink-0" />
                            <span>{conversation.client.vipLabel}</span>
                          </span>
                        ) : null}
                        {receptionistEnabled && conversation.botPaused ? (
                          <span className="shrink-0 rounded-full bg-sand px-2 py-0.5 text-[10px] font-semibold text-ink-soft">
                            IA pausada
                          </span>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                </Link>
              );
            })
          ) : (
            <div className="rounded-2xl border border-line/60 bg-paper px-4 py-10 text-center shadow-xs">
              <p className="text-sm font-medium text-ink">
                {conversations.length
                  ? "Nenhuma conversa neste filtro."
                  : "Nenhuma conversa ainda."}
              </p>
              {conversations.length && (tab !== "all" || query) ? (
                <button
                  type="button"
                  onClick={() => {
                    setTab("all");
                    setQuery("");
                  }}
                  className="mt-2 text-xs font-semibold text-wine hover:underline"
                >
                  Mostrar todas as conversas
                </button>
              ) : null}
            </div>
          )}
        </div>
      </aside>

      {/* CENTER COLUMN: Active Chat Thread */}
      <section className="flex min-h-[26rem] min-w-0 flex-col overflow-hidden rounded-[24px] border border-line/70 bg-paper shadow-sm lg:min-h-0">
        {/* Dark System-Matched Chat Header */}
        <header className="flex shrink-0 items-center justify-between gap-3 bg-[var(--brand-secondary,#0f172a)] px-5 py-4 text-white">
          <div className="flex min-w-0 items-center gap-3.5">
            {selected?.client?.imageUrl ? (
              <img
                src={selected.client.imageUrl}
                alt=""
                className="h-11 w-11 shrink-0 rounded-full object-cover ring-2 ring-white/15"
              />
            ) : (
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/15 text-sm font-bold text-white">
                {selected ? initials(selectedTitle || "C") : <MessageSquare size={18} />}
              </div>
            )}

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="min-w-0 truncate text-[16px] font-semibold tracking-tight text-white">
                  {selectedTitle}
                </h2>
                {selected?.whatsappLine === "marketing" ? (
                  <span className="shrink-0 rounded-full bg-amber-400/25 px-2 py-0.5 text-[10.5px] font-semibold text-amber-200">
                    WhatsApp Marketing (B)
                  </span>
                ) : null}
                {selected?.client?.isTopClient && selected.client.vipLabel ? (
                  <span className="hidden shrink-0 items-center gap-1 rounded-full bg-gold-soft px-2.5 py-0.5 text-[11px] font-semibold text-wine-deep sm:inline-flex">
                    <Gem size={11} className="shrink-0" />
                    <span>{selected.client.vipLabel}</span>
                  </span>
                ) : null}
              </div>
              {selectedSubtitleParts.length ? (
                <p className="mt-0.5 truncate text-xs tabular-nums text-slate-300">
                  {selectedSubtitleParts.join(" · ")}
                </p>
              ) : null}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {selected && receptionistEnabled ? (
              <form action={formAction(setConversationBotPaused)}>
                <input type="hidden" name="conversationId" value={selected.id} />
                <input type="hidden" name="paused" value={selected.botPaused ? "0" : "1"} />
                <button
                  type="submit"
                  className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-white/12 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-white/22"
                >
                  {selected.botPaused ? <Play size={12} /> : <Pause size={12} />}
                  <span>
                    {selected.botPaused ? `Retomar ${receptionistName}` : `Pausar ${receptionistName}`}
                  </span>
                </button>
              </form>
            ) : null}

            <button
              type="button"
              onClick={() => setMobileProfileOpen(true)}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-white/12 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-white/22 xl:hidden"
            >
              <PanelRightOpen size={13} />
              <span>Perfil</span>
            </button>
          </div>
        </header>

        {/* Message Feed */}
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-paper px-5 py-5 sm:px-6">
          {selected ? (
            selected.messages.length ? (
              <>
                {selected.messages.map((message, index) => {
                  const isOut = message.direction === "OUT";
                  const isAuto = isOut && isAutomaticMessageSource(message.source);
                  const createdDate = new Date(message.createdAt);
                  const prevMsg = index > 0 ? selected.messages[index - 1] : null;
                  const showDayDivider =
                    distinctMessageDays > 1 &&
                    (!prevMsg ||
                      calendarDate(new Date(prevMsg.createdAt)) !== calendarDate(createdDate));

                  return (
                    <div key={message.id} className="space-y-3">
                      {showDayDivider ? (
                        <div className="flex justify-center py-1">
                          <span className="rounded-full bg-sand px-3 py-0.5 text-[11px] font-medium text-ink-soft">
                            {formatDayDivider(message.createdAt)}
                          </span>
                        </div>
                      ) : null}

                      <div className={`flex ${isOut ? "justify-end" : "justify-start"}`}>
                        <div
                          className={`max-w-[82%] rounded-[18px] px-4 py-3 text-[14px] leading-relaxed sm:max-w-[74%] ${
                            isOut
                              ? "rounded-tr-md bg-wine text-white shadow-xs"
                              : "rounded-tl-md bg-sand text-ink"
                          }`}
                        >
                          <div className="whitespace-pre-wrap break-words">{message.body}</div>
                          <div
                            className={`mt-1.5 flex items-center justify-end gap-1 text-[11px] tabular-nums ${
                              isOut ? "text-white/85" : "text-ink-soft"
                            }`}
                          >
                            {isAuto ? <span>envio automático ·</span> : null}
                            <span>{formatTime(createdDate)}</span>
                            {isOut ? <CheckCheck size={14} className="shrink-0 text-white/90" /> : null}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
                <InboxScrollAnchor
                  conversationId={selected.id}
                  messageCount={selected.messages.length}
                />
              </>
            ) : (
              <div className="flex h-full flex-col items-center justify-center py-12 text-center text-sm text-ink-soft">
                Nenhuma mensagem nesta conversa ainda. Envie a primeira mensagem abaixo.
              </div>
            )
          ) : (
            <div className="flex h-full flex-col items-center justify-center py-12 text-center">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-gold-soft text-wine">
                <MessageSquare size={22} />
              </div>
              <p className="text-sm font-semibold text-ink">Nenhuma conversa selecionada</p>
              <p className="mt-1 max-w-xs text-xs text-ink-soft">
                Assim que uma cliente enviar mensagem no WhatsApp do salão, a conversa aparecerá aqui.
              </p>
            </div>
          )}
        </div>

        {/* Bottom Floating Pill Composer */}
        {selected ? (
          <InboxComposer
            key={selected.id}
            conversationId={selected.id}
            phone={selected.phone}
            hidePhones={hidePhones}
            receptionistEnabled={receptionistEnabled}
            receptionistName={receptionistName}
            botPaused={selected.botPaused}
            quickReplies={quickReplies}
          />
        ) : null}
      </section>

      {/* RIGHT COLUMN: Dark System-Matched Client Intelligence Panel (Desktop) */}
      <aside className="hidden min-h-0 flex-col overflow-y-auto rounded-[24px] bg-[var(--brand-secondary,#0f172a)] shadow-md xl:flex">
        {clientPanel}
      </aside>

      {/* Mobile / Tablet Slide-Over Drawer for Client Intelligence Panel */}
      {mobileProfileOpen ? (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-[1px] xl:hidden">
          <div className="relative flex h-full w-full max-w-[330px] flex-col overflow-y-auto bg-[var(--brand-secondary,#0f172a)] shadow-2xl">
            <button
              type="button"
              onClick={() => setMobileProfileOpen(false)}
              aria-label="Fechar perfil da cliente"
              className="absolute right-4 top-4 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-white/12 text-white hover:bg-white/20"
            >
              <X size={16} />
            </button>
            {clientPanel}
          </div>
        </div>
      ) : null}
    </div>
  );
}
