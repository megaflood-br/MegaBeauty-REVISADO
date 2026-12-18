import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import heroSalonImg from "@/assets/images/landing_hero_salon_1797558378849.jpg";
import receptionFlowImg from "@/assets/images/landing_reception_flow_1797558378658.jpg";
import ctaAmbianceImg from "@/assets/images/landing_cta_ambiance_1797558380480.jpg";
import { BrandMark } from "@/components/brand-mark";
import { LandingModuleExplorer, LandingRoiSimulator } from "@/components/parceiro/landing-interactive";
import { SYSTEM_BRAND_NAME } from "@/lib/branding";
import { LANDING_AUDIENCES, LANDING_STEPS } from "@/lib/landing-catalog";
import type { LandingPlanCard, PartnerLandingPage } from "@/lib/partner-landing";

const HERO_METRICS = [
  { value: "-42%", label: "menos faltas com lembrete automático no WhatsApp" },
  { value: "24h", label: "agendamento online direto pelo link do salão" },
  { value: "3 min", label: "para fechar comanda, comissão e baixa de estoque" },
  { value: "100%", label: "da operação em um só painel, sem planilhas" },
] as const;

const HERO_DAY_PREVIEW = [
  { time: "09:00", pro: "Camila", service: "Coloração + Escova", state: "Confirmado" },
  { time: "10:30", pro: "Rafaela", service: "Limpeza de Pele", state: "Lembrete 24h" },
  { time: "11:15", pro: "Bruno", service: "Corte + Barba", state: "Online 24h" },
] as const;

const SALON_STORIES = [
  {
    quote:
      "Antes a recepção perdia a manhã inteira respondendo horário no celular pessoal e fechávamos comissão no domingo. No primeiro mês cortamos as faltas pela metade e toda comanda já fecha com estoque certo.",
    author: "Camila Nogueira",
    role: "Fundadora · Studio Nogueira Hair, São Paulo",
    outcome: "+31% ocupação de terça a quinta em 60 dias",
  },
  {
    quote:
      "Colocamos o link de agendamento na bio do Instagram e quase metade dos cortes já entram fora do horário comercial. O caixa bate no centavo no fim do expediente.",
    author: "Rafael Mendes",
    role: "Sócio-diretor · Barbearia Alvorada, Curitiba",
    outcome: "46% dos agendamentos feitos fora do expediente",
  },
  {
    quote:
      "Anamnese assinada com a nossa marca, pacote controlado automaticamente e campanha de retorno no WhatsApp fizeram clientes antigas voltarem sem depender de anúncio pago.",
    author: "Beatriz Alencar",
    role: "Gestora · Clínica Alencar Estética, Belo Horizonte",
    outcome: "18 retornos extras/mês via lembrete de prazo",
  },
] as const;

function signupHref(slug: string) {
  return slug ? `/cadastro?ref=${encodeURIComponent(slug)}` : "/cadastro";
}

function loginHref(slug: string) {
  return slug ? `/login?ref=${encodeURIComponent(slug)}` : "/login";
}

