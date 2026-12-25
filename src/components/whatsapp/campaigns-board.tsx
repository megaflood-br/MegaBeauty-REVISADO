"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bell,
  CalendarCheck,
  CalendarClock,
  CalendarPlus,
  CalendarX2,
  CheckCircle2,
  Coins,
  Gift,
  Heart,
  KeyRound,
  Link2,
  Megaphone,
  Package,
  PlayCircle,
  Receipt,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Star,
  UserRound,
  UserX,
} from "lucide-react";
import { Button, Field, Textarea } from "@/components/ui";
import { saveWhatsAppCampaign, sendCampaignTest, toggleWhatsAppCampaign } from "@/app/actions/whatsapp-campaigns";
import {
  CAMPAIGN_CATALOG,
  CAMPAIGN_SECTIONS,
  CAMPAIGN_VARIABLES,
  campaignByTrigger,
  campaignPreferredLine,
} from "@/lib/whatsapp-campaigns";
import { cn } from "@/lib/utils";

const ICONS = {
  gift: Gift,
  user: UserRound,
  userX: UserX,
  bell: Bell,
  heart: Heart,
  rotate: RotateCcw,
  calendar: CalendarCheck,
  calendarPlus: CalendarPlus,
  calendarClock: CalendarClock,
  calendarX: CalendarX2,
  playCircle: PlayCircle,
  checkCircle: CheckCircle2,
  sparkles: Sparkles,
  link: Link2,
  coins: Coins,
  package: Package,
  receipt: Receipt,
  star: Star,
  key: KeyRound,
} as const;

export type CampaignRow = { id: string; trigger: string; template: string; active: boolean };

