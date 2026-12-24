import { publicAppOrigin } from "@/lib/public-url";

export const WHATSAPP_TABS = [
  { id: "inbox", label: "Inbox", description: "Conversas do número do salão." },
  { id: "campanhas", label: "Campanhas", description: "Mensagens automáticas de aniversário, lembrete, retorno e cobrança." },
  { id: "conexao", label: "Conexão", description: "QR Code da Evolution ou API oficial da Meta." },
] as const;

export type WhatsAppTab = (typeof WHATSAPP_TABS)[number]["id"];

export function isWhatsAppTab(value: string | undefined): value is WhatsAppTab {
  return WHATSAPP_TABS.some((tab) => tab.id === value);
}

export function parseWhatsAppTab(value?: string | null): WhatsAppTab {
  return value && isWhatsAppTab(value) ? value : "inbox";
}

export const CAMPAIGN_TRIGGERS = [
  "INFORMED",
  "APPOINTMENT_CONFIRMED",
  "APPOINTMENT_RESCHEDULED",
  "APPOINTMENT_CANCELLED",
  "APPOINTMENT_IN_PROGRESS",
  "APPOINTMENT_COMPLETED",
  "APPOINTMENT_NO_SHOW",
  "REMINDER",
  "PIN",
  "BIRTHDAY",
  "WINBACK",
  "NURTURE",
  "RETURN",
  "WELCOME",
  "BOOK_ONLINE",
  "CASHBACK",
  "PACKAGE_EXPIRING",
  "CHARGE",
  "REVIEW",
] as const;

export type CampaignTrigger = (typeof CAMPAIGN_TRIGGERS)[number];

export type CampaignCategory = "agendamento" | "relacionamento";

export const CAMPAIGN_SECTIONS: { id: CampaignCategory; title: string; description: string }[] = [
  {
    id: "agendamento",
    title: "Avisos de agendamento",
    description: "Mensagens automáticas disparadas ao marcar, confirmar, remarcar, iniciar, concluir ou cancelar horários.",
  },
  {
    id: "relacionamento",
    title: "Relacionamento, retorno e cobrança",
    description: "Campanhas automáticas para aniversário, boas-vindas, pós-atendimento, retorno e cobranças.",
  },
];

export type CampaignDispatchRoute = "primary" | "marketing";

/**
 * Triggers promocionais / de reativação que devem sair pelo WhatsApp de Marketing (Número B)
 * respeitando opt-out global, limite diário conservador e pausa automática.
 * Todos os demais triggers são transacionais e permanecem estritamente no WhatsApp Oficial (Número A).
 */
export const PROMOTIONAL_CAMPAIGN_TRIGGERS: readonly CampaignTrigger[] = [
  "WINBACK",
  "RETURN",
  "BIRTHDAY",
  "NURTURE",
  "PACKAGE_EXPIRING",
  "BOOK_ONLINE",
] as const;

export function isPromotionalCampaignTrigger(value: string): boolean {
  const normalized = normalizeCampaignTrigger(value);
  return normalized ? (PROMOTIONAL_CAMPAIGN_TRIGGERS as readonly string[]).includes(normalized) : false;
}

export function campaignPreferredLine(value: string): CampaignDispatchRoute {
  return isPromotionalCampaignTrigger(value) ? "marketing" : "primary";
}

export type CampaignDefinition = {
  trigger: CampaignTrigger;
  category: CampaignCategory;
  title: string;
  description: string;
  icon: string;
  defaultActive: boolean;
  template: string;
};

const LEGACY_TRIGGERS: Record<string, CampaignTrigger> = {
  APPOINTMENT_CREATED: "INFORMED",
  REMINDER: "REMINDER",
  INACTIVE: "WINBACK",
};

export function normalizeCampaignTrigger(value: string): CampaignTrigger | null {
  if ((CAMPAIGN_TRIGGERS as readonly string[]).includes(value)) return value as CampaignTrigger;
  return LEGACY_TRIGGERS[value] ?? null;
}