export function PartnerLandingView({
  landing,
  plans = [],
}: {
  landing: PartnerLandingPage;
  plans?: LandingPlanCard[];
}) {
  const signup = signupHref(landing.slug);
  const login = loginHref(landing.slug);
  const brand = landing.name || SYSTEM_BRAND_NAME;

  return (
    <main className="min-h-dvh bg-cream text-ink">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#060913]/92 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-4 py-3 sm:px-6 sm:py-3.5 pt-[max(0.75rem,env(safe-area-inset-top))]">
          <Link href="/" className="shrink-0" aria-label={brand}>
            <BrandMark onDark imgClassName="h-9 w-auto max-w-[12.5rem] object-contain object-left sm:h-10 sm:max-w-[14rem]" />
          </Link>

          <nav className="hidden items-center gap-7 text-sm font-medium text-slate-300 md:flex">
            <a href="#funcionalidades" className="whitespace-nowrap shrink-0 transition-colors hover:text-white">
              Recursos
            </a>
            <a href="#simulador" className="whitespace-nowrap shrink-0 transition-colors hover:text-white">
              Simulador
            </a>
            <a href="#como-funciona" className="whitespace-nowrap shrink-0 transition-colors hover:text-white">
              Como funciona
            </a>
            {plans.length ? (
              <a href="#planos" className="whitespace-nowrap shrink-0 transition-colors hover:text-white">
                Planos
              </a>
            ) : null}
          </nav>

          <div className="shrink-0">
            <Link
              href={signup}
              className="inline-flex items-center gap-1.5 rounded-xl bg-wine px-4 py-2 text-sm font-semibold text-white whitespace-nowrap shrink-0 transition-colors hover:bg-wine-deep"
            >
              {landing.cta}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </header>

      <section className="relative overflow-hidden bg-[#060913] text-white">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_68%_55%_at_14%_12%,color-mix(in_srgb,var(--wine)_24%,transparent),transparent_64%)]"
        />

        <div className="relative z-10 mx-auto grid max-w-6xl items-stretch gap-10 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-[1.05fr_0.95fr] lg:py-20 xl:gap-14">
          <div className="flex flex-col justify-center">
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-white/65">
              {landing.kicker}
            </p>
            <h1 className="mt-4 font-display text-[clamp(2.3rem,4.3vw,3.85rem)] font-bold leading-[1.05] tracking-[-0.035em] text-balance text-white">
              {landing.headline}
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg">
              {landing.text}
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Link
                href={signup}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-wine px-6 text-sm font-semibold text-white whitespace-nowrap transition-colors hover:bg-wine-deep"
              >
                {landing.cta}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href={login}
                className="inline-flex h-12 items-center justify-center rounded-xl border border-white/18 bg-white/[0.04] px-6 text-sm font-medium text-white whitespace-nowrap transition-colors hover:bg-white/[0.09]"
              >
                Já sou cliente
              </Link>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-400 sm:text-sm">
              <span>{LANDING_AUDIENCES.join(" · ")}</span>
              <span aria-hidden="true">·</span>
              <span>Comece em minutos, sem fidelidade</span>
            </div>
          </div>

          <div className="relative min-h-[340px] overflow-hidden rounded-2xl border border-white/12 bg-[#0d1324] lg:min-h-0">
            {landing.imageUrl ? (
              <img
                src={landing.imageUrl}
                alt={`Visão do sistema ${brand}`}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover object-center"
              />
            ) : (
              <>
                <img
                  src={heroSalonImg.src}
                  alt={`Ambiente moderno de salão de beleza gerenciado pelo ${brand}`}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover object-center"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#060913]/95 via-[#060913]/40 to-transparent"
                />
                <div className="absolute inset-x-0 bottom-0 p-5 sm:p-6">
                  <div className="flex items-baseline justify-between gap-3 border-b border-white/15 pb-3">
                    <p className="text-xs font-medium uppercase tracking-[0.16em] text-white/75">
                      Agenda do dia · {brand}
                    </p>
                    <p className="font-mono text-xs font-semibold tabular-nums text-white/90">
                      92% ocupada
                    </p>
                  </div>
                  <div className="mt-3 divide-y divide-white/10">
                    {HERO_DAY_PREVIEW.map((slot) => (
                      <div key={`${slot.time}-${slot.pro}`} className="flex items-center justify-between gap-3 py-2 text-xs sm:text-sm">
                        <div className="flex min-w-0 items-baseline gap-3">
                          <span className="font-mono font-semibold tabular-nums text-white">{slot.time}</span>
                          <span className="truncate text-white/90">
                            {slot.pro} · <span className="text-slate-300">{slot.service}</span>
                          </span>
                        </div>
                        <span className="shrink-0 text-xs font-medium text-emerald-300">{slot.state}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>

        <div className="relative z-10 border-t border-white/10 bg-white/[0.025]">
          <dl className="mx-auto grid max-w-6xl grid-cols-2 divide-y divide-white/10 px-4 sm:px-6 lg:grid-cols-4 lg:divide-x lg:divide-y-0">
            {HERO_METRICS.map((item) => (
              <div key={item.value} className="px-2 py-6 sm:px-6">
                <dt className="font-display text-2xl font-bold tabular-nums text-white sm:text-3xl">
                  {item.value}
                </dt>
                <dd className="mt-1.5 text-xs leading-relaxed text-slate-300/85 sm:text-sm">
                  {item.label}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {landing.features.length ? (
        <section className="mx-auto max-w-6xl px-4 pt-16 sm:px-6 sm:pt-24">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-wine">O que muda no dia a dia</p>
            <h2 className="mt-3 font-display text-3xl leading-[1.08] text-balance text-ink sm:text-4xl">
              Menos retrabalho na recepção. Mais horário preenchido na cadeira.
            </h2>
          </div>

          <div className="mt-10 grid items-stretch gap-5 lg:grid-cols-12">
            <div className="relative min-h-[280px] overflow-hidden rounded-2xl border border-line bg-slate-900 lg:col-span-5">
              <img
                src={receptionFlowImg.src}
                alt="Recepção organizada de salão com agenda digital"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover object-center"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#060913]/85 via-[#060913]/25 to-transparent"
              />
              <div className="absolute inset-x-0 bottom-0 p-6 text-white">
                <p className="text-xs font-medium uppercase tracking-[0.16em] text-white/75">
                  Rotina sem improviso
                </p>
                <p className="mt-1.5 font-display text-xl leading-snug text-balance">
                  Sua equipe foca na cliente enquanto o {brand} confirma horários, calcula comissões e avisa quando repor estoque.
                </p>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
              {landing.features.map((feature, index) => (
                <article
                  key={feature.title}
                  className="flex flex-col justify-between rounded-2xl border border-line bg-paper p-6 transition-colors hover:border-ink/25"
                >
                  <div>
                    <span className="font-mono text-xs font-semibold tabular-nums text-wine">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <h3 className="mt-3 font-display text-xl text-ink">{feature.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-ink-soft">{feature.text}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      <LandingModuleExplorer brand={brand} signupHref={signup} cta={landing.cta} />

      <LandingRoiSimulator brand={brand} signupHref={signup} cta={landing.cta} />

      <section id="como-funciona" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-16 sm:px-6 sm:py-24">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-wine">Comece hoje</p>
          <h2 className="mt-3 font-display text-3xl leading-[1.08] text-balance text-ink sm:text-4xl">
            Do cadastro ao primeiro atendimento em três passos.
          </h2>
        </div>

        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {LANDING_STEPS.map((step, index) => (
            <article key={step.title} className="rounded-2xl border border-line bg-paper p-6">
              <div className="font-mono text-xs font-semibold tabular-nums text-wine">
                Passo 0{index + 1}
              </div>
              <h3 className="mt-3 font-display text-xl text-ink">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-soft">{step.text}</p>
            </article>
          ))}
        </div>

        <div className="mt-16 border-t border-line pt-14">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-wine">Resultados na prática</p>
            <h3 className="mt-3 font-display text-2xl leading-[1.12] text-balance text-ink sm:text-3xl">
              Quem trocou o improviso por gestão organizada sente a diferença no primeiro mês.
            </h3>
          </div>

          <div className="mt-8 grid gap-5 lg:grid-cols-3">
            {SALON_STORIES.map((story) => (
              <figure key={story.author} className="flex flex-col justify-between rounded-2xl border border-line bg-paper p-6">
                <div>
                  <p className="text-xs font-semibold text-wine">{story.outcome}</p>
                  <blockquote className="mt-3 text-sm leading-relaxed text-ink">
                    “{story.quote}”
                  </blockquote>
                </div>
                <figcaption className="mt-6 border-t border-line pt-4">
                  <p className="text-sm font-semibold text-ink">{story.author}</p>
                  <p className="mt-0.5 text-xs text-ink-soft">{story.role}</p>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {plans.length ? (
        <section id="planos" className="border-t border-line bg-paper py-16 sm:py-24 scroll-mt-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-wine">Planos transparentes</p>
              <h2 className="mt-3 font-display text-3xl leading-[1.08] text-balance text-ink sm:text-4xl">
                Escolha o ritmo do seu salão.
              </h2>
              <p className="mt-3 text-base text-ink-soft">
                Comece no essencial e libere novos recursos conforme sua equipe cresce — sem migração complicada.
              </p>
            </div>

            <div className="mt-10 grid gap-5 md:grid-cols-3">
              {plans.map((plan) => (
                <article
                  key={plan.slug}
                  className={`flex flex-col justify-between rounded-2xl border p-6 sm:p-7 ${
                    plan.highlighted
                      ? "border-wine bg-[#060913] text-white shadow-[0_24px_56px_-28px_rgba(15,23,42,0.45)]"
                      : "border-line bg-cream text-ink"
                  }`}
                >
                  <div>
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="font-display text-2xl">{plan.name}</h3>
                      {plan.highlighted ? (
                        <span className="text-xs font-semibold uppercase tracking-[0.14em] text-wine">
                          Mais escolhido
                        </span>
                      ) : null}
                    </div>
                    <p className={`mt-1.5 text-sm ${plan.highlighted ? "text-slate-300" : "text-ink-soft"}`}>
                      {plan.description}
                    </p>
                    <div className="mt-5 font-display text-3xl font-bold tabular-nums">{plan.price}</div>
                    {plan.trialDays > 0 ? (
                      <p className={`mt-1 text-xs ${plan.highlighted ? "text-slate-400" : "text-ink-soft"}`}>
                        {plan.trialDays} dias para experimentar
                      </p>
                    ) : null}

                    <ul
                      className={`mt-6 space-y-2.5 border-t pt-5 text-sm ${
                        plan.highlighted ? "border-white/12 text-slate-200" : "border-line text-ink-soft"
                      }`}
                    >
                      {plan.features.map((feature) => (
                        <li key={feature} className="flex items-start gap-2.5">
                          <Check
                            className={`mt-0.5 h-4 w-4 shrink-0 ${plan.highlighted ? "text-wine" : "text-wine"}`}
                            aria-hidden="true"
                          />
                          <span>{feature}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <Link
                    href={signup}
                    className={`mt-8 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition-colors ${
                      plan.highlighted
                        ? "bg-wine text-white hover:bg-wine-deep"
                        : "border border-line bg-paper text-ink hover:border-ink/30"
                    }`}
                  >
                    {landing.cta}
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </article>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      <section className="relative overflow-hidden border-t border-white/10 bg-[#060913] text-white">
        <img
          src={ctaAmbianceImg.src}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-[0.30]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#060913]/95 via-[#060913]/82 to-[#060913]/90"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_82%_20%,color-mix(in_srgb,var(--wine)_26%,transparent),transparent_55%)]"
        />

        <div className="relative z-10 mx-auto flex max-w-6xl flex-col items-start justify-between gap-8 px-4 py-16 sm:px-6 sm:py-24 lg:flex-row lg:items-center">
          <div className="max-w-xl">
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-white/65">
              Sua operação em outro nível
            </p>
            <h2 className="mt-3 font-display text-3xl leading-[1.08] text-balance text-white sm:text-4xl">
              Pronto para lotar a agenda e sair da planilha?
            </h2>
            <p className="mt-3 text-base leading-relaxed text-slate-300">
              Abra sua conta no {brand} agora mesmo e organize horários, comandas, comissões e WhatsApp no mesmo lugar.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3.5">
            <Link
              href={signup}
              className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-wine px-6 text-sm font-semibold text-white whitespace-nowrap transition-colors hover:bg-wine-deep"
            >
              {landing.cta}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              href={login}
              className="inline-flex h-12 items-center justify-center rounded-xl border border-white/20 bg-white/[0.04] px-6 text-sm font-medium text-white whitespace-nowrap transition-colors hover:bg-white/[0.10]"
            >
              Já sou cliente
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-line bg-paper">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-7 text-sm text-ink-soft sm:px-6">
          <span className="font-display text-base font-semibold text-ink">{brand}</span>
          <div className="flex flex-wrap items-center gap-6">
            <a href="#funcionalidades" className="transition-colors hover:text-ink">
              Recursos
            </a>
            <a href="#simulador" className="transition-colors hover:text-ink">
              Simulador
            </a>
            <a href="#como-funciona" className="transition-colors hover:text-ink">
              Como funciona
            </a>
            {plans.length ? (
              <a href="#planos" className="transition-colors hover:text-ink">
                Planos
              </a>
            ) : null}
            <Link href={login} className="transition-colors hover:text-ink">
              Entrar
            </Link>
            <Link href={signup} className="font-semibold text-wine transition-opacity hover:opacity-80">
              {landing.cta}
            </Link>
          </div>
        </div>
      </footer>
    </main>
  );
}
