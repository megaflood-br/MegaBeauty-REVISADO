export type ServiceFaqItem = {
  question: string;
  answer: string;
};

export type ServiceKnowledge = {
  enabled: boolean;
  howItWorks: string;
  preparation: string;
  sessionsInfo: string;
  contraindications: string;
  faq: ServiceFaqItem[];
  requireEvalForClinical: boolean;
};

export type ServiceKnowledgeTemplate = {
  id: string;
  label: string;
  keywords: string[];
  aftercare: string;
  knowledge: Omit<ServiceKnowledge, "enabled">;
};

export const MAX_FAQ_ITEMS = 8;

export function defaultServiceKnowledge(): ServiceKnowledge {
  return {
    enabled: true,
    howItWorks: "",
    preparation: "",
    sessionsInfo: "",
    contraindications: "",
    faq: [],
    requireEvalForClinical: true,
  };
}

function cleanText(raw: unknown, maxLen: number): string {
  if (typeof raw !== "string") return "";
  // Strip ASCII control characters except newline/tab
  return raw
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim()
    .slice(0, maxLen);
}

export function normalizeServiceKnowledge(
  input?: Partial<ServiceKnowledge> | null,
): ServiceKnowledge {
  const def = defaultServiceKnowledge();
  if (!input || typeof input !== "object") return def;

  const faq: ServiceFaqItem[] = [];
  if (Array.isArray(input.faq)) {
    for (const item of input.faq) {
      if (!item || typeof item !== "object") continue;
      const question = cleanText((item as { question?: unknown }).question, 160);
      const answer = cleanText((item as { answer?: unknown }).answer, 380);
      if (question && answer) {
        faq.push({ question, answer });
      }
      if (faq.length >= MAX_FAQ_ITEMS) break;
    }
  }

  return {
    enabled: input.enabled !== false,
    howItWorks: cleanText(input.howItWorks, 700),
    preparation: cleanText(input.preparation, 500),
    sessionsInfo: cleanText(input.sessionsInfo, 400),
    contraindications: cleanText(input.contraindications, 500),
    faq,
    requireEvalForClinical: input.requireEvalForClinical !== false,
  };
}

export function parseServiceKnowledge(raw: string | null | undefined): ServiceKnowledge {
  if (!raw || typeof raw !== "string") return defaultServiceKnowledge();
  try {
    const parsed = JSON.parse(raw) as Partial<ServiceKnowledge>;
    return normalizeServiceKnowledge(parsed);
  } catch {
    return defaultServiceKnowledge();
  }
}

export function serializeServiceKnowledge(input?: Partial<ServiceKnowledge> | null): string {
  return JSON.stringify(normalizeServiceKnowledge(input));
}

export function hasServiceKnowledgeContent(
  knowledge: ServiceKnowledge,
  aftercare?: string | null,
): boolean {
  return Boolean(
    knowledge.howItWorks ||
      knowledge.preparation ||
      knowledge.sessionsInfo ||
      knowledge.contraindications ||
      knowledge.faq.length > 0 ||
      (aftercare && aftercare.trim().length > 0),
  );
}

export function isServiceKnowledgeActive(
  knowledge: ServiceKnowledge,
  aftercare?: string | null,
): boolean {
  return knowledge.enabled && hasServiceKnowledgeContent(knowledge, aftercare);
}