export function appointmentStatusTrigger(status: string): CampaignTrigger {
  switch (status) {
    case "CONFIRMED":
      return "APPOINTMENT_CONFIRMED";
    case "IN_PROGRESS":
      return "APPOINTMENT_IN_PROGRESS";
    case "COMPLETED":
      return "APPOINTMENT_COMPLETED";
    case "CANCELLED":
      return "APPOINTMENT_CANCELLED";
    case "NO_SHOW":
      return "APPOINTMENT_NO_SHOW";
    case "PENDING":
    case "AI_BOOKED":
    default:
      return "INFORMED";
  }
}

export const CAMPAIGN_CATALOG: CampaignDefinition[] = [
  {
    trigger: "INFORMED",
    category: "agendamento",
    title: "Novo agendamento",
    description: "Envie um aviso automático assim que um novo horário for marcado no salão ou pelo agendamento online.",
    icon: "calendarPlus",
    defaultActive: true,
    template: "Oi {{nome}}! Seu horário no {{salao}} está marcado para {{data}} às {{hora}}{{profissional}}. Responda SIM para confirmar.",
  },
  {
    trigger: "APPOINTMENT_CONFIRMED",
    category: "agendamento",
    title: "Agendamento confirmado",
    description: "Avise o cliente automaticamente no WhatsApp quando o agendamento for confirmado na agenda.",
    icon: "calendar",
    defaultActive: true,
    template: "Oi {{nome}}! Seu agendamento no {{salao}} ({{servico}}{{profissional}} em {{data}} às {{hora}}) foi confirmado. Te esperamos!",
  },
  {
    trigger: "APPOINTMENT_RESCHEDULED",
    category: "agendamento",
    title: "Agendamento remarcado",
    description: "Notifique o cliente automaticamente quando a data, o horário ou o profissional do agendamento for alterado.",
    icon: "calendarClock",
    defaultActive: true,
    template: "Oi {{nome}}! Seu agendamento no {{salao}} ({{servico}}{{profissional}}) foi remarcado para {{data}} às {{hora}}. Qualquer dúvida, é só responder por aqui.",
  },
  {
    trigger: "APPOINTMENT_CANCELLED",
    category: "agendamento",
    title: "Agendamento cancelado",
    description: "Avise o cliente automaticamente quando o agendamento for cancelado na agenda e facilite a remarcação.",
    icon: "calendarX",
    defaultActive: true,
    template: "Oi {{nome}}! Informamos que o seu agendamento no {{salao}} ({{servico}}{{profissional}} em {{data}} às {{hora}}) foi cancelado. Se quiser remarcar um novo horário, é só responder esta mensagem.",
  },
  {
    trigger: "APPOINTMENT_IN_PROGRESS",
    category: "agendamento",
    title: "Atendimento iniciado",
    description: "Envie uma mensagem automática quando o agendamento mudar para o status Em atendimento.",
    icon: "playCircle",
    defaultActive: true,
    template: "Oi {{nome}}! Seu atendimento no {{salao}} ({{servico}}{{profissional}} em {{data}} às {{hora}}) foi iniciado. Bom atendimento!",
  },
  {
    trigger: "APPOINTMENT_COMPLETED",
    category: "agendamento",
    title: "Atendimento concluído",
    description: "Avise o cliente automaticamente quando o atendimento for marcado como concluído na agenda.",
    icon: "checkCircle",
    defaultActive: true,
    template: "Oi {{nome}}! Seu atendimento no {{salao}} ({{servico}}{{profissional}} em {{data}} às {{hora}}) foi concluído. Obrigado pela visita e até a próxima!",
  },
  {
    trigger: "APPOINTMENT_NO_SHOW",
    category: "agendamento",
    title: "Não comparecimento",
    description: "Avise o cliente quando o agendamento for marcado como Não compareceu e convide para remarcar.",
    icon: "userX",
    defaultActive: true,
    template: "Oi {{nome}}! Registramos que você não pôde comparecer ao agendamento no {{salao}} ({{servico}}{{profissional}} em {{data}} às {{hora}}). Se quiser remarcar para outro dia, é só responder por aqui.",
  },
  {
    trigger: "REMINDER",
    category: "agendamento",
    title: "Evite esquecimentos",
    description: "Lembrete no dia anterior, só para quem já conversou neste WhatsApp. Pede um 1 de confirmação para proteger o número.",
    icon: "bell",
    defaultActive: true,
    template:
      "{Oi|Olá|Oi oi} {{nome}}! {Passando para lembrar|Só lembrando} do seu horário amanhã às {{hora}} no {{salao}}{{profissional}}. Pode me responder com 1 para confirmar?",
  },
  {
    trigger: "PIN",
    category: "agendamento",
    title: "Enviar código PIN",
    description: "Envie o código PIN pelo WhatsApp, facilitando o acesso ao agendamento online.",
    icon: "key",
    defaultActive: true,
    template: "Seu código PIN do {{salao}} é {{pin}}. Use para acessar o agendamento online.",
  },
  {
    trigger: "BIRTHDAY",
    category: "relacionamento",
    title: "Parabenize seus clientes",
    description: "Reforce o laço com seus clientes e receba o quanto eles são especiais. Envie uma mensagem automática parabenizando o aniversariante do dia.",
    icon: "gift",
    defaultActive: false,
    template: "Oi {{nome}}! Feliz aniversário! 🎉 O {{salao}} preparou um mimo para você. Que tal comemorar com a gente?",
  },
  {
    trigger: "WINBACK",
    category: "relacionamento",
    title: "Reconquiste clientes",
    description: "Já faz um tempo que o cliente não vem? Recupere quem sumiu com uma campanha para quem não retornou depois de um período.",
    icon: "user",
    defaultActive: true,
    template: "Sentimos sua falta, {{nome}}! Que tal um horário esta semana no {{salao}}? Temos novidades para você.",
  },
  {
    trigger: "NURTURE",
    category: "relacionamento",
    title: "Cuide dos relacionamentos",
    description: "Fortaleça o relacionamento enviando uma mensagem depois do atendimento. Essas mensagens vão apenas para o agendamento concluído.",
    icon: "heart",
    defaultActive: false,
    template: "Oi {{nome}}, obrigado por vir ao {{salao}}! Qualquer coisa é só chamar. Foi um prazer te atender.",
  },
  {
    trigger: "RETURN",
    category: "relacionamento",
    title: "Garanta retornos",
    description: "Já passou o tempo e está na hora do cliente voltar para fazer de novo o serviço. Esta campanha lembra quem ainda não retornou.",
    icon: "rotate",
    defaultActive: true,
    template: "Oi {{nome}}! Já está na hora de retocar no {{salao}}. Quer que eu reserve um horário para você?",
  },
  {
    trigger: "WELCOME",
    category: "relacionamento",
    title: "Boas-vindas a novos clientes",
    description: "Que tal dar boas-vindas e oferecer um desconto no primeiro atendimento? Esta campanha é enviada no cadastro ou na primeira compra.",
    icon: "sparkles",
    defaultActive: false,
    template: "Bem-vindo ao {{salao}}, {{nome}}! Que bom ter você com a gente. Qualquer dúvida, é só responder esta mensagem.",
  },
  {
    trigger: "BOOK_ONLINE",
    category: "relacionamento",
    title: "Convide o cliente para agendar online",
    description: "Incentive o cliente a marcar sozinho pelo link. Esta campanha envia o endereço do agendamento online.",
    icon: "link",
    defaultActive: false,
    template: "Oi {{nome}}! Agora você agenda no {{salao}} pelo celular: {{link}}",
  },
  {
    trigger: "CASHBACK",
    category: "relacionamento",
    title: "Cashback",
    description: "Envie ao cliente uma mensagem avisando o saldo ou a atualização de cashback.",
    icon: "coins",
    defaultActive: false,
    template: "Oi {{nome}}! Você ganhou {{valor}} de cashback no {{salao}}. Use no próximo horário!",
  },
  {
    trigger: "PACKAGE_EXPIRING",
    category: "relacionamento",
    title: "Pacote expirando",
    description: "Avise o cliente que o pacote está acabando ou perto do vencimento.",
    icon: "package",
    defaultActive: false,
    template: "Oi {{nome}}, seu pacote {{servico}} no {{salao}} está acabando. Vamos renovar?",
  },
  {
    trigger: "CHARGE",
    category: "relacionamento",
    title: "Realize cobranças",
    description: "Se o cliente deixou uma comanda em aberto, cobre com uma mensagem automática pedindo para quitar.",
    icon: "receipt",
    defaultActive: false,
    template: "Oi {{nome}}, ficou um valor de {{valor}} em aberto no {{salao}}. Quando puder, a gente acerta?",
  },
  {
    trigger: "REVIEW",
    category: "relacionamento",
    title: "Solicite avaliações dos clientes",
    description: "Peça um depoimento depois do atendimento e aumente a credibilidade do salão.",
    icon: "star",
    defaultActive: true,
    template: "Oi {{nome}}, gostou do atendimento no {{salao}}? Sua avaliação nos ajuda muito. Responde com uma nota de 1 a 5?",
  },
];

