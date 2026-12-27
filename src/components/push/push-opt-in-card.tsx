"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, BellOff, BellRing, CheckCircle2, Loader2, Send } from "lucide-react";
import { Button } from "@/components/ui";
import { detectDeviceLabelFromUserAgent, urlBase64ToUint8Array } from "@/lib/push-notifications";

type SupportState = "checking" | "ready" | "unsupported" | "ios-needs-install";

export function PushOptInCard({
  compact = false,
  initialDeviceCount = 0,
  onToast,
  onChanged,
}: {
  compact?: boolean;
  initialDeviceCount?: number;
  onToast?: (message: string) => void;
  onChanged?: () => void;
}) {
  const router = useRouter();
  const [support, setSupport] = useState<SupportState>("checking");
  const [permission, setPermission] = useState<NotificationPermission>("default");
  const [subscribed, setSubscribed] = useState(false);
  const [myDeviceCount, setMyDeviceCount] = useState(initialDeviceCount);
  const [busy, setBusy] = useState<"enable" | "disable" | "test" | null>(null);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const notify = useCallback(
    (kind: "ok" | "error", text: string) => {
      setFeedback({ kind, text });
      onToast?.(text);
    },
    [onToast],
  );

  const inspectState = useCallback(async () => {
    if (typeof window === "undefined") return;
    const ua = window.navigator.userAgent.toLowerCase();
    const isIOS = /iphone|ipad|ipod/.test(ua);
    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;

    if (isIOS && !isStandalone) {
      setSupport("ios-needs-install");
      return;
    }

    if (
      !("serviceWorker" in navigator) ||
      !("PushManager" in window) ||
      !("Notification" in window)
    ) {
      setSupport("unsupported");
      return;
    }

    setPermission(Notification.permission);
    setSupport("ready");

    try {
      const reg = await navigator.serviceWorker.getRegistration("/");
      const currentSub = reg ? await reg.pushManager.getSubscription() : null;
      setSubscribed(Boolean(currentSub));
    } catch {
      setSubscribed(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void inspectState();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [inspectState]);

  async function handleEnable() {
    if (support !== "ready") return;
    setBusy("enable");
    setFeedback(null);
    try {
      const perm = await Notification.requestPermission();
      setPermission(perm);
      if (perm !== "granted") {
        notify(
          "error",
          "Permissão bloqueada. Libere notificações nas configurações do navegador para este site.",
        );
        return;
      }

      const registration = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
      const readyReg = await navigator.serviceWorker.ready;
      const activeReg = readyReg || registration;

      const keyRes = await fetch("/api/push/vapid-key", { cache: "no-store" });
      const keyJson = (await keyRes.json()) as {
        ok?: boolean;
        publicKey?: string;
        error?: string;
      };
      if (!keyRes.ok || !keyJson.publicKey) {
        notify("error", keyJson.error || "Não foi possível carregar a chave de notificações.");
        return;
      }

      let sub = await activeReg.pushManager.getSubscription();
      if (!sub) {
        sub = await activeReg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(keyJson.publicKey),
        });
      }

      const subJson = sub.toJSON();
      const saveRes = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subscription: subJson,
          deviceLabel: detectDeviceLabelFromUserAgent(window.navigator.userAgent),
        }),
      });
      const saveJson = (await saveRes.json()) as {
        ok?: boolean;
        myDeviceCount?: number;
        error?: string;
      };
      if (!saveRes.ok || !saveJson.ok) {
        notify("error", saveJson.error || "Não foi possível ativar as notificações neste aparelho.");
        return;
      }

      setSubscribed(true);
      if (typeof saveJson.myDeviceCount === "number") {
        setMyDeviceCount(saveJson.myDeviceCount);
      }
      notify("ok", "Notificações ativadas! Elas já aparecerão no topo deste aparelho.");
      onChanged?.();
      router.refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Erro ao ativar notificações.";
      notify("error", msg);
    } finally {
      setBusy(null);
    }
  }

  async function handleDisable() {
    setBusy("disable");
    setFeedback(null);
    try {
      const reg = await navigator.serviceWorker.getRegistration("/");
      const currentSub = reg ? await reg.pushManager.getSubscription() : null;
      const endpoint = currentSub?.endpoint ?? null;
      if (currentSub) {
        await currentSub.unsubscribe();
      }
      const res = await fetch("/api/push/subscribe", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ endpoint }),
      });
      const json = (await res.json()) as { ok?: boolean; myDeviceCount?: number };
      setSubscribed(false);
      if (typeof json.myDeviceCount === "number") {
        setMyDeviceCount(json.myDeviceCount);
      }
      notify("ok", "Notificações desativadas neste aparelho.");
      onChanged?.();
      router.refresh();
    } catch {
      notify("error", "Não foi possível desativar agora. Tente novamente.");
    } finally {
      setBusy(null);
    }
  }

  async function handleTest() {
    setBusy("test");
    setFeedback(null);
    try {
      const res = await fetch("/api/push/test", { method: "POST" });
      const json = (await res.json()) as { ok?: boolean; sentCount?: number; error?: string };
      if (!res.ok || !json.ok) {
        notify("error", json.error || "Falha ao enviar notificação de teste.");
        return;
      }
      notify("ok", "Notificação de teste enviada! Confira a barra superior do aparelho.");
    } catch {
      notify("error", "Falha de conexão ao enviar o teste.");
    } finally {
      setBusy(null);
    }
  }

  if (compact) {
    return (
      <div className="rounded-2xl border border-line bg-paper p-3.5 shadow-xs">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                subscribed ? "bg-emerald-100 text-emerald-700" : "bg-gold-soft/80 text-wine-deep"
              }`}
            >
              {subscribed ? <BellRing size={18} /> : <Bell size={18} />}
            </div>
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold text-ink">
                {subscribed ? "Notificações ativas no aparelho" : "Notificações no topo do celular"}
              </div>
              <div className="truncate text-xs text-ink-soft">
                {support === "ios-needs-install"
                  ? "Instale na Tela de Início do iPhone para ativar"
                  : support === "unsupported"
                    ? "Navegador atual sem suporte a notificações push"
                    : permission === "denied"
                      ? "Permissão bloqueada nas configurações do navegador"
                      : subscribed
                        ? "Alertas chegam na barra superior mesmo em segundo plano"
                        : "Receba avisos de agendamentos e recados no Android"}
              </div>
            </div>
          </div>

          {support === "ready" ? (
            subscribed ? (
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => void handleTest()}
                className="shrink-0 rounded-xl bg-sand px-3 py-2 text-xs font-semibold text-ink transition active:scale-95 disabled:opacity-60"
              >
                {busy === "test" ? "..." : "Testar"}
              </button>
            ) : (
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => void handleEnable()}
                className="shrink-0 rounded-xl bg-wine px-3 py-2 text-xs font-semibold text-white transition active:scale-95 disabled:opacity-60"
              >
                {busy === "enable" ? "..." : "Ativar"}
              </button>
            )
          ) : null}
        </div>

        {subscribed ? (
          <div className="mt-2.5 flex items-center justify-end border-t border-line pt-2">
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => void handleDisable()}
              className="text-xs font-medium text-ink-soft hover:text-rose-700"
            >
              {busy === "disable" ? "Desativando..." : "Desativar neste aparelho"}
            </button>
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-line bg-sand/40 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div
            className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
              subscribed ? "bg-emerald-100 text-emerald-700" : "bg-white text-ink border border-line"
            }`}
          >
            {subscribed ? <BellRing size={18} /> : <Bell size={18} />}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold text-ink">
                {subscribed
                  ? "Notificações ativadas neste aparelho"
                  : "Ativar notificações neste aparelho"}
              </span>
              {subscribed ? (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                  <CheckCircle2 size={13} />
                  Pronto para receber na barra superior
                </span>
              ) : null}
            </div>
            <p className="mt-0.5 text-xs text-ink-soft">
              {support === "ios-needs-install"
                ? "No iPhone/iPad, adicione o aplicativo à Tela de Início (Compartilhar → Adicionar à Tela de Início) e abra pelo ícone para ativar notificações."
                : support === "unsupported"
                  ? "Este navegador não suporta Web Push. Use Chrome no Android, Edge/Chrome no computador ou Safari instalado no iPhone."
                  : permission === "denied"
                    ? "A permissão está bloqueada neste navegador. Toque no cadeado ao lado do endereço do site e libere Notificações."
                    : subscribed
                      ? `Você tem ${Math.max(1, myDeviceCount)} aparelho${Math.max(1, myDeviceCount) === 1 ? "" : "s"} recebendo alertas no topo da tela.`
                      : "No Android (Chrome ou app instalado) e no computador, os avisos aparecem no topo da tela mesmo com o app em segundo plano."}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {support === "ready" && !subscribed ? (
            <Button type="button" disabled={busy !== null} onClick={() => void handleEnable()}>
              {busy === "enable" ? <Loader2 size={15} className="animate-spin" /> : <Bell size={15} />}
              Ativar notificações
            </Button>
          ) : null}

          {support === "ready" && subscribed ? (
            <>
              <Button
                type="button"
                variant="outline"
                disabled={busy !== null}
                onClick={() => void handleTest()}
              >
                {busy === "test" ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
                Testar neste aparelho
              </Button>
              <Button
                type="button"
                variant="ghost"
                disabled={busy !== null}
                onClick={() => void handleDisable()}
              >
                <BellOff size={15} />
                Desativar
              </Button>
            </>
          ) : null}
        </div>
      </div>

      {feedback ? (
        <p
          className={`mt-3 text-xs font-medium ${
            feedback.kind === "ok" ? "text-emerald-700" : "text-rose-700"
          }`}
        >
          {feedback.text}
        </p>
      ) : null}
    </div>
  );
}
