import { headers } from "next/headers";
import Link from "next/link";
import { Monitor, Smartphone } from "lucide-react";
import { requireTenant } from "@/lib/tenant";
import { loadEffectiveSalonModules } from "@/lib/platform-modules-server";
import { loadMobileBootstrapData } from "@/lib/mobile-api-server";
import { parseMobileModule, parseMobileTab } from "@/lib/mobile-app";
import { isMobilePhoneHeaders } from "@/lib/mobile-device";
import { MobileAppShell } from "@/components/mobile/mobile-app-shell";

export const dynamic = "force-dynamic";

export default async function MobileAppPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; date?: string; module?: string }>;
}) {
  const [{ session, tenant, access }, params, headerList] = await Promise.all([
    requireTenant(),
    searchParams,
    headers(),
  ]);
  const modules = await loadEffectiveSalonModules(tenant.plan);

  if (!modules.mobileApp) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-cream p-6 text-ink">
        <div className="w-full max-w-sm rounded-3xl border border-line bg-paper p-6 text-center shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-gold-soft/80 text-wine-deep">
            <Smartphone size={22} />
          </div>
          <h1 className="mt-4 text-lg font-bold text-ink">Aplicativo desativado</h1>
          <p className="mt-1.5 text-sm text-ink-soft">
            O módulo Aplicativo Celular está desativado pelo administrador da plataforma.
          </p>
          <Link
            href="/dashboard"
            className="mt-5 flex h-12 w-full items-center justify-center rounded-2xl bg-wine text-sm font-bold text-white"
          >
            Voltar ao painel Web
          </Link>
        </div>
      </div>
    );
  }

  if (!isMobilePhoneHeaders(headerList)) {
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

  const initialData = await loadMobileBootstrapData({
    session,
    tenant,
    access,
    modules,
    dateParam: params.date,
  });

  return (
    <MobileAppShell
      initialData={initialData}
      initialTab={parseMobileTab(params.tab)}
      initialModule={parseMobileModule(params.module)}
    />
  );
}
