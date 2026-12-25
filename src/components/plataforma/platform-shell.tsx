"use client";

import {
  BadgePercent,
  Building2,
  FolderOpen,
  Handshake,
  Headphones,
  Palette,
  PieChart,
  Plug,
  Shield,
  SlidersHorizontal,
  Truck,
  Wallet,
} from "lucide-react";
import { SupportCallOverlay } from "@/components/suporte/call-overlay";
import { SupportLiveProvider, useSupportLive } from "@/components/suporte/live-context";
import { ConfirmProvider } from "@/components/confirm-dialog";
import { SidebarLayout, useSidebarCollapsed, type SidebarNavItem } from "@/components/sidebar-layout";

const NAV: SidebarNavItem[] = [
  { href: "/plataforma", label: "Contas", icon: Building2, exact: true },
  { href: "/plataforma/fornecedores", label: "Fornecedores", icon: Truck },
  { href: "/plataforma/usuarios", label: "Usuários", icon: Shield },
  { href: "/plataforma/planos", label: "Planos", icon: BadgePercent },
  { href: "/plataforma/parceiros", label: "Parceiros", icon: Handshake },
  { href: "/plataforma/materiais", label: "Drive de Marketing", icon: FolderOpen },
  { href: "/plataforma/comissoes", label: "Comissões", icon: Wallet },
  { href: "/plataforma/canais", label: "Canais", icon: PieChart },
  { href: "/plataforma/modulos", label: "Módulos", icon: SlidersHorizontal },
  { href: "/plataforma/integracoes", label: "Integrações", icon: Plug },
  { href: "/plataforma/aparencia", label: "Aparência e SEO", icon: Palette },
  { href: "/plataforma/suporte", label: "Suporte", icon: Headphones },
];

function NavBadge({ href }: { href: string }) {
  const { state } = useSupportLive();
  const collapsed = useSidebarCollapsed();
  if (href !== "/plataforma/suporte") return null;
  const ringing = state?.ringingCalls.filter((call) => call.startedById !== state.me.id).length ?? 0;
  const unread = state?.unread ?? 0;
  if (!ringing && !unread) return null;
  if (collapsed) {
    return (
      <>
        <span className="ml-auto rounded-full bg-white/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold leading-none tabular-nums md:hidden">
          {ringing ? "ao vivo" : unread}
        </span>
        <span className="absolute -top-1 -right-1 hidden h-[18px] min-w-[18px] items-center justify-center rounded-full bg-amber-400 px-1 font-mono text-[10px] font-bold leading-none tabular-nums text-amber-950 ring-2 ring-[#090e1a] md:flex">
          {ringing ? "!" : unread > 9 ? "9+" : unread}
        </span>
      </>
    );
  }
  return (
    <span className="ml-auto rounded-full bg-white/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold leading-none tabular-nums">
      {ringing ? "ao vivo" : unread}
    </span>
  );
}

export function PlatformShell({ children, userName }: { children: React.ReactNode; userName: string }) {
  return (
    <ConfirmProvider>
      <SupportLiveProvider>
        <SidebarLayout
          plan="Plataforma"
          title="Revenda e contas"
          userName={userName}
          items={NAV}
          badge={(href) => <NavBadge href={href} />}
        >
          {children}
        </SidebarLayout>
        <SupportCallOverlay />
      </SupportLiveProvider>
    </ConfirmProvider>
  );
}
