"use client";

import { useEffect, useState } from "react";
import { Download, Share, Smartphone, WifiOff, X } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;

    const ua = window.navigator.userAgent.toLowerCase();
    const iosDevice = /iphone|ipad|ipod/.test(ua);

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    const timer = window.setTimeout(() => {
      setIsInstalled(standalone);
      setIsIOS(iosDevice);
    }, 0);

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  async function install() {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === "accepted") {
      setIsInstalled(true);
      setDeferredPrompt(null);
      return true;
    }
    return false;
  }

  return {
    isInstallable: Boolean(deferredPrompt),
    isInstalled,
    isIOS,
    install,
  };
}

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(true);

  useEffect(() => {
    const update = () => setIsOnline(window.navigator.onLine);
    const timer = window.setTimeout(update, 0);
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  return isOnline;
}

export function OfflineBanner() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed left-4 right-4 top-16 z-50 mx-auto flex max-w-md items-center gap-2 rounded-2xl bg-amber-600 px-4 py-2.5 text-xs font-semibold text-white shadow-lg">
      <WifiOff size={15} className="shrink-0" />
      <span>Sem conexão com a internet — exibindo dados recentes.</span>
    </div>
  );
}

export function PWAInstallCard({ compact = false }: { compact?: boolean }) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [dismissed, setDismissed] = useState(false);
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled || dismissed) return null;

  const canPromptNative = isInstallable;

  if (compact) {
    return (
      <>
        <button
          type="button"
          onClick={() => {
            if (canPromptNative) void install();
            else setShowGuide(true);
          }}
          className="flex min-h-[52px] w-full items-center justify-between gap-3 rounded-2xl border border-wine/25 bg-gold-soft/45 px-4 py-3 text-left transition active:scale-[0.99]"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-wine text-white">
              <Smartphone size={18} />
            </div>
            <div>
              <div className="text-sm font-semibold text-ink">Instalar app na tela inicial</div>
              <div className="text-xs text-ink-soft">
                {canPromptNative
                  ? "Toque para instalar direto no celular"
                  : isIOS
                    ? "Adicionar à Tela de Início no iPhone"
                    : "Abrir em tela cheia como aplicativo"}
              </div>
            </div>
          </div>
          <Download size={16} className="shrink-0 text-wine" />
        </button>

        {showGuide ? <InstallGuideModal isIOS={isIOS} onClose={() => setShowGuide(false)} /> : null}
      </>
    );
  }

  return (
    <>
      <div className="relative flex items-center justify-between gap-3 rounded-2xl bg-[var(--brand-secondary,#0f172a)] px-4 py-3.5 text-white shadow-sm">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-wine text-white">
            <Smartphone size={19} />
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold">Instale o aplicativo no celular</div>
            <div className="truncate text-xs text-slate-300">
              Acesso em 1 toque, tela cheia e experiência nativa.
            </div>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              if (canPromptNative) void install();
              else setShowGuide(true);
            }}
            className="min-h-[38px] rounded-xl bg-wine px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-wine-deep active:scale-95"
          >
            Instalar
          </button>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            aria-label="Dispensar aviso"
            className="flex h-8 w-8 items-center justify-center rounded-full text-slate-300 hover:bg-white/10"
          >
            <X size={15} />
          </button>
        </div>
      </div>

      {showGuide ? <InstallGuideModal isIOS={isIOS} onClose={() => setShowGuide(false)} /> : null}
    </>
  );
}

function InstallGuideModal({ isIOS, onClose }: { isIOS: boolean; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 p-0 backdrop-blur-[1px] sm:items-center sm:p-4">
      <div className="w-full max-w-sm rounded-t-3xl bg-paper p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-3xl">
        <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-slate-300 sm:hidden" />
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gold-soft text-wine-deep">
            {isIOS ? <Share size={20} /> : <Download size={20} />}
          </div>
          <div>
            <h3 className="text-base font-bold text-ink">
              {isIOS ? "Instalar no iPhone / iPad" : "Instalar no Android"}
            </h3>
            <p className="text-xs text-ink-soft">Abra em tela cheia sem barra do navegador</p>
          </div>
        </div>

        <ol className="mt-4 space-y-2.5 text-sm text-ink">
          {isIOS ? (
            <>
              <li className="rounded-xl bg-sand px-3.5 py-2.5">
                <strong>1.</strong> Toque no botão <strong>Compartilhar</strong> na barra inferior do Safari.
              </li>
              <li className="rounded-xl bg-sand px-3.5 py-2.5">
                <strong>2.</strong> Role para baixo e toque em <strong>Adicionar à Tela de Início</strong>.
              </li>
              <li className="rounded-xl bg-sand px-3.5 py-2.5">
                <strong>3.</strong> Toque em <strong>Adicionar</strong> no canto superior direito.
              </li>
            </>
          ) : (
            <>
              <li className="rounded-xl bg-sand px-3.5 py-2.5">
                <strong>1.</strong> Toque no menu <strong>⋮</strong> do Chrome no canto superior direito.
              </li>
              <li className="rounded-xl bg-sand px-3.5 py-2.5">
                <strong>2.</strong> Escolha <strong>Instalar aplicativo</strong> ou <strong>Adicionar à tela inicial</strong>.
              </li>
              <li className="rounded-xl bg-sand px-3.5 py-2.5">
                <strong>3.</strong> Confirme e abra o app direto pelo ícone do salão!
              </li>
            </>
          )}
        </ol>

        <button
          type="button"
          onClick={onClose}
          className="mt-5 h-12 w-full rounded-xl bg-[var(--brand-secondary,#0f172a)] text-sm font-semibold text-white transition active:scale-[0.98]"
        >
          Entendi
        </button>
      </div>
    </div>
  );
}
