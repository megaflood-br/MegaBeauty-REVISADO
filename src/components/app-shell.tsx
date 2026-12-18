"use client";

import {
  CalendarDays,
  ClipboardList,
  Headphones,
  LayoutDashboard,
  ListChecks,
  Users,
  UserCog,
  Scissors,
  Boxes,
  Truck,
  Percent,
  Wallet,
  Receipt,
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
  Smartphone,
} from "lucide-react";
import Link from "next/link";
import { stopImpersonation } from "@/app/actions/platform";
import { SupportCallOverlay } from "@/components/suporte/call-overlay";
import { SupportLiveProvider, useSupportLive } from "@/components/suporte/live-context";
import { ConfirmProvider } from "@/components/confirm-dialog";
import { SidebarLayout, type SidebarNavItem } from "@/components/sidebar-layout";
import {
  OnboardingProvider,
  SidebarTourTrigger,
  useOnboarding,
} from "@/components/onboarding/onboarding-provider";
import type { OnboardingState } from "@/lib/onboarding";

const NAV: SidebarNavItem[] = [
  { href: "/dashboard", label: "Painel", icon: LayoutDashboard },
  { href: "/app", label: "App Celular", icon: Smartphone, mobileOnly: true },
  { href: "/ia", label: "Assistente IA", icon: Sparkles },
  { href: "/atendimento", label: "Atendimento", icon: MessageCircle },
  { href: "/recepcionista", label: "Recepcionista", icon: Bot },
  { href: "/agenda", label: "Agenda", icon: CalendarDays },
  { href: "/comandas", label: "Comandas", icon: Receipt },
  { href: "/pacotes", label: "Pacotes", icon: Package },
  { href: "/clientes", label: "Clientes", icon: Users },
  { href: "/anamneses", label: "Anamnese", icon: ClipboardList },
  { href: "/documentacao", label: "Documentação", icon: FolderOpen },
  { href: "/checklists", label: "Checklists", icon: ListChecks },
  { href: "/equipe", label: "Equipe", icon: Users },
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
  return (
    <Link
      href="/avisos"
      className="relative shrink-0 rounded-lg p-1.5 text-current hover:bg-black/10"
      aria-label={count ? `${count} avisos` : "Avisos"}
    >
      <Bell size={18} />
      {count > 0 ? (
        <span className="absolute -top-0.5 -right-0.5 min-w-4 rounded-full bg-amber-400 px-1 text-center text-[10px] font-semibold leading-4 text-amber-950">
          {count > 9 ? "9+" : count}
        </span>
      ) : null}
    </Link>
  );
}

function NavBadges({ href }: { href: string }) {
  const { state } = useSupportLive();
  if (href !== "/suporte") return null;
  const ringing = state?.ringingCalls.filter((call) => call.startedById !== state.me.id).length ?? 0;
  const unread = state?.unread ?? 0;
  if (!ringing && !unread) return null;
  return (
    <span className="ml-auto rounded-full bg-white/20 px-1.5 text-[10px] font-semibold">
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