export const CAMPAIGN_VARIABLES = [
  { key: "nome", label: "Nome do cliente" },
  { key: "salao", label: "Nome do salão" },
  { key: "data", label: "Data" },
  { key: "hora", label: "Hora" },
  { key: "profissional", label: "Profissional" },
  { key: "servico", label: "Serviço ou pacote" },
  { key: "status", label: "Status do agendamento" },
  { key: "valor", label: "Valor" },
  { key: "link", label: "Link de agendamento" },
  { key: "pin", label: "Código PIN" },
] as const;

export function campaignByTrigger(trigger: string) {
  const id = normalizeCampaignTrigger(trigger);
  return CAMPAIGN_CATALOG.find((item) => item.trigger === id) ?? null;
}

export function renderCampaignTemplate(template: string, vars: Record<string, string | null | undefined>) {
  return template.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, key: string) => {
    const value = vars[key];
    if (key === "profissional") {
      const name = String(value ?? "").trim();
      return name ? ` com ${name}` : "";
    }
    return String(value ?? "").trim();
  }).replace(/\s{2,}/g, " ").trim();
}

export function bookingLink(publicAppUrl: string, slug: string) {
  const base = publicAppOrigin(publicAppUrl);
  return `${base}/agendar/${slug}`;
}

export function appointmentPin(appointmentId: string) {
  return appointmentId.replace(/[^a-zA-Z0-9]/g, "").slice(-4).toUpperCase() || "0000";
}

export function normalizeWhatsAppPhone(value: string) {
  let digits = value.replace(/\D/g, "");
  if (digits.startsWith("55") && digits.length >= 12) digits = digits.slice(2);
  return digits;
}

export function whatsappPhoneCandidates(value: string) {
  const local = normalizeWhatsAppPhone(value);
  const out = new Set<string>();
  if (local) out.add(local);
  if (local && !local.startsWith("55")) out.add(`55${local}`);
  return [...out];
}

export function toEvolutionNumber(value: string) {
  const local = normalizeWhatsAppPhone(value);
  if (!local) return "";
  return local.startsWith("55") ? local : `55${local}`;
}

export function evolutionSendFailure(error: unknown) {
  const raw = error instanceof Error ? error.message : "";
  if (/404/i.test(raw) || /not found/i.test(raw)) {
    return "WhatsApp não encontrou a conexão do salão. Abra Configurações → WhatsApp e leia o QR de novo.";
  }
  if (/401|403|unauthorized|forbidden/i.test(raw)) {
    return "A API do WhatsApp recusou a chave. Confira a integração Evolution na plataforma.";
  }
  if (raw) return `WhatsApp recusou o envio: ${raw}`;
  return "WhatsApp recusou o envio.";
}
