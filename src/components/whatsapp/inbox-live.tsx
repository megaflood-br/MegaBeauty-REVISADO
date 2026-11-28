"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Send, Sparkles } from "lucide-react";
import { markConversationOpened, sendInboxComposing, sendWhatsApp } from "@/app/actions/whatsapp";
import type { QuickReplyTemplate } from "@/lib/inbox-insights";

export function InboxDbRefresh({ conversationId }: { conversationId: string | null }) {
  const router = useRouter();

  useEffect(() => {
    const timer = window.setInterval(() => router.refresh(), 4000);
    return () => window.clearInterval(timer);
  }, [router]);

  useEffect(() => {
    if (!conversationId) return;
    void markConversationOpened(conversationId);
  }, [conversationId]);

  return null;
}

export function InboxScrollAnchor({
  conversationId,
  messageCount,
}: {
  conversationId: string;
  messageCount: number;
}) {
  const anchorRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    anchorRef.current?.scrollIntoView({ behavior: "auto", block: "end" });
  }, [conversationId, messageCount]);

  return <div ref={anchorRef} />;
}

export function InboxComposer({
  conversationId,
  phone,
  hidePhones,
  receptionistEnabled,
  receptionistName,
  botPaused,
  quickReplies,
}: {
  conversationId: string;
  phone: string;
  hidePhones: boolean;
  receptionistEnabled: boolean;
  receptionistName: string;
  botPaused: boolean;
  quickReplies: QuickReplyTemplate[];
}) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [slashDismissed, setSlashDismissed] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const typingTimer = useRef<number | null>(null);
  const lastComposing = useRef(0);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    return () => {
      if (typingTimer.current) window.clearTimeout(typingTimer.current);
    };
  }, []);

  const slashQuery = useMemo(() => {
    if (!body.startsWith("/") || body.includes("\n") || slashDismissed) return null;
    return body.slice(1).toLowerCase().trim();
  }, [body, slashDismissed]);

  const matchingReplies = useMemo(() => {
    if (slashQuery === null) return [];
    if (!slashQuery) return quickReplies;
    return quickReplies.filter(
      (item) =>
        item.command.toLowerCase().includes(slashQuery) ||
        item.title.toLowerCase().includes(slashQuery) ||
        item.text.toLowerCase().includes(slashQuery),
    );
  }, [quickReplies, slashQuery]);

  const slashOpen = slashQuery !== null && matchingReplies.length > 0;
  const activeIndex = slashOpen ? Math.min(selectedIndex, matchingReplies.length - 1) : 0;

  function queueComposing() {
    if (typingTimer.current) window.clearTimeout(typingTimer.current);
    typingTimer.current = window.setTimeout(() => {
      const now = Date.now();
      if (now - lastComposing.current < 2000) return;
      lastComposing.current = now;
      void sendInboxComposing(conversationId);
    }, 600);
  }

  function applyQuickReply(template: QuickReplyTemplate) {
    setBody(template.text);
    setSlashDismissed(false);
    setSelectedIndex(0);
    setError(null);
    window.requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
  }

  async function submitMessage() {
    const trimmed = body.trim();
    if (!trimmed || sending) return;
    setSending(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.set("conversationId", conversationId);
      if (!hidePhones) formData.set("phone", phone);
      formData.set("body", trimmed);

      const result = await sendWhatsApp(formData);
      if (result && "ok" in result) {
        setBody("");
        setSlashDismissed(false);
        router.refresh();
      } else if (result && "error" in result && result.error) {
        setError(result.error);
      }
    } catch {
      setError("Não foi possível enviar a mensagem. Tente novamente.");
    } finally {
      setSending(false);
    }
  }

  const canSend = body.trim().length > 0 && !sending;

  return (
    <div className="relative shrink-0 bg-white px-5 pb-5 pt-2">
      {slashOpen ? (
        <div
          role="listbox"
          aria-label="Mensagens prontas"
          className="absolute bottom-full left-5 right-5 z-20 mb-2 overflow-hidden rounded-2xl border border-[#e5dced] bg-white shadow-[0_14px_34px_rgba(35,16,58,0.14)]"
        >
          <div className="flex items-center justify-between border-b border-[#f0eaf6] bg-[#faf8fc] px-3.5 py-2 text-[11px] font-semibold uppercase tracking-wide text-[#6b5a82]">
            <span className="inline-flex items-center gap-1.5">
              <Sparkles size={12} className="text-[#61248d]" />
              Mensagens prontas
            </span>
            <span className="font-normal normal-case text-[#8a7d9e]">↑↓ navegar · Enter inserir · Esc fechar</span>
          </div>
          <div className="max-h-60 divide-y divide-[#f3eef8] overflow-y-auto">
            {matchingReplies.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                role="option"
                aria-selected={idx === activeIndex}
                onMouseDown={(event) => {
                  event.preventDefault();
                  applyQuickReply(item);
                }}
                onMouseEnter={() => setSelectedIndex(idx)}
                className={`flex w-full items-start gap-3 px-4 py-2.5 text-left transition-colors ${
                  idx === activeIndex ? "bg-[#f4effa]" : "hover:bg-[#faf8fc]"
                }`}
              >
                <span className="mt-0.5 shrink-0 rounded-md bg-[#23103a] px-2 py-0.5 font-mono text-[11px] font-semibold text-white">
                  {item.command}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-[#23103a]">{item.title}</div>
                  <div className="truncate text-xs text-[#6e647f]">{item.text}</div>
                </div>
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {receptionistEnabled && !botPaused ? (
        <p className="mb-2 px-2 text-[11px] text-[#7a6f8a]">
          Enviar por aqui pausa a {receptionistName} por 2 horas nesta conversa.
        </p>
      ) : null}

      {error ? (
        <p className="mb-2 px-2 text-xs font-medium text-rose-600">{error}</p>
      ) : null}

      <form
        onSubmit={(event) => {
          event.preventDefault();
          void submitMessage();
        }}
        className="flex items-end gap-2 rounded-[28px] border border-[#e3dce9] bg-[#fcfbfd] py-2 pl-5 pr-2 shadow-[0_2px_8px_rgba(35,16,58,0.04)] transition-all focus-within:border-[#6a26a0] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#6a26a0]/15"
      >
        <textarea
          ref={inputRef}
          name="body"
          rows={1}
          value={body}
          onChange={(event) => {
            const next = event.target.value;
            setBody(next);
            setSlashDismissed(false);
            setSelectedIndex(0);
            if (next.trim() && !next.startsWith("/")) queueComposing();
          }}
          onKeyDown={(event) => {
            if (slashOpen) {
              if (event.key === "ArrowDown") {
                event.preventDefault();
                setSelectedIndex((prev) => (prev + 1) % matchingReplies.length);
                return;
              }
              if (event.key === "ArrowUp") {
                event.preventDefault();
                setSelectedIndex((prev) => (prev - 1 + matchingReplies.length) % matchingReplies.length);
                return;
              }
              if (event.key === "Enter" || event.key === "Tab") {
                event.preventDefault();
                const chosen = matchingReplies[activeIndex];
                if (chosen) applyQuickReply(chosen);
                return;
              }
              if (event.key === "Escape") {
                event.preventDefault();
                setSlashDismissed(true);
                return;
              }
            }

            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              void submitMessage();
            }
          }}
          placeholder="Escreva uma mensagem, ou / para as mensagens prontas"
          className="max-h-28 min-h-[28px] flex-1 resize-none bg-transparent py-1.5 text-sm leading-snug text-[#1f1630] placeholder:text-[#8d849d] focus:outline-none"
        />

        <button
          type="submit"
          disabled={!canSend}
          aria-label="Enviar mensagem"
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors ${
            canSend
              ? "bg-[#61248d] text-white hover:bg-[#4e1b73]"
              : "bg-[#ece7f3] text-[#7c6f91]"
          }`}
        >
          {sending ? <Loader2 size={17} className="animate-spin" /> : <Send size={17} />}
        </button>
      </form>
    </div>
  );
}
