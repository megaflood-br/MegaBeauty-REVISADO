"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
  type ComponentType,
  type ReactNode,
} from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, Menu, PanelLeftClose, PanelLeftOpen, X } from "lucide-react";
import { logoutAction } from "@/app/actions/auth";
import { BrandMark } from "@/components/brand-mark";
import { useBrand } from "@/components/branding-provider";
import { isMobilePhoneBrowser } from "@/lib/mobile-device";
import { cn } from "@/lib/utils";

export type SidebarNavItem = {
  href: string;
  label: string;
  icon: ComponentType<{ size?: number; strokeWidth?: number; className?: string }>;
  exact?: boolean;
  mobileOnly?: boolean;
};

const SIDEBAR_STORAGE_KEY = "floody.sidebar.collapsed.v1";
const SIDEBAR_EVENT = "floody-sidebar-collapsed-change";

const SidebarCollapsedContext = createContext(false);
const SidebarSurfaceContext = createContext<"dark" | "light">("dark");

export function useSidebarCollapsed() {
  return useContext(SidebarCollapsedContext);
}

export function useSidebarSurface() {
  return useContext(SidebarSurfaceContext);
}

function readCollapsedSnapshot(): boolean {
  try {
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function subscribeCollapsed(callback: () => void) {
  window.addEventListener(SIDEBAR_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(SIDEBAR_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

function writeCollapsed(next: boolean) {
  try {
    window.localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? "1" : "0");
  } catch {
    // Ignore storage quota / private mode errors
  }
  window.dispatchEvent(new Event(SIDEBAR_EVENT));
}

function subscribeResize(callback: () => void) {
  window.addEventListener("resize", callback);
  return () => window.removeEventListener("resize", callback);
}

function readIsPhoneSnapshot(): boolean {
  return isMobilePhoneBrowser();
}

function getInitials(value: string, maxChars = 2): string {
  const parts = value
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1 || maxChars === 1) {
    return parts[0].slice(0, maxChars).toUpperCase();
  }
  return `${parts[0][0] ?? ""}${parts[parts.length - 1][0] ?? ""}`.toUpperCase();
}

export function SidebarLayout({
  plan,
  title,
  userName,
  items,
  badge,
  banner,
  headerAction,
  footerAction,
  highlightedHref,
  children,
}: {
  plan: string;
  title: string;
  userName: string;
  items: SidebarNavItem[];
  badge?: (href: string) => ReactNode;
  banner?: ReactNode;
  headerAction?: ReactNode;
  footerAction?: ReactNode;
  highlightedHref?: string | null;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const brand = useBrand();
  const brandName = brand.name;
  const [openPathname, setOpenPathname] = useState<string | null>(null);
  const [hoveredTooltip, setHoveredTooltip] = useState<{ label: string; top: number } | null>(null);

  const isPhoneClient = useSyncExternalStore(subscribeResize, readIsPhoneSnapshot, () => false);
  const collapsed = useSyncExternalStore(subscribeCollapsed, readCollapsedSnapshot, () => false);

  const visibleItems = items.filter((item) => !item.mobileOnly || isPhoneClient);
  const open = openPathname === pathname;
  const setOpen = (next: boolean) => setOpenPathname(next ? pathname : null);
  const current = visibleItems.find((item) =>
    item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`),
  );

  const toggleCollapsed = () => {
    setHoveredTooltip(null);
    writeCollapsed(!collapsed);
  };

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpenPathname(null);
    }
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  useEffect(() => {
    if (!highlightedHref) return;
    const el = document.querySelector<HTMLElement>(`aside nav a[data-tour-href="${highlightedHref}"]`);
    const nav = el?.closest("nav");
    if (!el || !nav) return;
    const navRect = nav.getBoundingClientRect();
    const elRect = el.getBoundingClientRect();
    if (elRect.top < navRect.top || elRect.bottom > navRect.bottom) {
      const targetTop = nav.scrollTop + (elRect.top - navRect.top) - nav.clientHeight / 2 + elRect.height / 2;
      nav.scrollTo({ top: Math.max(0, targetTop), behavior: "smooth" });
    }
  }, [highlightedHref]);

  const workspaceInitial = getInitials(title || brandName, 1);
  const userInitials = getInitials(userName, 2);
  const brandInitial = getInitials(brandName, 1);

  return (
    <div className="fixed inset-0 flex overflow-clip bg-cream print:static print:h-auto print:overflow-visible">
      {open ? (
        <button
          type="button"
          className="fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-[2px] md:hidden"
          aria-label="Fechar menu"
          onClick={() => setOpen(false)}
        />
      ) : null}

      <SidebarCollapsedContext.Provider value={collapsed}>
        <SidebarSurfaceContext.Provider value="dark">
          <aside
            data-collapsed={collapsed ? "true" : "false"}
            className={cn(
              "fixed inset-y-0 left-0 z-50 flex w-[min(18rem,86vw)] shrink-0 flex-col border-r border-white/[0.08] bg-gradient-to-b from-[#0d1424] via-[#090e1a] to-[#070b14] text-white transition-[transform,width] duration-200 ease-out md:static md:z-20 md:h-full md:translate-x-0",
              collapsed ? "md:w-[76px]" : "md:w-[252px]",
              open ? "translate-x-0" : "-translate-x-full",
            )}
          >
            {/* Top header area */}
            <div
              className={cn(
                "shrink-0 border-b border-white/[0.07] pt-[max(1rem,env(safe-area-inset-top))] pb-3.5",
                collapsed ? "px-3.5 md:px-2.5" : "px-3.5",
              )}
            >
              {/* Expanded header (always shown on mobile drawer; hidden on md when collapsed) */}
              <div className={cn(collapsed && "md:hidden")}>
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0 flex-1 pl-0.5">
                    <BrandMark onDark imgClassName="h-7 w-auto max-w-[7.25rem] object-contain object-left" />
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {headerAction ? <div className="flex items-center">{headerAction}</div> : null}
                    <button
                      type="button"
                      onClick={toggleCollapsed}
                      title="Recolher menu"
                      aria-label="Recolher menu lateral"
                      aria-expanded={!collapsed}
                      className="hidden h-9 w-9 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.045] text-slate-300 transition-colors duration-150 hover:border-white/15 hover:bg-white/[0.11] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-wine md:inline-flex"
                    >
                      <PanelLeftClose size={17} strokeWidth={1.75} />
                    </button>
                    <button
                      type="button"
                      className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.045] text-slate-300 transition-colors duration-150 hover:bg-white/[0.11] hover:text-white md:hidden"
                      aria-label="Fechar menu"
                      onClick={() => setOpen(false)}
                    >
                      <X size={17} strokeWidth={1.75} />
                    </button>
                  </div>
                </div>

                <div className="mt-3 flex items-center gap-2.5 rounded-xl border border-white/[0.07] bg-white/[0.035] px-2.5 py-2">
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-wine/25 font-display text-xs font-bold text-white ring-1 ring-inset ring-wine/40">
                    {workspaceInitial}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[10px] font-semibold tracking-[0.12em] text-slate-400 uppercase leading-none">
                      {plan}
                    </div>
                    <div className="mt-1 truncate text-[13px] font-medium text-slate-100 leading-tight">
                      {title}
                    </div>
                  </div>
                </div>
              </div>

              {/* Collapsed desktop rail header */}
              {collapsed ? (
                <div className="hidden flex-col items-center gap-2 md:flex">
                  <button
                    type="button"
                    onClick={toggleCollapsed}
                    title={`${brandName} · ${title} (Expandir menu)`}
                    aria-label="Expandir menu lateral"
                    className="group flex h-10 w-10 items-center justify-center rounded-xl border border-white/12 bg-gradient-to-br from-wine/30 via-white/[0.08] to-white/[0.03] text-white shadow-inner transition-all duration-150 hover:border-white/25 hover:from-wine/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-wine"
                  >
                    {brand.faviconUrl ? (
                      <img
                        src={brand.faviconUrl}
                        alt={brandName}
                        className="h-6 w-6 rounded-md object-contain"
                      />
                    ) : (
                      <span className="font-display text-base font-bold tracking-tight">{brandInitial}</span>
                    )}
                  </button>

                  <div className="flex flex-col items-center gap-1.5">
                    <button
                      type="button"
                      onClick={toggleCollapsed}
                      title="Expandir menu"
                      aria-label="Expandir menu lateral"
                      aria-expanded={!collapsed}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.045] text-slate-300 transition-colors duration-150 hover:border-white/15 hover:bg-white/[0.11] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-wine"
                    >
                      <PanelLeftOpen size={17} strokeWidth={1.75} />
                    </button>
                    {headerAction ? <div className="flex items-center">{headerAction}</div> : null}
                  </div>
                </div>
              ) : null}
            </div>

            {/* Navigation list */}
            <nav
              aria-label="Navegação principal"
              onScroll={() => {
                if (hoveredTooltip) setHoveredTooltip(null);
              }}
              className={cn(
                "sidebar-scroll flex-1 overflow-y-auto py-3",
                collapsed ? "space-y-1 px-2.5 md:space-y-1.5 md:px-2" : "space-y-1 px-2.5",
              )}
            >
              {visibleItems.map((item) => {
                const active = item.exact
                  ? pathname === item.href
                  : pathname === item.href || pathname.startsWith(`${item.href}/`);
                const highlighted = Boolean(highlightedHref && highlightedHref === item.href);
                const Icon = item.icon;
                const itemBadge = badge?.(item.href);

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    data-tour-href={item.href}
                    title={collapsed ? item.label : undefined}
                    aria-label={collapsed ? item.label : undefined}
                    aria-current={active ? "page" : undefined}
                    onClick={() => setHoveredTooltip(null)}
                    onMouseEnter={(event) => {
                      if (!collapsed) return;
                      const rect = event.currentTarget.getBoundingClientRect();
                      setHoveredTooltip({ label: item.label, top: rect.top + rect.height / 2 });
                    }}
                    onMouseLeave={() => setHoveredTooltip(null)}
                    onFocus={(event) => {
                      if (!collapsed) return;
                      const rect = event.currentTarget.getBoundingClientRect();
                      setHoveredTooltip({ label: item.label, top: rect.top + rect.height / 2 });
                    }}
                    onBlur={() => setHoveredTooltip(null)}
                    className={cn(
                      "group relative flex items-center gap-2.5 rounded-xl px-2 py-1.5 text-[13.5px] font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-wine",
                      collapsed && "md:mx-auto md:h-10 md:w-10 md:justify-center md:gap-0 md:p-0",
                      item.mobileOnly && "md:hidden",
                      active
                        ? "bg-wine text-white shadow-[0_8px_20px_-8px_color-mix(in_srgb,var(--wine)_78%,transparent)] ring-1 ring-inset ring-white/20"
                        : highlighted
                          ? "bg-white/12 text-white ring-1 ring-rose"
                          : cn(
                              "text-slate-300 hover:bg-white/[0.06] hover:text-white",
                              collapsed && "md:bg-white/[0.03] md:ring-1 md:ring-inset md:ring-white/[0.05] md:hover:bg-white/[0.1] md:hover:ring-white/15",
                            ),
                    )}
                  >
                    <span
                      className={cn(
                        "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-all duration-150",
                        collapsed && "md:h-auto md:w-auto md:rounded-none md:bg-transparent md:shadow-none md:ring-0",
                        active
                          ? "bg-white/18 text-white"
                          : highlighted
                            ? "bg-white/15 text-white"
                            : "bg-white/[0.045] text-slate-400 ring-1 ring-inset ring-white/[0.05] group-hover:bg-white/[0.1] group-hover:text-white group-hover:ring-white/12",
                      )}
                    >
                      <Icon
                        size={collapsed ? 18 : 16}
                        strokeWidth={active ? 2.1 : 1.75}
                        className="shrink-0"
                      />
                    </span>

                    <span className={cn("min-w-0 flex-1 truncate", collapsed && "md:hidden")}>
                      {item.label}
                    </span>

                    {itemBadge ? (
                      <span className={cn("shrink-0", collapsed && "md:pointer-events-none")}>
                        {itemBadge}
                      </span>
                    ) : null}
                  </Link>
                );
              })}
            </nav>

            {footerAction}

            {/* Footer user block */}
            <form
              action={logoutAction}
              className={cn(
                "shrink-0 border-t border-white/[0.08] py-3 pb-[max(0.85rem,env(safe-area-inset-bottom))]",
                collapsed ? "px-3 md:px-2" : "px-3",
              )}
            >
              {/* Expanded footer */}
              <div className={cn("flex items-center justify-between gap-2 rounded-xl border border-white/[0.07] bg-white/[0.035] px-2.5 py-2", collapsed && "md:hidden")}>
                <div className="flex min-w-0 items-center gap-2.5">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/10 text-xs font-semibold text-slate-100 ring-1 ring-inset ring-white/12">
                    {userInitials}
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-[13px] font-medium text-slate-100">{userName}</div>
                  </div>
                </div>
                <button
                  type="submit"
                  title="Sair"
                  aria-label="Sair da conta"
                  className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-slate-400 transition-colors duration-150 hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-wine"
                >
                  <LogOut size={15} strokeWidth={1.75} />
                  <span>Sair</span>
                </button>
              </div>

              {/* Collapsed desktop footer */}
              {collapsed ? (
                <div className="hidden flex-col items-center gap-2 md:flex">
                  <div
                    title={userName}
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/[0.06] text-xs font-semibold text-slate-100"
                  >
                    {userInitials}
                  </div>
                  <button
                    type="submit"
                    title={`Sair (${userName})`}
                    aria-label="Sair da conta"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.04] text-slate-400 transition-colors duration-150 hover:border-white/15 hover:bg-white/[0.11] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-wine"
                  >
                    <LogOut size={16} strokeWidth={1.75} />
                  </button>
                </div>
              ) : null}
            </form>
          </aside>
        </SidebarSurfaceContext.Provider>
      </SidebarCollapsedContext.Provider>

      {/* Floating desktop tooltip for collapsed icon rail (unclipped by nav scroll) */}
      {collapsed && hoveredTooltip ? (
        <div
          role="tooltip"
          style={{ top: hoveredTooltip.top }}
          className="pointer-events-none fixed left-[84px] z-[60] hidden -translate-y-1/2 items-center rounded-lg border border-white/12 bg-slate-900/95 px-2.5 py-1.5 text-xs font-medium whitespace-nowrap text-white shadow-xl backdrop-blur-md md:flex"
        >
          {hoveredTooltip.label}
        </div>
      ) : null}

      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-clip">
        <header className="sticky top-0 z-30 flex shrink-0 items-center gap-3 border-b border-line bg-cream/95 px-4 py-2.5 pt-[max(0.65rem,env(safe-area-inset-top))] backdrop-blur md:hidden">
          <button
            type="button"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-line bg-paper text-ink shadow-2xs transition-colors hover:bg-sand"
            aria-label="Abrir menu"
            aria-expanded={open}
            onClick={() => setOpen(true)}
          >
            <Menu size={18} strokeWidth={1.85} />
          </button>
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-semibold text-ink">
              {pathname.startsWith("/avisos") ? "Avisos" : (current?.label ?? brandName)}
            </div>
            <div className="truncate text-xs text-ink-soft">{title}</div>
          </div>
          {headerAction ? (
            <SidebarSurfaceContext.Provider value="light">
              <div className="flex shrink-0 items-center">{headerAction}</div>
            </SidebarSurfaceContext.Provider>
          ) : null}
        </header>

        <main
          data-main-scroll="true"
          className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto p-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:p-6 lg:p-8 [&_h1]:text-2xl md:[&_h1]:text-3xl"
        >
          {banner ? <div className="shrink-0">{banner}</div> : null}
          {children}
        </main>
      </div>
    </div>
  );
}
