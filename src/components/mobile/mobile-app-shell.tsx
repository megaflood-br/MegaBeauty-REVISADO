"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  CalendarDays,
  Home,
  LayoutGrid,
  MessageCircle,
  Monitor,
  Plus,
  Receipt,
  RefreshCw,
  Smartphone,
} from "lucide-react";
import type { MobileAppointmentItem, MobileBootstrapPayload } from "@/lib/mobile-api-server";
import type { MobileNativeModuleId, MobileTabId } from "@/lib/mobile-app";
import { isMobilePhoneBrowser } from "@/lib/mobile-device";
import { OfflineBanner } from "@/components/mobile/pwa-install-banner";
import { MobileHomeTab } from "@/components/mobile/mobile-home-tab";
import { MobileAgendaTab } from "@/components/mobile/mobile-agenda-tab";
import { MobileComandasTab } from "@/components/mobile/mobile-comandas-tab";
import { MobileChatTab } from "@/components/mobile/mobile-chat-tab";
import { MobileMoreTab } from "@/components/mobile/mobile-more-tab";
import { MOBILE_MODULE_META } from "@/components/mobile/modules/mobile-module-viewer";
import {
  MobileActionSheets,
  type MobileAppointmentPrefill,
  type MobileSheetType,
} from "@/components/mobile/mobile-action-sheets";

const TAB_LABELS: Record<MobileTabId, string> = {
  hoje: "Hoje",
  agenda: "Agenda",
  comandas: "Comandas",
  chat: "Chat",
  mais: "Mais",
};

