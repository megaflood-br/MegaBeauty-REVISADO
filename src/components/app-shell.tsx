"use client";

import {
  CalendarDays,
  ClipboardList,
  Headphones,
  LayoutDashboard,
  ListChecks,
  Users,
  UserRoundCheck,
  UserCog,
  Scissors,
  Boxes,
  Truck,
  Percent,
  Wallet,
  ReceiptText,
  Landmark,
  Sparkles,
  Settings,
  Target,
  FileText,
  Tag,
  Bell,
  Megaphone,
  FolderOpen,
  MessageCircle,
  Bot,
  Shield,
  Package,
  Star,
} from "lucide-react";
import Link from "next/link";
import { stopImpersonation } from "@/app/actions/platform";
import { SupportCallOverlay } from "@/components/suporte/call-overlay";
import { SupportLiveProvider, useSupportLive } from "@/components/suporte/live-context";
import { ConfirmProvider } from "@/components/confirm-dialog";
import {
  SidebarLayout,
  useSidebarCollapsed,
  useSidebarSurface,
  type SidebarNavItem,
} from "@/components/sidebar-layout";
import {
  OnboardingProvider,
  SidebarTourTrigger,
  useOnboarding,
} from "@/components/onboarding/onboarding-provider";
import type { OnboardingState } from "@/lib/onboarding";
import { cn } from "@/lib/utils";

const NAV: SidebarNavItem[] = [
  { href: "/dashboard", label: "Painel", icon: LayoutDashboard },
  { href: "/ia", label: "Assistente IA", icon: Sparkles },
  { href: "/atendimento", label: "Atendimento", icon: MessageCircle },
  { href: "/recepcionista", label: "Recepcionista", icon: Bot },
  { href: "/agenda", label: "Agenda", icon: CalendarDays },
  { href: "/comandas", label: "Comandas", icon: ReceiptText },
  { href: "/pacotes", label: "Pacotes", icon: Package },
  { href: "/clientes", label: "Clientes", icon: Users },
  { href: "/avaliacoes", label: "Avaliações", icon: Star },
  { href: "/anamneses", label: "Anamnese", icon: ClipboardList },
  { href: "/documentacao", label: "Documentação", icon: FolderOpen },
  { href: "/checklists", label: "Checklists", icon: ListChecks },
  { href: "/equipe", label: "Equipe", icon: UserRoundCheck },
  { href: "/usuarios", label: "Usuários", icon: UserCog },
  { href: "/permissoes", label: "Permissões", icon: Shield },
  { href: "/metas", label: "Metas", icon: Target },
  { href: "/comissoes", label: "Comissões", icon: Percent },
  { href: "/financeiro", label: "Financeiro", icon: Wallet },
  { href: "/notas", label: "Notas fiscais", icon: FileText },
  { href: "/estoque", label: "Estoque", icon: Boxes },
  { href: "/servicos", label: "Serviços", icon: Scissors },
  { href: "/promocoes", label: "Promoções", icon: Tag },
  { href: "/fornecedores", label: "Fornecedores", icon: Truck },
  { href: "/marketing", label: "Marketing", icon: Megaphone },
  { href: "/cadastros", label: "Cadastros", icon: Landmark },
  { href: "/suporte", label: "Suporte", icon: Headphones },
  { href: "/configuracoes", label: "Configurações", icon: Settings },
];

function NoticeBell({ count }: { count: number }) {
  const surface = useSidebarSurface();
  const isLight = surface === "light";

  return (
    <Link
      href="/avisos"
      title={count ? `${count} avisos` : "Avisos"}
      aria-label={count ? `${count} avisos` : "Avisos"}
      className={cn(
        "relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-wine",
        isLight
          ? "border-line bg-paper text-ink shadow-2xs hover:bg-sand"
          : "border-white/[0.08] bg-white/[0.045] text-slate-200 hover:border-white/15 hover:bg-white/[0.11] hover:text-white",
      )}
    >
      <Bell size={17} strokeWidth={1.75} />
      {count > 0 ? (
        <span
          className={cn(
            "absolute -top-1 -right-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-amber-400 px-1 font-mono text-[10px] font-bold leading-none tabular-nums text-amber-950 ring-2",
            isLight ? "ring-cream" : "ring-[#0b1120]",
          )}
        >
          {count > 9 ? "9+" : count}
        </span>
      ) : null}
    </Link>
  );
}

function NavBadges({ href }: { href: string }) {
  const { state } = useSupportLive();
  const collapsed = useSidebarCollapsed();
  if (href !== "/suporte") return null;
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

function AppShellLayout({
  children,
  salon,
  userName,
  plan,
  impersonatorName,
  noticeCount,
  items,
}: {
  children: React.ReactNode;
  salon: string;
  userName: string;
  plan: string;
  impersonatorName?: string | null;
  noticeCount: number;
  items: SidebarNavItem[];
}) {
  const onboarding = useOnboarding();
  return (
    <SidebarLayout
      plan={plan}
      title={salon}
      userName={userName}
      items={items}
      badge={(href) => <NavBadges href={href} />}
      headerAction={<NoticeBell count={noticeCount} />}
      footerAction={<SidebarTourTrigger />}
      highlightedHref={onboarding?.highlightedHref ?? null}
      banner={
        impersonatorName ? (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-950">
            <span>
              Você entrou como suporte no salão <strong>{salon}</strong> ({impersonatorName}).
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

export function AppShell({
  children,
  salon,
  userName,
  plan,
  impersonatorName,
  noticeCount = 0,
  allowedHrefs,
  onboarding,
}: {
  children: React.ReactNode;
  salon: string;
  userName: string;
  plan: string;
  impersonatorName?: string | null;
  noticeCount?: number;
  allowedHrefs?: string[] | null;
  onboarding?: OnboardingState | null;
}) {
  const items = allowedHrefs ? NAV.filter((item) => allowedHrefs.includes(item.href)) : NAV;
  const content = (
    <>
      <AppShellLayout
        plan={plan}
        salon={salon}
        userName={userName}
        impersonatorName={impersonatorName}
        noticeCount={noticeCount}
        items={items}
      >
        {children}
      </AppShellLayout>
      <SupportCallOverlay />
    </>
  );

  return (
    <ConfirmProvider>
      <SupportLiveProvider>
        {onboarding ? <OnboardingProvider state={onboarding}>{content}</OnboardingProvider> : content}
      </SupportLiveProvider>
    </ConfirmProvider>
  );
}
