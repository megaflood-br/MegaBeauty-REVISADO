"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Bot, Power, SlidersHorizontal, Users, X } from "lucide-react";
import { Button, Field, Input, Select, Textarea } from "@/components/ui";
import { savePlatformPlan } from "@/app/actions/plans";
import { formatBRL } from "@/lib/money";
import { PLAN_INTERVALS, PLAN_INTERVAL_LABEL } from "@/lib/plan-format";
import {
  PLAN_CONFIGURABLE_MODULES,
  countEnabledPlanModules,
  defaultPlatformModules,
  serializePlanModules,
  type PlatformModuleKey,
  type PlatformModulesConfig,
} from "@/lib/platform-modules";
import { cn } from "@/lib/utils";
import type { PlatformPlanRow } from "@/components/plataforma/plan-types";

export function PlanDrawer({
  open,
  plan,
  globalModules,
  onClose,
}: {
  open: boolean;
  plan: PlatformPlanRow | null;
  globalModules?: PlatformModulesConfig;
  onClose: () => void;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [planModules, setPlanModules] = useState<PlatformModulesConfig>(() =>
    plan ? { ...defaultPlatformModules(), ...plan.modules } : defaultPlatformModules(),
  );
  if (!open) return null;

  const summary = countEnabledPlanModules(planModules);

  function toggleModule(key: PlatformModuleKey) {
    setPlanModules((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  function setAllPlanModules(enabled: boolean) {
    setPlanModules((prev) => {
      const next = { ...prev };
      for (const mod of PLAN_CONFIGURABLE_MODULES) {
        next[mod.key] = enabled;
      }
      return next;
    });
  }

  async function submit(formData: FormData) {
    setError(null);
    setPending(true);
    if (plan?.id) formData.set("id", plan.id);
    formData.set("modulesJson", serializePlanModules(planModules));
    try {
      const result = await savePlatformPlan(formData);
      if (result && "error" in result && result.error) {
        setError(result.error);
        return;
      }
      onClose();
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button type="button" className="absolute inset-0 bg-slate-900/40" aria-label="Fechar" onClick={onClose} />
      <aside className="relative flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl">
        <header className="flex items-center justify-between border-b border-line px-5 py-4">
          <div>
            <h2 className="text-lg font-semibold">{plan ? "Editar plano" : "Novo plano"}</h2>
            <p className="text-sm text-ink-soft">Configure preço, itens exibidos e quais módulos ficam ativos neste pacote.</p>
          </div>
          <button type="button" className="rounded-lg p-1.5 text-ink-soft hover:bg-sand" onClick={onClose} aria-label="Fechar">
            <X size={18} />
          </button>
        </header>
        <form action={submit} className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
            <Field label="Nome" required>
              <Input name="name" required defaultValue={plan?.name ?? ""} placeholder="Ex.: Profissional" />
            </Field>
            {!plan ? (
              <Field label="Slug">
                <Input name="slug" placeholder="profissional" />
              </Field>
            ) : (
              <p className="text-sm text-ink-soft">
                Identificador: <code>{plan.slug}</code>
              </p>
            )}
            <Field label="Descrição">
              <Textarea name="description" defaultValue={plan?.description ?? ""} placeholder="O que este plano inclui." />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Preço" required>
                <Input name="price" defaultValue={plan ? formatBRL(plan.priceCents) : ""} placeholder="R$ 199,00" />
              </Field>
              <Field label="Cobrança">
                <Select name="interval" defaultValue={plan?.interval ?? "monthly"}>
                  {PLAN_INTERVALS.map((key) => (
                    <option key={key} value={key}>
                      {PLAN_INTERVAL_LABEL[key]}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
            <Field label="Dias de trial">
              <Input name="trialDays" type="number" min={0} defaultValue={plan?.trialDays ?? 14} />
            </Field>

            <section className="space-y-3 rounded-2xl border border-line bg-slate-50/70 p-4">
              <div>
                <div className="text-sm font-semibold text-ink">Limites e franquia do plano</div>
                <p className="text-xs text-ink-soft">
                  Deixe em branco para manter ilimitado. Os limites passam a valer imediatamente para todas as contas neste plano.
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Limite de profissionais ativos">
                  <div className="relative">
                    <Users
                      size={15}
                      className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-soft"
                    />
                    <Input
                      name="maxProfessionals"
                      type="number"
                      min={1}
                      max={500}
                      step={1}
                      className="pl-9 font-mono tabular-nums"
                      defaultValue={plan?.maxProfessionals ?? ""}
                      placeholder="Ilimitado"
                    />
                  </div>
                  <p className="mt-1 text-[11px] text-ink-soft">
                    Ex.: 3, 5 ou 10. Conta apenas profissionais ativos na equipe.
                  </p>
                </Field>

                <Field label="Franquia mensal de mensagens IA">
                  <div className="relative">
                    <Bot
                      size={15}
                      className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-soft"
                    />
                    <Input
                      name="monthlyAiMessagesLimit"
                      type="number"
                      min={0}
                      max={100000}
                      step={1}
                      className="pl-9 font-mono tabular-nums"
                      defaultValue={plan?.monthlyAiMessagesLimit ?? ""}
                      placeholder="Ilimitado"
                    />
                  </div>
                  <p className="mt-1 text-[11px] text-ink-soft">
                    Ex.: 150 ou 500 por mês. Use 0 para bloquear a IA neste plano.
                  </p>
                </Field>
              </div>
            </section>

            <Field label="Itens inclusos (exibidos na vitrine, um por linha)">
              <Textarea
                name="features"
                defaultValue={plan?.features.join("\n") ?? ""}
                placeholder={"Agenda e clientes\nComandas e caixa"}
              />
            </Field>

            <section className="space-y-3 rounded-2xl border border-line bg-slate-50/70 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                    <SlidersHorizontal size={15} className="text-blue-600" />
                    Módulos ativos neste plano
                  </div>
                  <p className="text-xs text-ink-soft">
                    Escolha quais módulos os salões deste plano terão acesso ({summary.enabled} de {summary.total} ativos).
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setAllPlanModules(true)}
                    className="rounded-lg border border-line bg-white px-2.5 py-1 text-xs font-medium text-ink hover:bg-slate-50"
                  >
                    Ativar todos
                  </button>
                  <button
                    type="button"
                    onClick={() => setAllPlanModules(false)}
                    className="rounded-lg border border-line bg-white px-2.5 py-1 text-xs font-medium text-ink-soft hover:bg-slate-50"
                  >
                    Desativar todos
                  </button>
                </div>
              </div>

              <div className="grid gap-2 sm:grid-cols-2">
                {PLAN_CONFIGURABLE_MODULES.map((mod) => {
                  const enabled = planModules[mod.key] !== false;
                  const globallyOff = globalModules ? globalModules[mod.key] === false : false;
                  const blockedByMarketing =
                    !planModules.marketing &&
                    (mod.key === "aiMarketingStudio" ||
                      mod.key === "instagramPublish" ||
                      mod.key === "marketingPlanner");

                  return (
                    <button
                      key={mod.key}
                      type="button"
                      role="switch"
                      aria-checked={enabled}
                      onClick={() => toggleModule(mod.key)}
                      className={cn(
                        "flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5 text-left transition",
                        enabled
                          ? "border-blue-200 bg-white shadow-2xs hover:border-blue-300"
                          : "border-slate-200 bg-slate-100/70 text-slate-500 hover:bg-slate-100",
                      )}
                    >
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium text-ink">{mod.label}</div>
                        <div className="truncate text-[11px] text-ink-soft">{mod.areaHint}</div>
                        {globallyOff ? (
                          <div className="mt-0.5 text-[10px] font-medium text-amber-700">
                            Desativado no Admin geral
                          </div>
                        ) : blockedByMarketing ? (
                          <div className="mt-0.5 text-[10px] font-medium text-slate-500">
                            Requer módulo Marketing ativo
                          </div>
                        ) : null}
                      </div>
                      <span
                        className={cn(
                          "relative inline-flex h-6 w-10 shrink-0 items-center rounded-full transition-colors",
                          enabled ? "bg-emerald-600" : "bg-slate-300",
                        )}
                      >
                        <span
                          className={cn(
                            "inline-flex h-4 w-4 items-center justify-center rounded-full bg-white shadow transition-transform",
                            enabled ? "translate-x-5" : "translate-x-1",
                          )}
                        >
                          <Power size={9} className={enabled ? "text-emerald-600" : "text-slate-400"} />
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            <div className="space-y-2 pt-1">
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="highlighted" value="1" defaultChecked={plan?.highlighted} />
                Destacar como mais popular
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="isDefault" value="1" defaultChecked={plan?.isDefault} />
                Plano padrão do cadastro self-serve
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input type="hidden" name="active" value="0" />
                <input type="checkbox" name="active" value="1" defaultChecked={plan?.active ?? true} />
                Plano ativo para novas contas
              </label>
            </div>
            {error ? <p className="text-sm text-red-600">{error}</p> : null}
          </div>
          <footer className="flex justify-end gap-2 border-t border-line px-5 py-4">
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? "Salvando..." : "Salvar plano"}
            </Button>
          </footer>
        </form>
      </aside>
    </div>
  );
}
