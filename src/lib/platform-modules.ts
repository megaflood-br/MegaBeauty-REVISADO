export const PLATFORM_MODULES = [
  {
    key: "aiAssistant",
    label: "Assistente IA",
    group: "Salão",
    planConfigurable: true,
    description: "Assistente inteligente para consultar agenda, estoque, faturamento e responder dúvidas da operação do salão.",
    areaHint: "/ia",
  },
  {
    key: "atendimento",
    label: "Atendimento",
    group: "Salão",
    planConfigurable: true,
    description: "Caixa de entrada de conversas do WhatsApp para atendimento humano e acompanhamento de clientes.",
    areaHint: "/atendimento e /app",
  },
  {
    key: "virtualReceptionist",
    label: "Recepcionista Virtual",
    group: "Salão",
    planConfigurable: true,
    description: "Atendente virtual no WhatsApp com agendamento automático, consulta de horários, preços e transferência para humanos.",
    areaHint: "/recepcionista e /app",
  },
  {
    key: "anamnesis",
    label: "Anamnese",
    group: "Salão",
    planConfigurable: true,
    description: "Fichas digitais de anamnese personalizáveis com envio de link e assinatura da cliente.",
    areaHint: "/anamneses e /app",
  },
  {
    key: "documentation",
    label: "Documentação",
    group: "Salão",
    planConfigurable: true,
    description: "Gestão de documentos do salão, POPs, alvarás, certificados e prazos de validade.",
    areaHint: "/documentacao e /app",
  },
  {
    key: "checklists",
    label: "Checklists",
    group: "Salão",
    planConfigurable: true,
    description: "Criação de listas de rotinas diárias, semanais, mensais ou avulsas vinculadas às profissionais com acompanhamento de conclusão.",
    areaHint: "/checklists e /app",
  },
  {
    key: "goals",
    label: "Metas",
    group: "Salão",
    planConfigurable: true,
    description: "Definição e acompanhamento de metas individuais e da equipe por faturamento, atendimentos e vendas.",
    areaHint: "/metas e /app",
  },
  {
    key: "fiscalInvoices",
    label: "Notas Fiscais",
    group: "Salão",
    planConfigurable: true,
    description: "Emissão, controle e acompanhamento de notas fiscais de serviço (NFS-e) e produto (NFC-e).",
    areaHint: "/notas e /app",
  },
  {
    key: "promotions",
    label: "Promoções",
    group: "Salão",
    planConfigurable: true,
    description: "Regras promocionais por serviço, produto, período e dias da semana aplicadas automaticamente na agenda e comanda.",
    areaHint: "/promocoes e /app",
  },
  {
    key: "suppliers",
    label: "Fornecedores",
    group: "Salão",
    planConfigurable: true,
    description: "Catálogo de fornecedores parceiros, pedidos de reposição e alertas de estoque baixo.",
    areaHint: "/fornecedores e /app",
  },
  {
    key: "marketing",
    label: "Marketing",
    group: "Salão",
    planConfigurable: true,
    description: "Campanhas de reativação, listas de clientes, mensagens automáticas, Estúdio de Artes IA e Planner de Postagens.",
    areaHint: "/marketing e /app",
  },
  {
    key: "packages",
    label: "Pacotes de Serviços e Produtos",
    group: "Salão",
    planConfigurable: true,
    description: "Venda de pacotes com múltiplas sessões/itens, controle de saldo do cliente e baixa automática nas comandas.",
    areaHint: "/pacotes e /comandas",
  },
  {
    key: "reopenComandas",
    label: "Reabertura de Comandas Fechadas",
    group: "Salão",
    planConfigurable: true,
    description: "Permite que administradores reabram comandas fechadas com estorno seguro de caixa, estoque, comissões e pacotes.",
    areaHint: "/comandas",
  },
  {
    key: "agendaBlocks",
    label: "Bloqueio de Horários na Agenda",
    group: "Salão",
    planConfigurable: true,
    description: "Criação e gestão de bloqueios de agenda por profissional (almoço, folga, compromisso) na grade diária.",
    areaHint: "/agenda",
  },
  {
    key: "aiMarketingStudio",
    label: "Estúdio de Artes com IA",
    group: "Salão",
    planConfigurable: true,
    description: "Geração automática de artes promocionais e legendas puxando serviços, preços, datas e marca do salão.",
    areaHint: "/marketing (Estúdio IA)",
  },
  {
    key: "instagramPublish",
    label: "Publicação Direta no Instagram",
    group: "Salão",
    planConfigurable: true,
    description: "Conexão OAuth da conta Instagram Business do salão e postagem direta no Feed e nos Stories pela plataforma.",
    areaHint: "/marketing (Estúdio IA e Planner)",
  },
  {
    key: "marketingPlanner",
    label: "Planner de Postagens",
    group: "Salão",
    planConfigurable: true,
    description: "Calendário editorial mensal de postagens para Feed e Stories com agendamento, datas comemorativas e publicação automática no Instagram.",
    areaHint: "/marketing (Planner)",
  },
  {
    key: "marketingWhatsappLine",
    label: "WhatsApp de Marketing (Número B)",
    group: "Salão",
    planConfigurable: true,
    description: "Segunda conexão WhatsApp (Número B) dedicada a campanhas promocionais, reativação de clientes e atendimento separado do chip oficial.",
    areaHint: "/configuracoes (WhatsApp) e /marketing",
  },
  {
    key: "webImageSearch",
    label: "Busca Automática de Fotos na Internet",
    group: "Global",
    planConfigurable: false,
    description: "Pesquisa direta de imagens na internet (sem gastar tokens de IA) ao cadastrar serviços, estoque e catálogo do fornecedor.",
    areaHint: "/servicos, /estoque e /fornecedor",
  },
  {
    key: "onboardingTours",
    label: "Tour de Primeiros Acessos",
    group: "Global",
    planConfigurable: false,
    description: "Guias interativos passo a passo para novos salões, fornecedores e parceiros na primeira visita.",
    areaHint: "Salão, Fornecedor e Parceiro",
  },
  {
    key: "mobileApp",
    label: "Aplicativo Celular (App & API Mobile)",
    group: "Global",
    planConfigurable: true,
    description: "Experiência nativa de aplicativo móvel instalável (/app) com navegação inferior, sheets rápidos e API REST autenticada.",
    areaHint: "/app e /api/mobile/*",
  },
  {
    key: "supplierBulkImport",
    label: "Importação em Massa (Planilha e XML NF-e)",
    group: "Fornecedor",
    planConfigurable: false,
    description: "Importação de catálogo de fornecedores via Excel/CSV de qualquer ERP ou arquivos XML de Nota Fiscal (NF-e).",
    areaHint: "/fornecedor",
  },
  {
    key: "partnerMarketingDrive",
    label: "Drive de Marketing para Parceiros",
    group: "Parceiro",
    planConfigurable: false,
    description: "Biblioteca de artes, vídeos e PDFs enviados pela plataforma para os parceiros baixarem com aplicação automática do próprio logo.",
    areaHint: "/plataforma/materiais e /parceiro/materiais",
  },
] as const;