export function MobileAppShell({
  initialData,
  initialTab = "hoje",
  initialModule = null,
}: {
  initialData: MobileBootstrapPayload;
  initialTab?: MobileTabId;
  initialModule?: MobileNativeModuleId | null;
}) {
  const [data, setData] = useState<MobileBootstrapPayload>(initialData);
  const [activeTab, setActiveTab] = useState<MobileTabId>(initialModule ? "mais" : initialTab);
  const [activeModule, setActiveModule] = useState<MobileNativeModuleId | null>(initialModule);
  const [selectedDate, setSelectedDate] = useState<string>(initialData.date);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingDate, setLoadingDate] = useState(false);
  const [activeSheet, setActiveSheet] = useState<MobileSheetType>(null);
  const [appointmentPrefill, setAppointmentPrefill] = useState<MobileAppointmentPrefill | null>(null);
  const [selectedAppointment, setSelectedAppointment] = useState<MobileAppointmentItem | null>(null);
  const [selectedComandaId, setSelectedComandaId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [desktopBlocked, setDesktopBlocked] = useState(false);

  useEffect(() => {
    const verifyDevice = () => {
      setDesktopBlocked(!isMobilePhoneBrowser());
    };
    verifyDevice();
    window.addEventListener("resize", verifyDevice);
    return () => window.removeEventListener("resize", verifyDevice);
  }, []);

  const selectTab = useCallback((tab: MobileTabId) => {
    setActiveTab(tab);
    setActiveModule(null);
  }, []);

  const openNativeModule = useCallback((mod: MobileNativeModuleId) => {
    setActiveModule(mod);
    setActiveTab("mais");
  }, []);

  const showToast = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const fetchBootstrap = useCallback(
    async (dateStr: string, showDateSkeleton = false) => {
      if (showDateSkeleton) setLoadingDate(true);
      setRefreshing(true);
      try {
        const res = await fetch(`/api/mobile/bootstrap?date=${encodeURIComponent(dateStr)}`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const json = (await res.json()) as
          | { ok?: boolean; data?: MobileBootstrapPayload }
          | MobileBootstrapPayload;
        const next =
          json && typeof json === "object" && "data" in json && json.data
            ? json.data
            : (json as MobileBootstrapPayload);
        if (next && typeof next === "object" && next.permissions && next.stats && next.tenant) {
          setData(next);
        }
      } catch {
        showToast("Sem conexão para atualizar agora.");
      } finally {
        setRefreshing(false);
        setLoadingDate(false);
      }
    },
    [showToast],
  );

  const handleRefresh = useCallback(async () => {
    await fetchBootstrap(selectedDate, false);
  }, [fetchBootstrap, selectedDate]);

  const handleSelectDate = useCallback(
    (dateStr: string) => {
      setSelectedDate(dateStr);
      void fetchBootstrap(dateStr, true);
    },
    [fetchBootstrap],
  );

  const tabs: {
    id: MobileTabId;
    label: string;
    icon: typeof Home;
    badge?: number;
    visible: boolean;
  }[] = [
    { id: "hoje", label: "Hoje", icon: Home, visible: true },
    { id: "agenda", label: "Agenda", icon: CalendarDays, visible: data.permissions.agenda },
    {
      id: "comandas",
      label: "Comandas",
      icon: Receipt,
      badge: data.stats.openComandasCount,
      visible: data.permissions.comandas,
    },
    {
      id: "chat",
      label: "Chat",
      icon: MessageCircle,
      badge: data.stats.unreadChatsCount,
      visible: data.permissions.whatsapp,
    },
    { id: "mais", label: "Mais", icon: LayoutGrid, visible: true },
  ];

  const visibleTabs = tabs.filter((t) => t.visible);
  const canQuickCreate =
    data.permissions.agendaCreate ||
    data.permissions.comandasCreate ||
    data.permissions.clientsCreate;
  const showFab =
    canQuickCreate && (activeTab === "hoje" || activeTab === "agenda" || activeTab === "comandas");

  if (desktopBlocked) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-cream p-6 text-ink">
        <div className="w-full max-w-md rounded-3xl border border-line bg-paper p-7 text-center shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gold-soft/80 text-wine-deep">
            <Smartphone size={26} />
          </div>
          <h1 className="mt-4 text-xl font-bold text-ink">Versão App exclusiva para celular</h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-soft">
            O aplicativo móvel funciona apenas em smartphones. No computador, utilize o painel Web completo com todos os recursos.
          </p>
          <Link
            href="/dashboard"
            className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-wine text-sm font-bold text-white transition hover:bg-wine-deep"
          >
            <Monitor size={17} />
            Ir para o painel Web
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-cream text-ink">
      <OfflineBanner />

      {/* Toast Notification */}
      {toast ? (
        <div
          role="status"
          className="fixed left-4 right-4 top-16 z-50 mx-auto max-w-sm rounded-2xl bg-[var(--brand-secondary,#0f172a)] px-4 py-3 text-center text-xs font-semibold text-white shadow-xl"
        >
          {toast}
        </div>
      ) : null}

      <div className="lg:flex lg:min-h-dvh">
        {/* Adaptive Desktop App Rail (hidden on mobile, shows on lg+) */}
        <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-dvh lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:border-line lg:bg-paper lg:p-4">
          <div className="flex items-center gap-3 px-2 py-2">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-wine text-sm font-bold text-white shadow-xs">
              {data.tenant.name.slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="truncate text-sm font-bold text-ink">{data.tenant.name}</div>
              <div className="flex items-center gap-1.5 text-[11px] text-ink-soft">
                <span
                  className={`h-2 w-2 rounded-full ${
                    data.whatsappConnected ? "bg-emerald-500" : "bg-slate-300"
                  }`}
                />
                App Mobile
              </div>
            </div>
          </div>

          {canQuickCreate ? (
            <button
              type="button"
              onClick={() => setActiveSheet("quick")}
              className="mt-4 flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl bg-wine px-4 text-sm font-bold text-white shadow-xs transition hover:bg-wine-deep active:scale-[0.98]"
            >
              <Plus size={18} />
              Criar agora
            </button>
          ) : null}

          <nav className="mt-4 flex-1 space-y-1">
            {visibleTabs.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectTab(item.id)}
                  className={`flex min-h-[46px] w-full items-center justify-between rounded-2xl px-3.5 text-sm font-semibold transition ${
                    active
                      ? "bg-[var(--brand-secondary,#0f172a)] text-white shadow-xs"
                      : "text-ink-soft hover:bg-sand hover:text-ink"
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon size={18} />
                    {item.label}
                  </span>
                  {item.badge && item.badge > 0 ? (
                    <span
                      className={`flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[10px] font-bold tabular-nums ${
                        active ? "bg-wine text-white" : "bg-gold-soft text-wine-deep"
                      }`}
                    >
                      {item.badge > 99 ? "99+" : item.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>

          <Link
            href="/dashboard"
            className="mt-auto flex min-h-[44px] items-center justify-center gap-2 rounded-2xl border border-line bg-sand/65 px-3 text-xs font-semibold text-ink transition hover:bg-sand"
          >
            <Monitor size={15} />
            Painel Web completo
          </Link>
        </aside>

        {/* Main Content Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Compact 56px Sticky Top App Bar */}
          <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-line/80 bg-paper/95 px-4 pt-[env(safe-area-inset-top)] backdrop-blur-md lg:px-6">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-wine text-xs font-bold text-white lg:hidden">
                {data.tenant.name.slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0">
                <div className="truncate text-sm font-bold leading-tight text-ink">
                  {activeTab === "mais" && activeModule
                    ? MOBILE_MODULE_META[activeModule].title
                    : TAB_LABELS[activeTab]}
                </div>
                <div className="truncate text-[11px] leading-tight text-ink-soft lg:hidden">
                  {data.tenant.name}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => void handleRefresh()}
                disabled={refreshing}
                aria-label="Atualizar dados"
                className="flex h-10 w-10 items-center justify-center rounded-full text-ink-soft transition hover:bg-sand hover:text-ink active:scale-95"
              >
                <RefreshCw size={17} className={refreshing ? "animate-spin text-wine" : ""} />
              </button>
            </div>
          </header>

          {/* Active Tab Screen */}
          <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-4 pb-[calc(6rem+env(safe-area-inset-bottom))] lg:px-6 lg:pb-8">
            {activeTab === "hoje" ? (
              <MobileHomeTab
                data={data}
                onNavigateTab={selectTab}
                onOpenModule={openNativeModule}
                onOpenNewAppointment={() => {
                  setAppointmentPrefill(null);
                  setActiveSheet("appointment");
                }}
                onOpenNewComanda={() => setActiveSheet("comanda")}
                onOpenNewClient={() => setActiveSheet("client")}
                onSelectAppointment={(appt) => {
                  setSelectedAppointment(appt);
                  selectTab("agenda");
                }}
                onSelectComanda={(comandaId) => {
                  setSelectedComandaId(comandaId);
                  selectTab("comandas");
                }}
              />
            ) : null}

            {activeTab === "agenda" ? (
              <MobileAgendaTab
                data={data}
                selectedDate={selectedDate}
                loadingDate={loadingDate}
                selectedAppointment={selectedAppointment}
                onSelectDate={handleSelectDate}
                onSelectAppointment={setSelectedAppointment}
                onOpenNewAppointment={(prefill) => {
                  setAppointmentPrefill(prefill ?? null);
                  setActiveSheet("appointment");
                }}
                onRefresh={handleRefresh}
                onOpenComanda={(comandaId) => {
                  setSelectedComandaId(comandaId);
                  setActiveTab("comandas");
                }}
                onToast={showToast}
              />
            ) : null}

            {activeTab === "comandas" ? (
              <MobileComandasTab
                data={data}
                selectedComandaId={selectedComandaId}
                onSelectComandaId={setSelectedComandaId}
                onOpenNewComanda={() => setActiveSheet("comanda")}
                onRefresh={handleRefresh}
                onToast={showToast}
              />
            ) : null}

            {activeTab === "chat" ? (
              <MobileChatTab data={data} onRefresh={handleRefresh} onToast={showToast} />
            ) : null}

            {activeTab === "mais" ? (
              <MobileMoreTab
                data={data}
                activeModule={activeModule}
                onSelectModule={setActiveModule}
                onRefresh={handleRefresh}
                onOpenNewClient={() => setActiveSheet("client")}
                onToast={showToast}
              />
            ) : null}
          </main>
        </div>
      </div>

      {/* Thumb-Zone Floating Action Button (mobile only) */}
      {showFab ? (
        <button
          type="button"
          onClick={() => {
            if (activeTab === "agenda" && data.permissions.agendaCreate) {
              setAppointmentPrefill(null);
              setActiveSheet("appointment");
            } else if (activeTab === "comandas" && data.permissions.comandasCreate) {
              setActiveSheet("comanda");
            } else {
              setAppointmentPrefill(null);
              setActiveSheet("quick");
            }
          }}
          aria-label="Criar novo"
          className="fixed bottom-[calc(4.9rem+env(safe-area-inset-bottom))] right-4 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-wine text-white shadow-lg transition hover:bg-wine-deep active:scale-90 lg:hidden"
        >
          <Plus size={25} />
        </button>
      ) : null}

      {/* Fixed Thumb-Zone Bottom Tab Bar (mobile only) */}
      <nav
        aria-label="Navegação do aplicativo"
        className="fixed bottom-0 left-0 right-0 z-30 border-t border-line bg-paper/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
      >
        <div
          className="mx-auto grid max-w-lg"
          style={{ gridTemplateColumns: `repeat(${visibleTabs.length}, minmax(0, 1fr))` }}
        >
          {visibleTabs.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectTab(item.id)}
                className={`relative flex min-h-[60px] flex-col items-center justify-center gap-1 transition active:scale-95 ${
                  active ? "text-wine" : "text-ink-soft"
                }`}
              >
                <span
                  className={`relative flex h-8 w-12 items-center justify-center rounded-full transition ${
                    active ? "bg-gold-soft/85 text-wine-deep" : ""
                  }`}
                >
                  <Icon size={20} strokeWidth={active ? 2.4 : 2} />
                  {item.badge && item.badge > 0 ? (
                    <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-wine px-1 text-[9px] font-bold text-white tabular-nums">
                      {item.badge > 9 ? "9+" : item.badge}
                    </span>
                  ) : null}
                </span>
                <span className={`text-[11px] leading-none ${active ? "font-bold" : "font-medium"}`}>
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Slide-Up Creation Bottom Sheets */}
      <MobileActionSheets
        activeSheet={activeSheet}
        data={data}
        selectedDate={selectedDate}
        appointmentPrefill={appointmentPrefill}
        onClose={() => {
          setActiveSheet(null);
          setAppointmentPrefill(null);
        }}
        onOpenSheet={(sheet) => {
          if (sheet !== "appointment") setAppointmentPrefill(null);
          setActiveSheet(sheet);
        }}
        onRefresh={handleRefresh}
        onCreatedComanda={(comandaId) => {
          setSelectedComandaId(comandaId);
          setActiveTab("comandas");
        }}
        onToast={showToast}
      />
    </div>
  );
}