export const SERVICE_KNOWLEDGE_TEMPLATES: readonly ServiceKnowledgeTemplate[] = [
  {
    id: "laser",
    label: "Depilação a Laser",
    keywords: ["laser", "depilacao", "fotodepilacao", "axila", "virilha", "perna", "buco"],
    aftercare:
      "Evite sol direto na região por 7 dias, use protetor solar FPS 50+ nas áreas expostas, hidrate bem a pele e evite roupas muito apertadas ou água muito quente nas primeiras 24h.",
    knowledge: {
      howItWorks:
        "Aplicamos pulsos de luz concentrada sobre a raiz do pelo para enfraquecer o folículo de forma progressiva. A ponteira resfriada traz mais conforto durante a sessão. (Ajuste aqui o nome do aparelho utilizado no seu salão.)",
      preparation:
        "Raspe a região com lâmina 24 horas antes da sessão. Não use cera, pinça ou depilador elétrico por pelo menos 20 dias antes. Venha com a pele limpa, sem cremes, óleos ou desodorante e evite sol forte nos 7 dias anteriores.",
      sessionsInfo:
        "Em média de 8 a 10 sessões, com intervalo aproximado de 30 a 45 dias entre elas (conforme a região e avaliação da profissional). Muitas clientes já notam redução desde as primeiras sessões.",
      contraindications:
        "Não realizamos em gestantes, sobre pele recém-bronzeada ou lesionada, nem durante uso de medicamentos fotossensibilizantes (como isotretinoína/Roacutan). Casos específicos passam por avaliação com a profissional.",
      faq: [
        {
          question: "Depilação a laser dói?",
          answer:
            "A sensação varia conforme a área e a sensibilidade de cada pessoa, geralmente lembrando pequenas picadinhas rápidas. A ponteira resfriada ajuda a deixar a aplicação bem mais confortável.",
        },
        {
          question: "Posso usar cera entre as sessões?",
          answer:
            "Não. Entre as sessões use apenas lâmina ou creme depilatório, pois a cera arranca a raiz que o laser precisa atingir.",
        },
        {
          question: "Precisa fazer avaliação antes?",
          answer:
            "Sim, na primeira visita a profissional avalia seu fototipo de pele, tipo de pelo e histórico para definir a potência ideal com segurança.",
        },
      ],
      requireEvalForClinical: true,
    },
  },
  {
    id: "limpeza_pele",
    label: "Limpeza de Pele / Estética Facial",
    keywords: ["limpeza", "pele", "facial", "peeling", "microagulhamento", "rejuvenescimento", "estetica"],
    aftercare:
      "Evite exposição solar direta por 48h, reaplique protetor solar FPS 50+, não esprema a pele e evite ácidos ou maquiagem pesada nas primeiras 24 horas.",
    knowledge: {
      howItWorks:
        "Inclui higienização profunda, esfoliação suave, emoliência para facilitar a extração de cravos e impurezas, alta frequência/calma da pele e máscara finalizadora adequada ao seu tipo de pele.",
      preparation:
        "Suspenda ácidos ou esfoliantes fortes 3 dias antes da sessão e, se possível, venha sem maquiagem pesada.",
      sessionsInfo:
        "Sessão única com duração aproximada conforme o protocolo. Para manutenção, costuma-se recomendar a cada 30 a 45 dias, de acordo com a oleosidade e necessidade da pele.",
      contraindications:
        "Pele queimada de sol recente, dermatites em crise, herpes labial ativa ou uso recente de isotretinoína requerem avaliação prévia com a profissional.",
      faq: [
        {
          question: "O rosto fica muito vermelho depois?",
          answer:
            "Pode ficar levemente avermelhado nas primeiras horas após a extração, mas a máscara calmante já reduz bastante esse efeito no mesmo dia.",
        },
        {
          question: "Posso usar maquiagem logo após?",
          answer:
            "O ideal é aguardar 24 horas para evitar obstruir os poros recém-limpos.",
        },
      ],
      requireEvalForClinical: true,
    },
  },
  {
    id: "cabelo_quimica",
    label: "Progressiva / Coloração / Luzes",
    keywords: ["progressiva", "alisamento", "selagem", "botox", "luzes", "mechas", "coloracao", "tinta", "corte", "escova", "hidratacao"],
    aftercare:
      "Use shampoo e máscara recomendados para cabelos com química, aplique protetor térmico antes de secador ou chapinha e faça hidratações periódicas para manter o brilho e a durabilidade.",
    knowledge: {
      howItWorks:
        "Avaliamos a saúde do fio e o histórico de químicas antes de iniciar. O procedimento é personalizado conforme a textura, comprimento e objetivo desejado.",
      preparation:
        "Se tiver histórico de coloração escura, henê ou descoloração recente, avise antes para realizarmos teste de mecha quando necessário.",
      sessionsInfo:
        "A durabilidade média varia conforme o crescimento da raiz e os cuidados em casa (geralmente retoque a cada 45 a 90 dias).",
      contraindications:
        "Fios extremamente sensibilizados/elásticos, lesões no couro cabeludo ou gestação (dependendo do ativo químico) exigem avaliação presencial e teste de mecha.",
      faq: [
        {
          question: "Precisa fazer teste de mecha?",
          answer:
            "Para químicas de transformação ou descoloração, fazemos avaliação e teste de mecha sempre que necessário para garantir a saúde do cabelo.",
        },
        {
          question: "O valor varia conforme o tamanho do cabelo?",
          answer:
            "O valor pode variar conforme comprimento e volume dos fios; na avaliação confirmamos certinho antes de iniciar.",
        },
      ],
      requireEvalForClinical: true,
    },
  },
  {
    id: "unhas",
    label: "Manicure / Alongamento de Unhas",
    keywords: ["manicure", "pedicure", "unha", "gel", "fibra", "esmalta", "blindagem", "cuticula"],
    aftercare:
      "Evite usar as unhas como ferramenta, use luvas ao lidar com produtos de limpeza fortes e hidrate as cutículas diariamente. Respeite o prazo de manutenção para evitar infiltrações.",
    knowledge: {
      howItWorks:
        "Higienização, preparo cuidadoso da lâmina e cutículas com materiais esterilizados em autoclave, seguido da técnica escolhida (esmaltação tradicional, em gel ou alongamento).",
      preparation:
        "Caso já possua alongamento ou esmaltação em gel feita em outro local, avise no agendamento para reservarmos tempo de remoção segura.",
      sessionsInfo:
        "Para alongamento ou blindagem, recomendamos manutenção a cada 15 a 25 dias para manter a resistência e a saúde da unha natural.",
      contraindications:
        "Micoses ativas, feridas abertas ou inflamações ao redor da unha impedem aplicação de gel/alongamento até liberação adequada.",
      faq: [
        {
          question: "Os alicates são esterilizados?",
          answer:
            "Sim, todos os instrumentais metálicos passam por esterilização em autoclave e usamos materiais descartáveis onde aplicável.",
        },
      ],
      requireEvalForClinical: true,
    },
  },
  {
    id: "sobrancelha_cilios",
    label: "Sobrancelhas / Cílios / Micropigmentação",
    keywords: ["sobrancelha", "cilios", "lash", "micropigmentacao", "henna", "brow", "extensao"],
    aftercare:
      "Nas primeiras 24h evite molhar em excesso, vapor quente, sauna e atrito na região. Não use demaquilante bifásico/oleoso sobre extensão de cílios.",
    knowledge: {
      howItWorks:
        "Realizamos mapeamento personalizado respeitando o formato do rosto e a estrutura natural dos fios para um resultado harmônico e confortável.",
      preparation:
        "Venha com a região limpa, sem maquiagem, rímel ou cremes oleosos. Se usar lentes de contato, traga o estojo para retirá-las durante a aplicação de cílios.",
      sessionsInfo:
        "Design com henna dura em média 5 a 10 dias na pele; extensão de cílios pede manutenção a cada 15 a 21 dias.",
      contraindications:
        "Alergias oculares ativas, conjuntivite, irritação na pele ou gestação (no caso de micropigmentação) exigem avaliação prévia com a profissional.",
      faq: [
        {
          question: "Extensão de cílios estraga os fios naturais?",
          answer:
            "Quando aplicada com isolamento correto e respeitando peso e tamanho adequados aos seus fios, não danifica os cílios naturais.",
        },
      ],
      requireEvalForClinical: true,
    },
  },
  {
    id: "massagem_corporal",
    label: "Massagem / Estética Corporal",
    keywords: ["massagem", "drenagem", "modeladora", "relaxante", "corporal", "radiofrequencia", "crio"],
    aftercare:
      "Beba bastante água após a sessão para auxiliar na resposta do organismo e siga as orientações da profissional quanto a alimentação leve e atividade física.",
    knowledge: {
      howItWorks:
        "Manobras manuais ou associadas a equipamentos estéticos focadas em bem-estar, alívio de tensões, redução de retenção de líquidos ou contorno corporal conforme o objetivo da cliente.",
      preparation:
        "Evite refeições muito pesadas logo antes da sessão e informe à profissional qualquer desconforto, cirurgia recente ou condição de saúde.",
      sessionsInfo:
        "Pode ser feita de forma avulsa para relaxamento ou em protocolos semanais/quinzenais para resultados progressivos.",
      contraindications:
        "Febre, infecções ativas, trombose, cirurgias recentes sem liberação médica ou gestação no 1º trimestre (ou sem liberação obstétrica) exigem avaliação prévia.",
      faq: [
        {
          question: "Preciso levar alguma roupa especial?",
          answer:
            "Não precisa se preocupar — fornecemos descartáveis e toalhas higienizadas para seu conforto durante toda a sessão.",
        },
      ],
      requireEvalForClinical: true,
    },
  },
];