export type PlatformModuleDef = (typeof PLATFORM_MODULES)[number];
export type PlatformModuleKey = PlatformModuleDef["key"];
export type PlatformModuleGroup = PlatformModuleDef["group"];
export type PlatformModulesConfig = Record<PlatformModuleKey, boolean>;

export const PLAN_CONFIGURABLE_MODULES: PlatformModuleDef[] = PLATFORM_MODULES.filter(
  (item) => item.planConfigurable,
);

export const PLATFORM_MODULE_GROUPS: PlatformModuleGroup[] = [
  "Salão",
  "Fornecedor",
  "Parceiro",
  "Global",
];

export const PANEL_PATH_TO_MODULE: Record<string, PlatformModuleKey> = {
  "/ia": "aiAssistant",
  "/atendimento": "atendimento",
  "/recepcionista": "virtualReceptionist",
  "/pacotes": "packages",
  "/anamneses": "anamnesis",
  "/documentacao": "documentation",
  "/checklists": "checklists",
  "/metas": "goals",
  "/notas": "fiscalInvoices",
  "/promocoes": "promotions",
  "/fornecedores": "suppliers",
  "/marketing": "marketing",
};

export function moduleKeyForPanelPath(pathname: string): PlatformModuleKey | null {
  if (!pathname) return null;
  for (const [prefix, key] of Object.entries(PANEL_PATH_TO_MODULE)) {
    if (pathname === prefix || pathname.startsWith(`${prefix}/`)) {
      return key;
    }
  }
  return null;
}

