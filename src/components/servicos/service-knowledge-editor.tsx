"use client";

import { useState } from "react";
import { BookOpen, Plus, ShieldCheck, Sparkles, Trash2 } from "lucide-react";
import { Button, Field, Input, Select, Textarea } from "@/components/ui";
import {
  MAX_FAQ_ITEMS,
  SERVICE_KNOWLEDGE_TEMPLATES,
  findServiceKnowledgeTemplate,
  suggestServiceKnowledgeTemplate,
  type ServiceKnowledge,
} from "@/lib/service-knowledge";
import { cn } from "@/lib/utils";

export function ServiceKnowledgeEditor({
  serviceName,
  value,
  aftercare,
  disabled = false,
  onChange,
  onAftercareChange,
}: {
  serviceName: string;
  value: ServiceKnowledge;
  aftercare: string;
  disabled?: boolean;
  onChange: (next: ServiceKnowledge) => void;
  onAftercareChange: (nextAftercare: string) => void;
}) {
  const suggested = suggestServiceKnowledgeTemplate(serviceName);
  const [selectedTemplateId, setSelectedTemplateId] = useState(suggested?.id ?? SERVICE_KNOWLEDGE_TEMPLATES[0].id);
  const [templateNotice, setTemplateNotice] = useState<string | null>(null);

  function applyTemplate(templateId: string) {
    const tpl = findServiceKnowledgeTemplate(templateId);
    if (!tpl) return;
    onChange({
      ...value,
      enabled: true,
      howItWorks: tpl.knowledge.howItWorks,
      preparation: tpl.knowledge.preparation,
      sessionsInfo: tpl.knowledge.sessionsInfo,
      contraindications: tpl.knowledge.contraindications,
      faq: tpl.knowledge.faq.map((item) => ({ ...item })),
      requireEvalForClinical: tpl.knowledge.requireEvalForClinical,
    });
    if (!aftercare.trim()) {
      onAftercareChange(tpl.aftercare);
    }
    setTemplateNotice(
      `Modelo "${tpl.label}" preenchido como rascunho. Revise o aparelho, sessões e regras do seu salão antes de salvar.`,
    );
  }

  function updateFaq(index: number, patch: Partial<{ question: string; answer: string }>) {
    const next = value.faq.map((item, i) => (i === index ? { ...item, ...patch } : item));
    onChange({ ...value, faq: next });
  }

  function addFaq() {
    if (value.faq.length >= MAX_FAQ_ITEMS) return;
    onChange({ ...value, faq: [...value.faq, { question: "", answer: "" }] });
  }

  function removeFaq(index: number) {
    onChange({ ...value, faq: value.faq.filter((_, i) => i !== index) });
  }

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-line bg-sand/40 p-3.5 text-xs">
        <div className="flex items-start gap-2.5">
          <BookOpen size={16} className="mt-0.5 shrink-0 text-wine" />
          <div className="space-y-1">
            <p className="font-semibold text-ink">Fonte oficial para a IA no WhatsApp (Números A e B)</p>
            <p className="text-ink-soft">
              A recepcionista virtual responde dúvidas sobre este serviço usando <strong>somente</strong> as informações
              aprovadas aqui — sem pesquisar na internet e sem inventar protocolos.
            </p>
          </div>
        </div>
      </div>

      <div className="flex items-start justify-between gap-4 rounded-xl border border-line bg-white px-4 py-3">
        <div>
          <div className="text-sm font-medium">Usar esta ficha nas respostas da IA</div>
          <p className="text-xs text-ink-soft">
            Quando ativo, a IA pode explicar como funciona, preparo, cuidados e FAQ deste serviço.
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={value.enabled}
          disabled={disabled}
          onClick={() => onChange({ ...value, enabled: !value.enabled })}
          className={cn(
            "relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition",
            value.enabled ? "bg-wine" : "bg-slate-300",
            disabled && "opacity-60",
          )}
        >
          <span
            className={cn(
              "absolute top-0.5 left-0.5 block h-5 w-5 rounded-full bg-white transition",
              value.enabled ? "translate-x-5" : "translate-x-0",
            )}
          />
        </button>
      </div>

      {!disabled ? (
        <div className="rounded-xl border border-line bg-white p-3.5">
          <div className="flex flex-wrap items-end gap-2">
            <div className="min-w-[12rem] flex-1">
              <label className="mb-1 block text-xs font-medium text-ink-soft">
                Modelo inicial editável {suggested ? `(sugerido: ${suggested.label})` : ""}
              </label>
              <Select
                value={selectedTemplateId}
                onChange={(e) => setSelectedTemplateId(e.target.value)}
                className="h-9 text-xs"
              >
                {SERVICE_KNOWLEDGE_TEMPLATES.map((tpl) => (
                  <option key={tpl.id} value={tpl.id}>
                    {tpl.label}
                  </option>
                ))}
              </Select>
            </div>
            <Button
              type="button"
              variant="outline"
              className="h-9 text-xs"
              onClick={() => applyTemplate(selectedTemplateId)}
            >
              <Sparkles size={13} />
              Preencher rascunho
            </Button>
          </div>
          {templateNotice ? (
            <p className="mt-2 text-xs text-amber-800">{templateNotice}</p>
          ) : (
            <p className="mt-1.5 text-[11px] text-ink-soft">
              Preencha com um clique e personalize aparelho, número de sessões e orientações do seu salão.
            </p>
          )}
        </div>
      ) : null}

      <Field label="Como funciona / tecnologia e etapas">
        <Textarea
          value={value.howItWorks}
          disabled={disabled}
          maxLength={700}
          onChange={(e) => onChange({ ...value, howItWorks: e.target.value })}
          placeholder="Ex.: Laser de diodo com ponteira resfriada que atua na raiz do pelo com mais conforto..."
          className="min-h-24"
        />
      </Field>

      <Field label="Preparo antes da sessão">
        <Textarea
          value={value.preparation}
          disabled={disabled}
          maxLength={500}
          onChange={(e) => onChange({ ...value, preparation: e.target.value })}
          placeholder="Ex.: Raspar com lâmina 24h antes, não usar cera/pinça por 20 dias, vir com a pele limpa..."
          className="min-h-20"
        />
      </Field>

      <Field label="Sessões, intervalo e resultados esperados">
        <Textarea
          value={value.sessionsInfo}
          disabled={disabled}
          maxLength={400}
          onChange={(e) => onChange({ ...value, sessionsInfo: e.target.value })}
          placeholder="Ex.: Média de 8 a 10 sessões a cada 30–45 dias, conforme avaliação da profissional..."
          className="min-h-20"
        />
      </Field>

      <Field label="Cuidados pós-atendimento (também usado nos envios de pós-cuidado)">
        <Textarea
          value={aftercare}
          disabled={disabled}
          maxLength={700}
          onChange={(e) => onAftercareChange(e.target.value)}
          placeholder="Ex.: Evitar sol direto por 7 dias, usar protetor solar FPS 50+ e hidratar a região..."
          className="min-h-20"
        />
      </Field>

      <Field label="Contraindicações e restrições">
        <Textarea
          value={value.contraindications}
          disabled={disabled}
          maxLength={500}
          onChange={(e) => onChange({ ...value, contraindications: e.target.value })}
          placeholder="Ex.: Gestantes, pele recém-bronzeada ou lesionada, uso de medicamentos fotossensibilizantes..."
          className="min-h-20"
        />
      </Field>

      <div className="flex items-start justify-between gap-4 rounded-xl border border-emerald-200 bg-emerald-50/50 px-4 py-3">
        <div className="flex items-start gap-2.5">
          <ShieldCheck size={16} className="mt-0.5 shrink-0 text-emerald-700" />
          <div>
            <div className="text-sm font-medium text-ink">Trava de segurança clínica</div>
            <p className="text-xs text-ink-soft">
              Em dúvidas médicas/sensíveis (gestação, Roacutan, alergias, medicamentos ou lesões), a IA não libera por
              conta própria e encaminha para avaliação da profissional.
            </p>
          </div>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={value.requireEvalForClinical}
          disabled={disabled}
          onClick={() => onChange({ ...value, requireEvalForClinical: !value.requireEvalForClinical })}
          className={cn(
            "relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition",
            value.requireEvalForClinical ? "bg-emerald-600" : "bg-slate-300",
            disabled && "opacity-60",
          )}
        >
          <span
            className={cn(
              "absolute top-0.5 left-0.5 block h-5 w-5 rounded-full bg-white transition",
              value.requireEvalForClinical ? "translate-x-5" : "translate-x-0",
            )}
          />
        </button>
      </div>

      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-sm font-medium">Perguntas frequentes (FAQ)</p>
            <p className="text-xs text-ink-soft">
              Respostas curtas aprovadas para dúvidas comuns (até {MAX_FAQ_ITEMS} perguntas).
            </p>
          </div>
          {!disabled && value.faq.length < MAX_FAQ_ITEMS ? (
            <Button type="button" variant="outline" className="h-8 px-3 text-xs" onClick={addFaq}>
              <Plus size={13} />
              Adicionar FAQ
            </Button>
          ) : null}
        </div>

        {value.faq.length === 0 ? (
          <p className="rounded-xl border border-dashed border-line px-3.5 py-3 text-xs text-ink-soft">
            Nenhuma pergunta frequente cadastrada ainda. Use &quot;Preencher rascunho&quot; ou clique em &quot;Adicionar FAQ&quot;.
          </p>
        ) : (
          <div className="space-y-2.5">
            {value.faq.map((item, idx) => (
              <div key={idx} className="space-y-2 rounded-xl border border-line bg-white p-3">
                <div className="flex items-center gap-2">
                  <Input
                    value={item.question}
                    disabled={disabled}
                    maxLength={160}
                    placeholder="Pergunta (ex.: Depilação a laser dói?)"
                    onChange={(e) => updateFaq(idx, { question: e.target.value })}
                    className="h-9 text-xs font-medium"
                  />
                  {!disabled ? (
                    <button
                      type="button"
                      aria-label="Remover pergunta"
                      onClick={() => removeFaq(idx)}
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line text-ink-soft hover:bg-rose-50 hover:text-rose-700"
                    >
                      <Trash2 size={14} />
                    </button>
                  ) : null}
                </div>
                <Textarea
                  value={item.answer}
                  disabled={disabled}
                  maxLength={380}
                  placeholder="Resposta curta e objetiva no tom do salão..."
                  onChange={(e) => updateFaq(idx, { answer: e.target.value })}
                  className="min-h-16 text-xs"
                />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