function fold(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function suggestServiceKnowledgeTemplate(serviceName: string): ServiceKnowledgeTemplate | null {
  const q = fold(serviceName);
  if (!q) return null;
  for (const tpl of SERVICE_KNOWLEDGE_TEMPLATES) {
    if (tpl.keywords.some((kw) => q.includes(kw))) {
      return tpl;
    }
  }
  return null;
}

export function findServiceKnowledgeTemplate(id: string): ServiceKnowledgeTemplate | null {
  return SERVICE_KNOWLEDGE_TEMPLATES.find((tpl) => tpl.id === id) ?? null;
}

/**
 * Detects clinical, medical, or sensitive safety questions where the AI must NEVER
 * improvise medical clearance and should direct the client to a professional evaluation.
 */
export function asksClinicalOrSensitiveQuestion(text: string): boolean {
  const q = fold(text);
  if (!q) return false;
  return /\b(gravida|gestante|gestacao|amamenta(ndo|cao)|lactante|roacutan|isotretinoina|antibiotico|corticoide|quimioterapia|radioterapia|cancer|tumor|marca[- ]?passo|marcapasso|trombose|diabetes|epilepsia|herpes|ferida aberta|queimadura|alergia grave|anafilaxia|queloide|vitiligo|psoriase|lupus|dermatite|cirurgia recente|pos[- ]?operatorio|medicamento fotossensivel|acido retinoico|tretinoina|tomo remedio|tomando remedio|uso remedio|posso fazer tomando|estou gravida|estou amamentando)\b/.test(
    q,
  );
}

/**
 * Detects when a client is asking informational questions about how a service works,
 * preparation, aftercare, sessions, pain/sensation, equipment, or contraindications.
 */
export function asksServiceDetails(text: string): boolean {
  const q = fold(text);
  if (!q) return false;
  return /\b(como funciona|como e feito|como e feita|como e o procedimento|me explica|explica|explicar|doi|dói|machuca|incomoda|preparo|preparacao|antes da sessao|antes de fazer|precis(o|a) raspar|pode raspar|raspar antes|usar lamina|pode usar cera|cuidados|pos[- ]?atendimento|pos[- ]?procedimento|depois da sessao|depois de fazer|pegar sol|tomar sol|contraindicac|restric|quem pode|quem nao pode|quantas sessoes|qts sessoes|numero de sessoes|intervalo|de quanto em quanto|dura quanto|durabilidade|resultado|resultados|aparelho|equipamento|tecnologia|diodo|alexandrite|led|avaliacao|teste de mecha|duvida sobre|saber mais sobre|informacoes sobre)\b/.test(
    q,
  );
}

export type CatalogServiceWithKnowledge = {
  id?: string;
  name: string;
  durationMin: number;
  price: string;
  professionals: string[];
  description?: string | null;
  aftercare?: string | null;
  knowledge?: ServiceKnowledge | null;
};

/**
 * Formats a single service's full approved knowledge card (used by both the prompt
 * and the `get_service_knowledge` tool).
 */
export function formatSingleServiceKnowledge(service: CatalogServiceWithKnowledge): string {
  const k = service.knowledge;
  const parts: string[] = [`SERVIÇO: ${service.name} (${service.durationMin} min)`];
  if (service.description?.trim()) {
    parts.push(`Descrição cadastrada: ${service.description.trim()}`);
  }
  if (k && k.enabled) {
    if (k.howItWorks) parts.push(`Como funciona: ${k.howItWorks}`);
    if (k.preparation) parts.push(`Preparo antes da sessão: ${k.preparation}`);
    if (k.sessionsInfo) parts.push(`Sessões e resultados: ${k.sessionsInfo}`);
    if (k.contraindications) parts.push(`Contraindicações e restrições: ${k.contraindications}`);
    if (k.faq.length) {
      parts.push(
        "Perguntas frequentes aprovadas:\n" +
          k.faq.map((item) => `  - P: ${item.question}\n    R: ${item.answer}`).join("\n"),
      );
    }
  }
  if (service.aftercare?.trim()) {
    parts.push(`Cuidados pós-procedimento: ${service.aftercare.trim()}`);
  }
  if (parts.length === 1) {
    parts.push(
      "Este serviço ainda não possui ficha técnica detalhada cadastrada. Informe apenas o que consta no catálogo e encaminhe dúvidas técnicas ou clínicas para avaliação com a profissional.",
    );
  }
  return parts.join("\n");
}

/**
 * Builds a concise prompt section containing approved knowledge for relevant services.
 * Prioritizes matched/focused services first and caps size so prompts stay lean.
 */
export function formatServiceKnowledgeForPrompt(
  services: CatalogServiceWithKnowledge[],
  options?: { focusServiceNames?: string[]; maxServices?: number },
): string {
  const withInfo = services.filter((svc) => {
    const k = svc.knowledge;
    if (k && !k.enabled) return false;
    return (
      (k && hasServiceKnowledgeContent(k, svc.aftercare)) ||
      Boolean(svc.aftercare?.trim()) ||
      Boolean(svc.description?.trim())
    );
  });

  if (!withInfo.length) return "";

  const focusFolded = new Set((options?.focusServiceNames ?? []).map(fold).filter(Boolean));
  const sorted = [...withInfo].sort((a, b) => {
    const aFocus = focusFolded.has(fold(a.name)) ? 0 : 1;
    const bFocus = focusFolded.has(fold(b.name)) ? 0 : 1;
    if (aFocus !== bFocus) return aFocus - bFocus;
    const aRich = a.knowledge && hasServiceKnowledgeContent(a.knowledge, a.aftercare) ? 0 : 1;
    const bRich = b.knowledge && hasServiceKnowledgeContent(b.knowledge, b.aftercare) ? 0 : 1;
    return aRich - bRich;
  });

  const limit = options?.maxServices ?? 8;
  const selected = sorted.slice(0, limit);
  const blocks = selected.map((svc) => {
    const lines: string[] = [`• ${svc.name}:`];
    const k = svc.knowledge;
    if (k?.enabled && k.howItWorks) lines.push(`  Como funciona: ${k.howItWorks}`);
    else if (svc.description?.trim()) lines.push(`  Sobre: ${svc.description.trim().slice(0, 260)}`);
    if (k?.enabled && k.preparation) lines.push(`  Preparo: ${k.preparation}`);
    if (k?.enabled && k.sessionsInfo) lines.push(`  Sessões/resultado: ${k.sessionsInfo}`);
    if (svc.aftercare?.trim()) lines.push(`  Pós-cuidados: ${svc.aftercare.trim()}`);
    if (k?.enabled && k.contraindications) lines.push(`  Contraindicações: ${k.contraindications}`);
    if (k?.enabled && k.faq.length) {
      const faqText = k.faq
        .slice(0, 4)
        .map((f) => `${f.question} → ${f.answer}`)
        .join(" | ");
      lines.push(`  FAQ: ${faqText}`);
    }
    return lines.join("\n");
  });

  const extraNote =
    withInfo.length > selected.length
      ? `\n(Há mais ${withInfo.length - selected.length} serviço(s) com ficha técnica; use get_service_knowledge quando a cliente perguntar sobre outro serviço específico.)`
      : "";

  return [
    "BASE DE CONHECIMENTO OFICIAL DOS SERVIÇOS (preenchida e aprovada pelo salão — responda dúvidas técnicas SOMENTE com base nestas informações):",
    ...blocks,
    extraNote,
  ]
    .filter(Boolean)
    .join("\n");
}

/**
 * Deterministic local responder for service details & clinical safety when OpenAI is
 * unavailable or during local fallback.
 */
export function buildLocalServiceKnowledgeReply(input: {
  service: CatalogServiceWithKnowledge;
  incoming: string;
  salonName: string;
  emoji: string;
}): { text: string; handover: boolean } | null {
  const { service, incoming, salonName, emoji } = input;
  const k = service.knowledge;
  const q = fold(incoming);
  const clinical = asksClinicalOrSensitiveQuestion(incoming);

  if (clinical) {
    const contraindications = k?.enabled && k.contraindications ? ` ${k.contraindications}` : "";
    const shouldHandover = !k || k.requireEvalForClinical !== false;
    return {
      text: `Para essa condição específica em ${service.name}, não podemos liberar por mensagem sem avaliação técnica.${contraindications} Vou chamar alguém da equipe do ${salonName} para orientar você com segurança.${emoji}`,
      handover: shouldHandover,
    };
  }

  if (!asksServiceDetails(incoming)) return null;

  if (k && !k.enabled) {
    return {
      text: `Sobre os detalhes técnicos de ${service.name}, nossa equipe do ${salonName} te explica direitinho e faz a orientação personalizada.${emoji}`,
      handover: false,
    };
  }

  // Try matching a specific FAQ question first (ignoring words that only repeat the service name or stopwords)
  if (k?.faq.length) {
    const serviceWords = new Set(fold(service.name).split(/[^a-z0-9]+/).filter((w) => w.length >= 3));
    const stopwords = new Set(["como", "funciona", "sobre", "para", "qual", "quais", "pode", "posso", "fazer", "sessao", "sessoes", "servico"]);
    const incomingWords = q
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length >= 3 && !serviceWords.has(w) && !stopwords.has(w));
    if (incomingWords.length > 0) {
      for (const item of k.faq) {
        const fqWords = new Set(fold(item.question).split(/[^a-z0-9]+/).filter((w) => w.length >= 3 && !serviceWords.has(w)));
        if (incomingWords.some((w) => fqWords.has(w))) {
          return {
            text: `${item.answer}${emoji} Se quiser, posso ver os horários livres para ${service.name}.`,
            handover: false,
          };
        }
      }
    }
  }

  if (/(preparo|preparacao|antes|raspar|lamina|cera)/.test(q) && k?.preparation) {
    return {
      text: `Sobre o preparo para ${service.name}: ${k.preparation}${emoji}`,
      handover: false,
    };
  }

  if (/(cuidado|pos|depois|sol)/.test(q) && service.aftercare?.trim()) {
    return {
      text: `Cuidados após ${service.name}: ${service.aftercare.trim()}${emoji}`,
      handover: false,
    };
  }

  if (/(contraindicac|restric|quem nao pode)/.test(q) && k?.contraindications) {
    return {
      text: `Sobre restrições para ${service.name}: ${k.contraindications}${emoji} Em caso de dúvida específica, nossa profissional avalia antes.`,
      handover: false,
    };
  }

  if (/(quantas sessoes|qts sessoes|intervalo|durabilidade|resultado|sessoes)/.test(q) && k?.sessionsInfo) {
    return {
      text: `Sobre sessões e resultados de ${service.name}: ${k.sessionsInfo}${emoji}`,
      handover: false,
    };
  }

  if (k?.howItWorks) {
    const extra = k.sessionsInfo ? ` ${k.sessionsInfo}` : "";
    return {
      text: `${service.name}: ${k.howItWorks}${extra}${emoji} Quer saber valores ou horários disponíveis?`,
      handover: false,
    };
  }

  if (service.description?.trim()) {
    return {
      text: `${service.name}: ${service.description.trim()}${emoji} Se quiser detalhes técnicos específicos, nossa equipe te orienta com prazer.`,
      handover: false,
    };
  }

  return {
    text: `Para passar todos os detalhes técnicos de ${service.name} certinho, vou pedir para nossa profissional te orientar.${emoji}`,
    handover: false,
  };
}
