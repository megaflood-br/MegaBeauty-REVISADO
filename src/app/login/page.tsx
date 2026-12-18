"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import Link from "next/link";
import { AlertCircle, ArrowRight, Eye, EyeOff, Loader2 } from "lucide-react";
import loginSalonBg from "@/assets/images/login_salon_scene_1797553481400.jpg";
import { loginAction } from "@/app/actions/auth";
import { BrandMark } from "@/components/brand-mark";
import { useBrand } from "@/components/branding-provider";
import { Button, Field, Input } from "@/components/ui";

const LOGIN_HIGHLIGHTS = [
  {
    title: "Agenda inteligente",
    description: "Horários por profissional e agendamento online 24h.",
  },
  {
    title: "Comandas e caixa",
    description: "Comissão automática, estoque e financeiro integrados.",
  },
  {
    title: "WhatsApp do salão",
    description: "Confirmações, lembretes e retorno no mesmo lugar.",
  },
] as const;

function SubmitLoginButton() {
  const { pending } = useFormStatus();
  return (
    <Button
      type="submit"
      disabled={pending}
      className="h-11 w-full justify-center gap-2 rounded-xl text-[15px] font-medium shadow-[0_10px_24px_-12px_color-mix(in_srgb,var(--wine)_70%,transparent)]"
    >
      {pending ? (
        <>
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          Entrando...
        </>
      ) : (
        <>
          Acessar painel
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </>
      )}
    </Button>
  );
}

export default function LoginPage() {
  const [error, setError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const { name } = useBrand();

  return (
    <main className="grid min-h-dvh bg-cream lg:grid-cols-[1.12fr_0.88fr]">
      <section className="relative hidden overflow-hidden border-r border-white/10 bg-[#060913] p-12 text-white lg:flex lg:flex-col lg:justify-between xl:p-16">
        <img
          src={loginSalonBg.src}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full scale-[1.03] object-cover object-center opacity-[0.26]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#060913]/92 via-[#060913]/72 to-[#060913]/96"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_16%_84%,color-mix(in_srgb,var(--wine)_24%,transparent),transparent_56%)]"
        />

        <div className="relative z-10">
          <BrandMark onDark imgClassName="h-12 w-auto max-w-[16rem] object-contain object-left xl:h-14" />
        </div>

        <div className="relative z-10 my-auto max-w-xl py-12">
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-white/60">
            Gestão para salões e clínicas
          </p>
          <h1 className="mt-4 font-display text-4xl font-semibold leading-[1.08] tracking-[-0.03em] text-balance text-white xl:text-[3.1rem]">
            O sistema do seu salão, do horário ao caixa.
          </h1>
          <p className="mt-5 max-w-lg text-[15px] leading-relaxed text-slate-300/90">
            Agenda, comandas, comissões, estoque e WhatsApp integrados — feito para a rotina real da recepção e da gestão, sem planilhas paralelas.
          </p>

          <dl className="mt-10 grid grid-cols-3 gap-6 border-t border-white/12 pt-7">
            {LOGIN_HIGHLIGHTS.map((item) => (
              <div key={item.title}>
                <dt className="text-sm font-medium text-white">{item.title}</dt>
                <dd className="mt-1.5 text-xs leading-relaxed text-slate-300/80">{item.description}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="relative z-10 flex items-center justify-between gap-4 border-t border-white/10 pt-5 text-sm text-slate-300/80">
          <p>Ainda não é cliente? Abra sua conta no {name} e comece hoje.</p>
          <Link
            href="/cadastro"
            className="inline-flex shrink-0 items-center gap-1.5 font-medium text-white transition-opacity hover:opacity-80"
          >
            Criar conta
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </section>

      <section className="flex min-h-dvh flex-col bg-cream lg:min-h-0 lg:items-center lg:justify-center lg:p-10 xl:p-14">
        <header className="relative overflow-hidden bg-[#060913] px-6 pb-7 pt-[max(2rem,env(safe-area-inset-top))] text-white lg:hidden">
          <img
            src={loginSalonBg.src}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-[0.26]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#060913]/85 via-[#060913]/75 to-[#060913]/95"
          />
          <div className="relative z-10">
            <BrandMark onDark imgClassName="h-10 w-auto max-w-[13rem] object-contain object-left" />
            <p className="mt-3 max-w-xs text-sm text-slate-300/90">
              Agenda, caixa, comissões e WhatsApp do seu salão em um só lugar.
            </p>
          </div>
        </header>

        <div className="flex flex-1 items-center justify-center px-5 py-8 sm:px-6 lg:w-full lg:flex-none lg:p-0">
          <div className="w-full max-w-[420px] rounded-2xl bg-paper p-7 shadow-[0_24px_64px_-28px_rgba(15,23,42,0.18)] ring-1 ring-line sm:p-9">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-ink-soft">
                Acesso ao painel
              </p>
              <h2 className="mt-2 font-display text-3xl font-semibold tracking-[-0.02em] text-ink">
                Entrar no {name}
              </h2>
              <p className="mt-1.5 text-sm text-ink-soft">
                Informe seu e-mail e senha para abrir a gestão do salão.
              </p>
            </div>

            <form
              className="mt-7 space-y-4"
              action={async (formData) => {
                setError(null);
                const result = await loginAction(formData);
                if (result?.error) setError(result.error);
              }}
            >
              <Field label="E-mail">
                <Input
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="voce@seusalao.com.br"
                  className="h-11 rounded-xl px-3.5"
                  required
                />
              </Field>

              <Field label="Senha">
                <div className="relative">
                  <Input
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    placeholder="Sua senha"
                    className="h-11 rounded-xl pl-3.5 pr-11"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                    className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-ink-soft transition-colors hover:bg-cream hover:text-ink"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </Field>

              {error ? (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl border border-warn/25 bg-warn/8 px-3.5 py-2.5 text-sm text-warn"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              ) : null}

              <div className="pt-1">
                <SubmitLoginButton />
              </div>
            </form>

            <div className="mt-6 border-t border-line pt-5 text-sm text-ink-soft">
              Novo salão?{" "}
              <Link href="/cadastro" className="font-semibold text-wine underline-offset-4 hover:underline">
                Criar conta
              </Link>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
