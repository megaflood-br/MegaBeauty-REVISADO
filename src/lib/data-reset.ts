export const RESET_CONFIRMATION_PHRASE = "LIMPAR DADOS";

export type DataResetGroup = "operacional" | "cadastros";

export const DATA_RESET_SCOPES = [
  {
    id: "agenda",
    group: "operacional",
    label: "Agenda e bloqueios",
    description: "Agendamentos, itens agendados e bloqueios de horário.",
    requires: [] as readonly string[],
  },
  {
    id: "comandas",
    group: "operacional",
    label: "Comandas",
    description: "Comandas abertas e fechadas, descontos e itens lançados.",
    requires: [] as readonly string[],
  },
  {
    id: "financeiro",
    group: "operacional",
    label: "Financeiro e caixa",
    description: "Lançamentos de receitas e despesas (mantém contas e formas de pagamento).",
    requires: [] as readonly string[],
  },
  {
    id: "comissoes",
    group: "operacional",
    label: "Comissões e metas",
    description: "Histórico de comissões (pendentes e pagas) e metas de profissionais.",
    requires: [] as readonly string[],
  },
  {
    id: "movimentacoes_estoque",
    group: "operacional",
    label: "Histórico de estoque",
    description: "Movimentações de entrada/saída e solicitações (mantém os produtos cadastrados).",
    requires: [] as readonly string[],
  },
  {
    id: "notas_fiscais",
    group: "operacional",
    label: "Notas fiscais",
    description: "Notas fiscais emitidas, canceladas e rascunhos (NFS-e e NFC-e).",
    requires: [] as readonly string[],
  },
  {
    id: "atendimento",
    group: "operacional",
    label: "Conversas e marketing",
    description: "Conversas do WhatsApp, campanhas de marketing, disparos e posts.",
    requires: [] as readonly string[],
  },
  {
    id: "fornecedores",
    group: "operacional",
    label: "Pedidos a fornecedores",
    description: "Histórico de pedidos enviados pelo salão aos fornecedores.",
    requires: [] as readonly string[],
  },
  {
    id: "clientes",
    group: "cadastros",
    label: "Clientes, anamneses e cashback",
    description: "Cadastro completo de clientes, fichas preenchidas e extrato de cashback.",
    requires: ["agenda", "comandas"] as readonly string[],
  },
  {
    id: "servicos",
    group: "cadastros",
    label: "Serviços e categorias",
    description: "Catálogo de serviços, categorias, receitas de consumo e regras por serviço.",
    requires: ["agenda"] as readonly string[],
  },
  {
    id: "produtos",
    group: "cadastros",
    label: "Produtos, lotes e categorias",
    description: "Catálogo de produtos, categorias e lotes de validade.",
    requires: ["movimentacoes_estoque"] as readonly string[],
  },
  {
    id: "equipe",
    group: "cadastros",
    label: "Equipe (profissionais)",
    description: "Cadastro de profissionais e comissões individuais (mantém os logins de usuários).",
    requires: ["agenda", "comissoes"] as readonly string[],
  },
  {
    id: "pacotes",
    group: "cadastros",
    label: "Pacotes (modelos e vendidos)",
    description: "Pacotes cadastrados, pacotes vendidos a clientes e histórico de sessões.",
    requires: [] as readonly string[],
  },
  {
    id: "promocoes",
    group: "cadastros",
    label: "Promoções",
    description: "Regras promocionais cadastradas para serviços e produtos.",
    requires: [] as readonly string[],
  },
  {
    id: "documentacao",
    group: "cadastros",
    label: "Documentação, POPs e checklists",
    description: "Documentos enviados, POPs, modelos de anamnese e checklists da equipe.",
    requires: [] as readonly string[],
  },
] as const;

export type DataResetScopeDef = (typeof DATA_RESET_SCOPES)[number];
export type DataResetScopeId = DataResetScopeDef["id"];
export type DataResetCounts = Record<DataResetScopeId, number>;

const SCOPE_SET = new Set<string>(DATA_RESET_SCOPES.map((s) => s.id));
const SCOPE_BY_ID = new Map<DataResetScopeId, DataResetScopeDef>(
  DATA_RESET_SCOPES.map((s) => [s.id, s]),
);

export const OPERATIONAL_RESET_SCOPES: DataResetScopeId[] = DATA_RESET_SCOPES.filter(
  (s) => s.group === "operacional",
).map((s) => s.id);

export const ALL_RESET_SCOPES: DataResetScopeId[] = DATA_RESET_SCOPES.map((s) => s.id);

export function isDataResetScopeId(value: string): value is DataResetScopeId {
  return SCOPE_SET.has(value);
}

/** Filters an arbitrary string array down to valid unique scope IDs. */
export function normalizeResetScopes(raw: readonly unknown[]): DataResetScopeId[] {
  const result: DataResetScopeId[] = [];
  const seen = new Set<DataResetScopeId>();
  for (const item of raw) {
    const id = String(item ?? "").trim();
    if (isDataResetScopeId(id) && !seen.has(id)) {
      seen.add(id);
      result.push(id);
    }
  }
  return result;
}

/**
 * Expands selected scopes to include all required foreign-key dependencies
 * (transitively) so partial deletions never fail referential integrity checks.
 */
export function expandResetScopes(selected: readonly DataResetScopeId[]): DataResetScopeId[] {
  const expanded = new Set<DataResetScopeId>();
  const queue = [...selected];
  while (queue.length > 0) {
    const current = queue.shift()!;
    if (expanded.has(current)) continue;
    expanded.add(current);
    const def = SCOPE_BY_ID.get(current);
    if (!def) continue;
    for (const req of def.requires) {
      if (isDataResetScopeId(req) && !expanded.has(req)) {
        queue.push(req);
      }
    }
  }
  return DATA_RESET_SCOPES.map((s) => s.id).filter((id) => expanded.has(id));
}

/**
 * Maps each required dependency scope to the labels of currently-selected parent
 * scopes that require it (used in the UI to lock and explain auto-selected items).
 */
export function dependencyReasons(
  selected: readonly DataResetScopeId[],
): Partial<Record<DataResetScopeId, string[]>> {
  const selectedSet = new Set(selected);
  const reasons: Partial<Record<DataResetScopeId, string[]>> = {};
  for (const def of DATA_RESET_SCOPES) {
    if (!selectedSet.has(def.id)) continue;
    for (const req of def.requires) {
      if (!isDataResetScopeId(req)) continue;
      const list = reasons[req] ?? [];
      if (!list.includes(def.label)) list.push(def.label);
      reasons[req] = list;
    }
  }
  return reasons;
}

export function isValidResetConfirmation(raw: unknown): boolean {
  return (
    String(raw ?? "")
      .trim()
      .replace(/\s+/g, " ")
      .toUpperCase() === RESET_CONFIRMATION_PHRASE
  );
}

export function emptyDataResetCounts(): DataResetCounts {
  return {
    agenda: 0,
    comandas: 0,
    financeiro: 0,
    comissoes: 0,
    movimentacoes_estoque: 0,
    notas_fiscais: 0,
    atendimento: 0,
    fornecedores: 0,
    clientes: 0,
    servicos: 0,
    produtos: 0,
    equipe: 0,
    pacotes: 0,
    promocoes: 0,
    documentacao: 0,
  };
}
