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
    <div className="relative grid min-h-0 flex-1 gap-4 rounded-[28px] bg-[#f4f2f8] p-3 sm:p-4 lg:grid-cols-[310px_minmax(0,1fr)] xl:grid-cols-[310px_minmax(0,1fr)_305px]">
      <InboxDbRefresh conversationId={selected?.id ?? null} />

      {/* LEFT COLUMN: Filter Tabs + Search + Floating Conversation Cards */}
      <aside className="flex max-h-72 min-h-0 flex-col gap-3 lg:max-h-none">
        {/* Segmented Filter Bar */}
        <div
          role="tablist"
          aria-label="Filtrar conversas"
          className="grid shrink-0 grid-cols-3 gap-1 rounded-2xl bg-white p-1.5 shadow-[0_1px_3px_rgba(35,16,58,0.06)]"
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
                    ? "bg-[#23103a] font-semibold text-white shadow-xs"
                    : "font-medium text-[#554c66] hover:bg-[#f6f3fa] hover:text-[#23103a]"
                }`}
              >
                <span>{item.label}</span>
                {item.id === "unread" && totalUnreadChats > 0 ? (
                  <span
                    className={`inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-bold tabular-nums ${
                      active ? "bg-[#e02e6b] text-white" : "bg-[#f8d7e3] text-[#b41d52]"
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
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8a7f9c]"
          />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar cliente, bairro ou mensagem..."
            className="w-full rounded-xl border border-[#e8e1f0] bg-white py-2 pl-9 pr-8 text-xs text-[#23103a] placeholder:text-[#968ca8] focus:border-[#6a26a0] focus:outline-none"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Limpar busca"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8a7f9c] hover:text-[#23103a]"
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
                      ? "border-2 border-[#6a26a0] bg-[#f4effa] shadow-[0_2px_10px_rgba(97,36,141,0.10)]"
                      : "border border-transparent bg-white shadow-[0_1px_3px_rgba(35,16,58,0.05)] hover:border-[#dfd4ee]"
                  }`}
                >
                  {conversation.client?.imageUrl ? (
                    <img
                      src={conversation.client.imageUrl}
                      alt=""
                      className="h-10 w-10 shrink-0 rounded-full object-cover"
                    />
                  ) : (
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#ebe5f2] text-xs font-bold tracking-tight text-[#351f50]">
                      {avatarLetters}
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    {/* Row 1: Name + Time */}
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="min-w-0 truncate text-[14px] font-semibold text-[#1e142d]">
                        {name}
                      </span>
                      <span
                        className={`shrink-0 text-[11px] tabular-nums ${
                          hasUnread ? "font-bold text-[#e02e6b]" : "font-medium text-[#7c748a]"
                        }`}
                      >
                        {timeLabel}
                      </span>
                    </div>

                    {/* Row 2: Preview + Unread Badge */}
                    <div className="mt-0.5 flex items-center justify-between gap-2">
                      <p
                        className={`min-w-0 truncate text-[12.5px] ${
                          hasUnread ? "font-medium text-[#221633]" : "text-[#6a6179]"
                        }`}
                      >
                        {previewText}
                      </p>
                      {hasUnread ? (
                        <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-[#e02e6b] px-1.5 text-[11px] font-bold tabular-nums text-white">
                          {conversation.unread}
                        </span>
                      ) : null}
                    </div>

                    {/* Row 3: Location + TOP Clientes Badge + Bot Paused */}
                    {conversation.client?.locationLabel ||
                    (conversation.client?.isTopClient && conversation.client.vipLabel) ||
                    (receptionistEnabled && conversation.botPaused) ? (
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        {conversation.client?.locationLabel ? (
                          <span className="truncate text-[11.5px] font-medium text-[#6a6179]">
                            {conversation.client.locationLabel}
                          </span>
                        ) : null}
                        {conversation.client?.isTopClient && conversation.client.vipLabel ? (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#f8b7cc] px-2.5 py-0.5 text-[10.5px] font-semibold text-[#3a1230]">
                            <Gem size={10} className="shrink-0" />
                            <span>{conversation.client.vipLabel}</span>
                          </span>
                        ) : null}
                        {receptionistEnabled && conversation.botPaused ? (
                          <span className="shrink-0 rounded-full bg-[#e9e2f2] px-2 py-0.5 text-[10px] font-semibold text-[#56436e]">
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
            <div className="rounded-2xl bg-white px-4 py-10 text-center shadow-[0_1px_3px_rgba(35,16,58,0.05)]">
              <p className="text-sm font-medium text-[#23103a]">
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
                  className="mt-2 text-xs font-semibold text-[#61248d] hover:underline"
                >
                  Mostrar todas as conversas
                </button>
              ) : null}
            </div>
          )}
        </div>
      </aside>

      {/* CENTER COLUMN: Active Chat Thread */}
      <section className="flex min-h-[26rem] min-w-0 flex-col overflow-hidden rounded-[24px] bg-white shadow-[0_2px_12px_rgba(35,16,58,0.06)] lg:min-h-0">
        {/* Deep Plum Chat Header */}
        <header className="flex shrink-0 items-center justify-between gap-3 bg-[#23103a] px-5 py-4 text-white">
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
                {selected?.client?.isTopClient && selected.client.vipLabel ? (
                  <span className="hidden shrink-0 items-center gap-1 rounded-full bg-[#f8b7cc] px-2.5 py-0.5 text-[11px] font-semibold text-[#3a1230] sm:inline-flex">
                    <Gem size={11} className="shrink-0" />
                    <span>{selected.client.vipLabel}</span>
                  </span>
                ) : null}
              </div>
              {selectedSubtitleParts.length ? (
                <p className="mt-0.5 truncate text-xs tabular-nums text-white/75">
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
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-white px-5 py-5 sm:px-6">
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
                          <span className="rounded-full bg-[#f4f1f8] px-3 py-0.5 text-[11px] font-medium text-[#6f6580]">
                            {formatDayDivider(message.createdAt)}
                          </span>
                        </div>
                      ) : null}

                      <div className={`flex ${isOut ? "justify-end" : "justify-start"}`}>
                        <div
                          className={`max-w-[82%] rounded-[18px] px-4 py-3 text-[14px] leading-relaxed sm:max-w-[74%] ${
                            isOut
                              ? "rounded-tr-md bg-[#61248d] text-white shadow-[0_2px_8px_rgba(97,36,141,0.16)]"
                              : "rounded-tl-md bg-[#f5f4f8] text-[#1f1630]"
                          }`}
                        >
                          <div className="whitespace-pre-wrap break-words">{message.body}</div>
                          <div
                            className={`mt-1.5 flex items-center justify-end gap-1 text-[11px] tabular-nums ${
                              isOut ? "text-white/80" : "text-[#7c748a]"
                            }`}
                          >
                            {isAuto ? <span>envio automático ·</span> : null}
                            <span>{formatTime(createdDate)}</span>
                            {isOut ? <CheckCheck size={14} className="shrink-0 text-white/85" /> : null}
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
              <div className="flex h-full flex-col items-center justify-center py-12 text-center text-sm text-[#7c748a]">
                Nenhuma mensagem nesta conversa ainda. Envie a primeira mensagem abaixo.
              </div>
            )
          ) : (
            <div className="flex h-full flex-col items-center justify-center py-12 text-center">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#f4effa] text-[#61248d]">
                <MessageSquare size={22} />
              </div>
              <p className="text-sm font-semibold text-[#23103a]">Nenhuma conversa selecionada</p>
              <p className="mt-1 max-w-xs text-xs text-[#7c748a]">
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

      {/* RIGHT COLUMN: Deep Plum Client Intelligence Panel (Desktop) */}
      <aside className="hidden min-h-0 flex-col overflow-y-auto rounded-[24px] bg-[#23103a] shadow-[0_4px_18px_rgba(35,16,58,0.16)] xl:flex">
        {clientPanel}
      </aside>

      {/* Mobile / Tablet Slide-Over Drawer for Client Intelligence Panel */}
      {mobileProfileOpen ? (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-[1px] xl:hidden">
          <div className="relative flex h-full w-full max-w-[330px] flex-col overflow-y-auto bg-[#23103a] shadow-2xl">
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
