export const CHECKLIST_FREQUENCIES = [
  { value: "DAILY", label: "Diário", hint: "Reinicia todo dia" },
  { value: "WEEKLY", label: "Semanal", hint: "Reinicia toda segunda-feira" },
  { value: "MONTHLY", label: "Mensal", hint: "Reinicia todo mês" },
  { value: "ONCE", label: "Avulso", hint: "Execução única" },
] as const;

export type ChecklistFrequency = (typeof CHECKLIST_FREQUENCIES)[number]["value"];

export const CHECKLIST_CATEGORIES = [
  { value: "ABERTURA", label: "Abertura" },
  { value: "HIGIENE", label: "Higienização" },
  { value: "ATENDIMENTO", label: "Atendimento" },
  { value: "FECHAMENTO", label: "Fechamento" },
  { value: "ROTINA", label: "Rotina geral" },
] as const;

export type ChecklistCategory = (typeof CHECKLIST_CATEGORIES)[number]["value"];

export const CHECKLIST_FREQUENCY_LABEL: Record<string, string> = Object.fromEntries(
  CHECKLIST_FREQUENCIES.map((item) => [item.value, item.label]),
);

export const CHECKLIST_CATEGORY_LABEL: Record<string, string> = Object.fromEntries(
  CHECKLIST_CATEGORIES.map((item) => [item.value, item.label]),
);

export const CHECKLIST_STARTER_TEMPLATES: {
  title: string;
  category: ChecklistCategory;
  frequency: ChecklistFrequency;
  dueTime: string;
  description: string;
  items: string[];
}[] = [
  {
    title: "Abertura do salão",
    category: "ABERTURA",
    frequency: "DAILY",
    dueTime: "09:00",
    description: "Conferência inicial antes de receber a primeira cliente do dia.",
    items: [
      "Ligar iluminação, ar-condicionado e som ambiente",
      "Conferir limpeza da recepção, lavatórios e bancadas",
      "Separar toalhas limpas e insumos do turno",
      "Revisar agendamentos confirmados do dia",
    ],
  },
  {
    title: "Higienização de estação",
    category: "HIGIENE",
    frequency: "DAILY",
    dueTime: "18:30",
    description: "Padrão sanitário de bancada, escovas e equipamentos.",
    items: [
      "Esterilizar alicates, tesouras e pentes utilizados",
      "Higienizar bancada, cadeira e espelho com álcool 70%",
      "Descartar materiais de uso único na lixeira apropriada",
      "Organizar produtos usados e sinalizar itens em falta",
    ],
  },
  {
    title: "Fechamento do dia",
    category: "FECHAMENTO",
    frequency: "DAILY",
    dueTime: "19:30",
    description: "Conferência final de caixa, comandas e equipamentos.",
    items: [
      "Verificar se todas as comandas do dia foram fechadas",
      "Conferir valores recebidos em dinheiro, Pix e maquininha",
      "Desligar chapinhas, secadores, autoclave e ar-condicionado",
      "Confirmar agendamentos do próximo dia",
    ],
  },
];

export function normalizeChecklistFrequency(raw?: string | null): ChecklistFrequency {
  const upper = String(raw ?? "").trim().toUpperCase();
  if (upper === "WEEKLY" || upper === "MONTHLY" || upper === "ONCE") return upper;
  return "DAILY";
}

export function normalizeChecklistCategory(raw?: string | null): ChecklistCategory {
  const upper = String(raw ?? "").trim().toUpperCase();
  if (
    upper === "ABERTURA" ||
    upper === "HIGIENE" ||
    upper === "ATENDIMENTO" ||
    upper === "FECHAMENTO"
  ) {
    return upper;
  }
  return "ROTINA";
}

/**
 * Computes the ISO week identifier (YYYY-Www) for a YYYY-MM-DD calendar date.
 */
export function isoWeekKey(dateStr: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) return `${dateStr.slice(0, 4)}-W01`;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  const dayNum = date.getUTCDay() || 7; // Mon=1 .. Sun=7
  date.setUTCDate(date.getUTCDate() + 4 - dayNum);
  const weekYear = date.getUTCFullYear();
  const yearStart = new Date(Date.UTC(weekYear, 0, 1));
  const weekNo = Math.ceil(((date.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${weekYear}-W${String(weekNo).padStart(2, "0")}`;
}

export function checklistPeriodKey(frequency: string, dateStr: string): string {
  const safeDate = /^\d{4}-\d{2}-\d{2}$/.test(dateStr) ? dateStr : new Date().toISOString().slice(0, 10);
  const norm = normalizeChecklistFrequency(frequency);
  if (norm === "ONCE") return "ONCE";
  if (norm === "MONTHLY") return safeDate.slice(0, 7);
  if (norm === "WEEKLY") return isoWeekKey(safeDate);
  return safeDate;
}

export function checklistPeriodLabel(frequency: string, dateStr: string): string {
  const safeDate = /^\d{4}-\d{2}-\d{2}$/.test(dateStr) ? dateStr : new Date().toISOString().slice(0, 10);
  const norm = normalizeChecklistFrequency(frequency);
  if (norm === "ONCE") return "Execução única";
  if (norm === "MONTHLY") {
    const [y, m] = safeDate.split("-");
    return `Mês ${m}/${y}`;
  }
  if (norm === "WEEKLY") {
    const wk = isoWeekKey(safeDate).split("-W")[1] ?? "01";
    return `Semana ${wk}`;
  }
  const [, m, d] = safeDate.split("-");
  return `${d}/${m}`;
}

export type ChecklistProgress = {
  done: number;
  total: number;
  requiredDone: number;
  requiredTotal: number;
  pct: number;
  isComplete: boolean;
};

export function computeChecklistProgress(
  items: { id: string; required: boolean }[],
  completedItemIds: ReadonlySet<string>,
): ChecklistProgress {
  const total = items.length;
  let done = 0;
  let requiredTotal = 0;
  let requiredDone = 0;

  for (const item of items) {
    const checked = completedItemIds.has(item.id);
    if (checked) done += 1;
    if (item.required) {
      requiredTotal += 1;
      if (checked) requiredDone += 1;
    }
  }

  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
  const isComplete =
    total > 0 && (requiredTotal > 0 ? requiredDone === requiredTotal : done === total);

  return { done, total, requiredDone, requiredTotal, pct, isComplete };
}
