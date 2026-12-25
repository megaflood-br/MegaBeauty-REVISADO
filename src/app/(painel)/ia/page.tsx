import { AssistantChat } from "@/components/assistant-chat";
import { askAssistant } from "@/app/actions/ai";
import { requireTenant } from "@/lib/tenant";
import { loadTenantAiQuota } from "@/lib/plan-limits-server";
import { cn } from "@/lib/utils";

export default async function IaPage() {
  const [{ session, tenant }, greeting] = await Promise.all([requireTenant(), askAssistant("")]);
  const aiQuota = await loadTenantAiQuota(session.tenantId, tenant.plan);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-3xl">Assistente de IA</h1>
        <p className="text-ink-soft">
          Pergunte pelos dados do salão: estoque em baixa, horário livre de uma profissional, agenda de hoje, equipe ociosa ou faturamento. A chave OpenAI da plataforma vale para todos os salões.
        </p>
      </div>
      {aiQuota.limit !== null ? (
        <div
          className={cn(
            "flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-2.5 text-xs",
            aiQuota.exhausted
              ? "border-rose-200 bg-rose-50/70 text-rose-950"
              : aiQuota.nearLimit
                ? "border-amber-200 bg-amber-50/70 text-amber-950"
                : "border-line bg-white text-ink-soft",
          )}
        >
          <span>
            <strong className="text-ink">Franquia mensal IA ({aiQuota.monthLabel}):</strong>{" "}
            {aiQuota.limit === 0
              ? `Plano ${aiQuota.planName} sem franquia de IA (consultas locais seguem liberadas).`
              : `${aiQuota.used.toLocaleString("pt-BR")} de ${aiQuota.limit.toLocaleString("pt-BR")} mensagens usadas no plano ${aiQuota.planName}.`}
          </span>
          {aiQuota.limit > 0 && aiQuota.remaining !== null ? (
            <span className="font-mono font-medium text-ink tabular-nums">
              {aiQuota.remaining.toLocaleString("pt-BR")} restantes
            </span>
          ) : null}
        </div>
      ) : null}
      <AssistantChat greeting={greeting.answer} />
    </div>
  );
}
