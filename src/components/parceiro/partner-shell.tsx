"use client";

import { FolderOpen, Handshake, Link2, Palette, LayoutDashboard, Megaphone, Users, Wallet } from "lucide-react";
import { stopImpersonation } from "@/app/actions/platform";
import { ConfirmProvider } from "@/components/confirm-dialog";
import { SidebarLayout, useSidebarSurface, type SidebarNavItem } from "@/components/sidebar-layout";
import {
  OnboardingProvider,
  SidebarTourTrigger,
  useOnboarding,
} from "@/components/onboarding/onboarding-provider";
import type { OnboardingState } from "@/lib/onboarding";
import { cn } from "@/lib/utils";

const NAV: SidebarNavItem[] = [
  { href: "/parceiro", label: "Painel", icon: LayoutDashboard, exact: true },
  { href: "/parceiro/links", label: "Meus links", icon: Link2 },
  { href: "/parceiro/materiais", label: "Materiais", icon: FolderOpen },
  { href: "/parceiro/aparencia", label: "Marca do sistema", icon: Palette },
  { href: "/parceiro/landing", label: "Landing page", icon: Megaphone },
  { href: "/parceiro/clientes", label: "Clientes", icon: Users },
  { href: "/parceiro/financeiro", label: "Financeiro", icon: Wallet },
];

function PartnerHeaderBadge() {
  const surface = useSidebarSurface();
  const isLight = surface === "light";
  return (
    <span
      title="Painel de Parceiro"
      className={cn(
        "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border",
        isLight
          ? "border-line bg-paper text-ink-soft shadow-2xs"
          : "border-white/[0.08] bg-white/[0.045] text-slate-300",
      )}
    >
      <Handshake size={17} strokeWidth={1.75} />
    </span>
  );
}

function PartnerShellLayout({
  children,
  brandName,
  userName,
  impersonatorName,
  marketingDriveEnabled = true,
}: {
  children: React.ReactNode;
  brandName: string;
  userName: string;
  impersonatorName?: string | null;
  marketingDriveEnabled?: boolean;
}) {
  const onboarding = useOnboarding();
  const items = marketingDriveEnabled ? NAV : NAV.filter((item) => item.href !== "/parceiro/materiais");
  return (
    <SidebarLayout
      plan="Parceiro"
      title={brandName}
      userName={userName}
      items={items}
      headerAction={<PartnerHeaderBadge />}
      footerAction={<SidebarTourTrigger />}
      highlightedHref={onboarding?.highlightedHref ?? null}
      banner={
        impersonatorName ? (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-950">
            <span>
              Você entrou como suporte no parceiro <strong>{brandName}</strong> ({impersonatorName}).
            </span>
            <form action={stopImpersonation}>
              <button type="submit" className="font-medium underline">
                Voltar à plataforma
              </button>
            </form>
          </div>
        ) : null
      }
    >
      {children}
    </SidebarLayout>
  );
}

export function PartnerShell({
  children,
  brandName,
  userName,
  impersonatorName,
  onboarding,
  marketingDriveEnabled = true,
}: {
  children: React.ReactNode;
  brandName: string;
  userName: string;
  impersonatorName?: string | null;
  onboarding?: OnboardingState | null;
  marketingDriveEnabled?: boolean;
}) {
  const content = (
    <PartnerShellLayout
      brandName={brandName}
      userName={userName}
      impersonatorName={impersonatorName}
      marketingDriveEnabled={marketingDriveEnabled}
    >
      {children}
    </PartnerShellLayout>
  );

  return (
    <ConfirmProvider>
      {onboarding ? <OnboardingProvider state={onboarding}>{content}</OnboardingProvider> : content}
    </ConfirmProvider>
  );
}