export function defaultPlatformModules(): PlatformModulesConfig {
  const out = {} as PlatformModulesConfig;
  for (const def of PLATFORM_MODULES) {
    out[def.key] = true;
  }
  return out;
}

export function isPlatformModuleKey(value: string): value is PlatformModuleKey {
  return PLATFORM_MODULES.some((item) => item.key === value);
}

export function parsePlatformModules(raw: string | null | undefined): PlatformModulesConfig {
  const base = defaultPlatformModules();
  if (!raw || typeof raw !== "string") return base;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return base;
    const record = parsed as Record<string, unknown>;
    for (const def of PLATFORM_MODULES) {
      if (typeof record[def.key] === "boolean") {
        base[def.key] = record[def.key] as boolean;
      }
    }
  } catch {
    return base;
  }
  return base;
}

export function serializePlatformModules(
  current: PlatformModulesConfig,
  patch?: Partial<Record<PlatformModuleKey, boolean>>,
): string {
  const next: PlatformModulesConfig = { ...defaultPlatformModules(), ...current };
  if (patch) {
    for (const def of PLATFORM_MODULES) {
      if (typeof patch[def.key] === "boolean") {
        next[def.key] = patch[def.key] as boolean;
      }
    }
  }
  return JSON.stringify(next);
}

export function parsePlanModules(raw: string | null | undefined): PlatformModulesConfig {
  return parsePlatformModules(raw);
}

export function serializePlanModules(
  selection: Partial<Record<PlatformModuleKey, boolean>>,
): string {
  const out: Partial<Record<PlatformModuleKey, boolean>> = {};
  for (const def of PLAN_CONFIGURABLE_MODULES) {
    out[def.key] = selection[def.key] !== false;
  }
  return JSON.stringify(out);
}

/**
 * Combines global platform module switches with the salon's subscription plan
 * module switches. A module is available only when enabled in BOTH places.
 * Disabling `marketing` also disables its sub-features.
 */
export function mergePlanWithGlobalModules(
  globalModules: PlatformModulesConfig,
  planModules: PlatformModulesConfig,
): PlatformModulesConfig {
  const effective = defaultPlatformModules();
  for (const def of PLATFORM_MODULES) {
    const globalOn = globalModules[def.key] !== false;
    const planOn = def.planConfigurable ? planModules[def.key] !== false : true;
    effective[def.key] = globalOn && planOn;
  }
  if (!effective.marketing) {
    effective.aiMarketingStudio = false;
    effective.instagramPublish = false;
    effective.marketingPlanner = false;
  }
  return effective;
}

export function countEnabledPlanModules(config: PlatformModulesConfig): { enabled: number; total: number } {
  const total = PLAN_CONFIGURABLE_MODULES.length;
  let enabled = 0;
  for (const def of PLAN_CONFIGURABLE_MODULES) {
    if (config[def.key] !== false) enabled += 1;
  }
  return { enabled, total };
}

export function isModuleEnabled(config: PlatformModulesConfig, key: PlatformModuleKey): boolean {
  return config[key] !== false;
}

export function countEnabledModules(config: PlatformModulesConfig): { enabled: number; total: number } {
  const total = PLATFORM_MODULES.length;
  let enabled = 0;
  for (const def of PLATFORM_MODULES) {
    if (config[def.key] !== false) enabled += 1;
  }
  return { enabled, total };
}

export function moduleDisabledMessage(
  key: PlatformModuleKey,
  reason: "global" | "plan" = "global",
  planName?: string,
): string {
  const def = PLATFORM_MODULES.find((item) => item.key === key);
  const name = def ? def.label : "Este módulo";
  if (reason === "plan") {
    return planName
      ? `${name} não está incluído no seu plano atual (${planName}).`
      : `${name} não está incluído no seu plano atual.`;
  }
  return `${name} está desativado pelo administrador da plataforma.`;
}