export function CampaignsBoard({
  campaigns,
  canManage,
  connected,
  primaryConnected = connected,
  marketingConnected = false,
  marketingLineAllowed = true,
}: {
  campaigns: CampaignRow[];
  canManage: boolean;
  connected: boolean;
  primaryConnected?: boolean;
  marketingConnected?: boolean;
  marketingLineAllowed?: boolean;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState<CampaignRow | null>(null);
  const [optimisticActive, setOptimisticActive] = useState<Record<string, boolean>>({});
  const byTrigger = useMemo(() => new Map(campaigns.map((row) => [row.trigger, row])), [campaigns]);

  return (
    <div className="space-y-6">
      <div className={cn("grid gap-3", marketingLineAllowed ? "md:grid-cols-2" : "grid-cols-1")}>
        <div className="rounded-2xl border border-line bg-white p-4 text-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
              <ShieldCheck size={16} className="text-emerald-700" />
              WhatsApp Oficial (Número A){marketingLineAllowed ? " — Transacional" : ""}
            </span>
            <span
              className={cn(
                "rounded-full px-2 py-0.5 text-[11px] font-semibold",
                primaryConnected ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800",
              )}
            >
              {primaryConnected ? "Conectado" : "Desconectado"}
            </span>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-ink-soft">
            {marketingLineAllowed
              ? "Dispara sempre avisos de agendamento, confirmação, remarcação, cancelamento, lembrete, PIN, cashback, avaliação e cobranças — nunca afetado por pausas ou quedas do Número B."
              : "Dispara avisos de agendamento, confirmação, lembrete, cobranças e campanhas ativas do seu plano pelo número oficial conectado."}
          </p>
        </div>

        {marketingLineAllowed ? (
          <div className="rounded-2xl border border-line bg-white p-4 text-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
                <Megaphone size={16} className="text-wine" />
                WhatsApp Marketing (Número B) — Reativação & Promocional
              </span>
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-[11px] font-semibold",
                  marketingConnected ? "bg-emerald-50 text-emerald-700" : "bg-sand text-ink-soft",
                )}
              >
                {marketingConnected ? "Conectado" : "Desconectado"}
              </span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-ink-soft">
              Dispara reativação de clientes ociosos (30+ dias), retorno, aniversário, pós-atendimento e renovação de pacotes, respeitando limite diário, delay humano e opt-out global.{" "}
              <Link href="/configuracoes?tab=whatsapp" className="font-medium text-wine underline">
                Configurar Número B
              </Link>
            </p>
          </div>
        ) : null}
      </div>

      {CAMPAIGN_SECTIONS.map((section) => {
        const items = CAMPAIGN_CATALOG.filter((item) => item.category === section.id);
        return (
          <section key={section.id} className="space-y-3">
            <div>
              <h2 className="text-base font-semibold text-ink">{section.title}</h2>
              <p className="text-sm text-ink-soft">{section.description}</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {items.map((item) => {
                const row = byTrigger.get(item.trigger);
                const Icon = ICONS[item.icon as keyof typeof ICONS] ?? Gift;
                const route = campaignPreferredLine(item.trigger);
                const active =
                  row && row.id in optimisticActive
                    ? optimisticActive[row.id]
                    : (row?.active ?? item.defaultActive);
                return (
                  <article key={item.trigger} className="flex min-h-[240px] flex-col rounded-2xl border border-line bg-white p-5">
                    <div className="mb-3 flex items-center justify-between gap-2 text-ink-soft">
                      <Icon size={22} />
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-[11px] font-medium",
                          route === "marketing"
                            ? "bg-wine/10 text-wine"
                            : "bg-slate-100 text-slate-700",
                        )}
                      >
                        {route === "marketing" ? "Marketing (B)" : "Oficial (A)"}
                      </span>
                    </div>
                    <h3 className="font-medium">{item.title}</h3>
                    <p className="mt-2 flex-1 text-sm leading-relaxed text-ink-soft">{item.description}</p>
                    <div className="mt-4 flex items-center justify-between gap-2">
                      <label className="flex items-center gap-2 text-sm text-ink-soft">
                        <button
                          type="button"
                          role="switch"
                          aria-checked={active}
                          disabled={!canManage || !row}
                          onClick={() => {
                            if (!row) return;
                            const nextActive = !active;
                            setOptimisticActive((prev) => ({ ...prev, [row.id]: nextActive }));
                            const form = new FormData();
                            form.set("id", row.id);
                            form.set("active", nextActive ? "1" : "0");
                            void toggleWhatsAppCampaign(form)
                              .then((res) => {
                                if (res && "error" in res && res.error) {
                                  setOptimisticActive((prev) => {
                                    const copy = { ...prev };
                                    delete copy[row.id];
                                    return copy;
                                  });
                                }
                                router.refresh();
                              })
                              .catch(() => {
                                setOptimisticActive((prev) => {
                                  const copy = { ...prev };
                                  delete copy[row.id];
                                  return copy;
                                });
                              });
                          }}
                          className={cn(
                            "relative h-6 w-11 rounded-full transition disabled:opacity-50",
                            active ? "bg-blue-600" : "bg-slate-300",
                          )}
                        >
                          <span
                            className={cn(
                              "absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white transition",
                              active && "translate-x-5",
                            )}
                          />
                        </button>
                        Envio automático
                      </label>
                      <button
                        type="button"
                        className="text-sm font-medium text-blue-700 hover:underline disabled:opacity-50"
                        disabled={!row}
                        onClick={() =>
                          row &&
                          setEditing({
                            ...row,
                            active,
                          })
                        }
                      >
                        Personalizar
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        );
      })}

      {editing ? (
        <CampaignDrawer
          key={editing.id}
          campaign={editing}
          canManage={canManage}
          connected={connected}
          onSaved={(id, nextActive) => {
            setOptimisticActive((prev) => ({ ...prev, [id]: nextActive }));
          }}
          onClose={() => setEditing(null)}
        />
      ) : null}
    </div>
  );
}

function CampaignDrawer({
  campaign,
  canManage,
  connected,
  onSaved,
  onClose,
}: {
  campaign: CampaignRow;
  canManage: boolean;
  connected: boolean;
  onSaved: (id: string, active: boolean) => void;
  onClose: () => void;
}) {
  const router = useRouter();
  const catalog = campaignByTrigger(campaign.trigger);
  const [template, setTemplate] = useState(campaign.template);
  const [active, setActive] = useState(campaign.active);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [pending, setPending] = useState<"test" | "save" | null>(null);
  const [testPhone, setTestPhone] = useState("");

  const canResetDefault = Boolean(catalog?.template && template.trim() !== catalog.template.trim());

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-black/30" onClick={onClose}>
      <div className="flex h-full w-full max-w-lg flex-col bg-white shadow-xl" onClick={(event) => event.stopPropagation()}>
        <div className="border-b border-line px-5 py-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-medium">{catalog?.title ?? campaign.trigger}</h2>
            <span
              className={cn(
                "rounded-full px-2.5 py-0.5 text-[11px] font-medium",
                campaignPreferredLine(campaign.trigger) === "marketing"
                  ? "bg-wine/10 text-wine"
                  : "bg-slate-100 text-slate-700",
              )}
            >
              {campaignPreferredLine(campaign.trigger) === "marketing" ? "Canal: Marketing (B)" : "Canal: Oficial (A)"}
            </span>
          </div>
          <p className="mt-1 text-sm text-ink-soft">{catalog?.description}</p>
        </div>
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium text-ink">Mensagem</span>
              {canManage && canResetDefault && catalog ? (
                <button
                  type="button"
                  onClick={() => setTemplate(catalog.template)}
                  className="text-xs font-medium text-blue-700 hover:underline"
                >
                  Restaurar texto padrão
                </button>
              ) : null}
            </div>
            <Textarea value={template} onChange={(event) => setTemplate(event.target.value)} className="min-h-40" />
          </div>
          <div className="flex flex-wrap gap-2">
            {CAMPAIGN_VARIABLES.map((item) => (
              <button
                key={item.key}
                type="button"
                className="rounded-full border border-line px-2.5 py-1 text-xs text-ink-soft hover:bg-sand"
                onClick={() => setTemplate((current) => `${current} {{${item.key}}}`)}
              >
                {`{{${item.key}}}`} · {item.label}
              </button>
            ))}
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={active} onChange={(event) => setActive(event.target.checked)} />
            Envio automático
          </label>
          <Field label="Celular para teste" required>
            <input
              value={testPhone}
              onChange={(event) => setTestPhone(event.target.value)}
              placeholder="DDD + número, ex. 11985521672"
              inputMode="tel"
              className="h-11 w-full rounded-lg border border-line px-3 text-sm"
            />
          </Field>
          {!connected ? (
            <p className="text-sm text-amber-700">
              Conecte o WhatsApp em Configurações para o teste sair no celular. Sem conexão, a mensagem só aparece no Atendimento.
            </p>
          ) : null}
          {error ? <p className="text-sm text-red-600">{error}</p> : null}
          {success ? <p className="text-sm text-emerald-700">{success}</p> : null}
        </div>
        <div className="flex flex-wrap justify-end gap-2 border-t border-line px-5 py-4">
          <Button type="button" variant="ghost" onClick={onClose}>
            Fechar
          </Button>
          {canManage ? (
            <>
              <Button
                type="button"
                variant="outline"
                disabled={pending !== null}
                onClick={() => {
                  setPending("test");
                  setError(null);
                  setSuccess(null);
                  const form = new FormData();
                  form.set("id", campaign.id);
                  form.set("phone", testPhone);
                  form.set("template", template);
                  void sendCampaignTest(form)
                    .then((result) => {
                      if (result && "error" in result && result.error) {
                        setError(result.error);
                        return;
                      }
                      if (result && "message" in result && result.message) {
                        setSuccess(result.message);
                      }
                      router.refresh();
                    })
                    .catch(() => setError("Não foi possível enviar o teste."))
                    .finally(() => setPending(null));
                }}
              >
                {pending === "test" ? "Enviando..." : "Enviar teste"}
              </Button>
              <Button
                type="button"
                disabled={pending !== null}
                onClick={() => {
                  setPending("save");
                  setError(null);
                  setSuccess(null);
                  const form = new FormData();
                  form.set("id", campaign.id);
                  form.set("template", template);
                  form.set("active", active ? "1" : "0");
                  void saveWhatsAppCampaign(form)
                    .then((result) => {
                      if (result && "error" in result && result.error) {
                        setError(result.error);
                        return;
                      }
                      onSaved(campaign.id, active);
                      onClose();
                      router.refresh();
                    })
                    .finally(() => setPending(null));
                }}
              >
                {pending === "save" ? "Salvando..." : "Salvar"}
              </Button>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
