import type { AppointmentStatus } from "@/lib/constants";

export const SYSTEM_AGENDA_COLOR_KEYS = [
  "CONFIRMED",
  "PENDING",
  "IN_PROGRESS",
  "CANCELLED",
  "COMPLETED",
  "OCCUPATION",
] as const;

export type SystemAgendaColorKey = (typeof SYSTEM_AGENDA_COLOR_KEYS)[number];

export type AgendaColorEntry = {
  name: string;
  label: string;
  color: string;
};

export type CustomAgendaColor = {
  id: string;
  name: string;
  label: string;
  color: string;
};

export type AgendaColorsConfig = {
  system: Record<SystemAgendaColorKey, AgendaColorEntry>;
  custom: CustomAgendaColor[];
};

/**
 * Default Belasis-style appointment colors:
 * - Verde -> Confirmado
 * - Azul -> Não confirmado
 * - Laranja -> Aguardando
 * - Vermelho -> Cancelado
 * - Cinza Azulado -> Faturado
 * - Cinza -> Ocupação
 */
export const DEFAULT_SYSTEM_AGENDA_COLORS: Record<SystemAgendaColorKey, AgendaColorEntry> = {
  CONFIRMED: {
    name: "Verde",
    label: "Confirmado",
    color: "#25C17B",
  },
  PENDING: {
    name: "Azul",
    label: "Não confirmado",
    color: "#1693F6",
  },
  IN_PROGRESS: {
    name: "Laranja",
    label: "Aguardando",
    color: "#FFA500",
  },
  CANCELLED: {
    name: "Vermelho",
    label: "Cancelado",
    color: "#F86B6B",
  },
  COMPLETED: {
    name: "Cinza Azulado",
    label: "Faturado",
    color: "#5D7684",
  },
  OCCUPATION: {
    name: "Cinza",
    label: "Ocupação",
    color: "#CBD5E1",
  },
};

export const CUSTOM_COLOR_PRESETS: { name: string; color: string }[] = [
  { name: "Roxo", color: "#8B5CF6" },
  { name: "Rosa", color: "#EC4899" },
  { name: "Amarelo", color: "#EAB308" },
  { name: "Turquesa", color: "#14B8A6" },
  { name: "Vinho", color: "#9F1239" },
  { name: "Azul Marinho", color: "#1D4ED8" },
  { name: "Verde Musgo", color: "#15803D" },
  { name: "Coral", color: "#F97316" },
  { name: "Lilás", color: "#A855F7" },
  { name: "Marrom", color: "#92400E" },
];

const HEX_RE = /^#([0-9A-Fa-f]{6}|[0-9A-Fa-f]{3})$/;

export function normalizeHexColor(value: unknown, fallback = "#1693F6"): string {
  const raw = String(value ?? "").trim();
  if (!HEX_RE.test(raw)) return fallback;
  if (raw.length === 4) {
    const [, r, g, b] = raw;
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return raw.toUpperCase();
}

export function isLightHexColor(hex: string): boolean {
  const clean = normalizeHexColor(hex, "#1693F6").slice(1);
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.72;
}

export function defaultAgendaColorsConfig(): AgendaColorsConfig {
  const system = {} as Record<SystemAgendaColorKey, AgendaColorEntry>;
  for (const key of SYSTEM_AGENDA_COLOR_KEYS) {
    system[key] = { ...DEFAULT_SYSTEM_AGENDA_COLORS[key] };
  }
  return { system, custom: [] };
}

export function sanitizeAgendaColorId(raw: unknown): string {
  const cleaned = String(raw ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
  return cleaned || `cor-${Date.now().toString(36)}`;
}

export function normalizeAgendaColorsConfig(input: unknown): AgendaColorsConfig {
  const base = defaultAgendaColorsConfig();
  if (!input || typeof input !== "object") return base;
  const record = input as Record<string, unknown>;

  if (record.system && typeof record.system === "object") {
    const sysInput = record.system as Record<string, unknown>;
    for (const key of SYSTEM_AGENDA_COLOR_KEYS) {
      const entry = sysInput[key];
      if (!entry || typeof entry !== "object") continue;
      const e = entry as Record<string, unknown>;
      const def = DEFAULT_SYSTEM_AGENDA_COLORS[key];
      const name = String(e.name ?? "").trim().slice(0, 40) || def.name;
      const label = String(e.label ?? "").trim().slice(0, 40) || def.label;
      const color = normalizeHexColor(e.color, def.color);
      base.system[key] = { name, label, color };
    }
  }

  if (Array.isArray(record.custom)) {
    const seen = new Set<string>();
    const custom: CustomAgendaColor[] = [];
    for (const rawItem of record.custom) {
      if (!rawItem || typeof rawItem !== "object") continue;
      const item = rawItem as Record<string, unknown>;
      const label = String(item.label ?? "").trim().slice(0, 40);
      const name = String(item.name ?? "").trim().slice(0, 40);
      if (!label && !name) continue;
      let id = sanitizeAgendaColorId(item.id || label || name);
      if (seen.has(id)) {
        let suffix = 2;
        while (seen.has(`${id}-${suffix}`)) suffix += 1;
        id = `${id}-${suffix}`;
      }
      seen.add(id);
      custom.push({
        id,
        name: name || label,
        label: label || name,
        color: normalizeHexColor(item.color, "#8B5CF6"),
      });
      if (custom.length >= 30) break;
    }
    base.custom = custom;
  }

  return base;
}

export function parseAgendaColorsConfig(raw?: string | null): AgendaColorsConfig {
  if (!raw || !raw.trim()) return defaultAgendaColorsConfig();
  try {
    return normalizeAgendaColorsConfig(JSON.parse(raw));
  } catch {
    return defaultAgendaColorsConfig();
  }
}

export function serializeAgendaColorsConfig(config: AgendaColorsConfig): string {
  return JSON.stringify(normalizeAgendaColorsConfig(config));
}

export function systemKeyForAppointmentStatus(status: AppointmentStatus | string): SystemAgendaColorKey {
  switch (status) {
    case "CONFIRMED":
      return "CONFIRMED";
    case "IN_PROGRESS":
      return "IN_PROGRESS";
    case "CANCELLED":
    case "NO_SHOW":
      return "CANCELLED";
    case "COMPLETED":
      return "COMPLETED";
    case "PENDING":
    case "AI_BOOKED":
    default:
      return "PENDING";
  }
}

export function resolveAppointmentColor(
  config: AgendaColorsConfig,
  status: AppointmentStatus | string,
  colorId?: string | null,
): {
  color: string;
  label: string;
  name: string;
  isCustom: boolean;
  textDark: boolean;
} {
  if (colorId) {
    const custom = config.custom.find((item) => item.id === colorId);
    if (custom) {
      return {
        color: custom.color,
        label: custom.label,
        name: custom.name,
        isCustom: true,
        textDark: isLightHexColor(custom.color),
      };
    }
  }
  const sysKey = systemKeyForAppointmentStatus(status);
  const entry = config.system[sysKey] ?? DEFAULT_SYSTEM_AGENDA_COLORS[sysKey];
  return {
    color: entry.color,
    label: status === "AI_BOOKED" ? "Agendado pela IA" : status === "NO_SHOW" ? "Não compareceu" : entry.label,
    name: entry.name,
    isCustom: false,
    textDark: isLightHexColor(entry.color),
  };
}

export function resolveBlockColor(config: AgendaColorsConfig): {
  color: string;
  label: string;
  name: string;
  textDark: boolean;
} {
  const entry = config.system.OCCUPATION ?? DEFAULT_SYSTEM_AGENDA_COLORS.OCCUPATION;
  return {
    color: entry.color,
    label: entry.label,
    name: entry.name,
    textDark: isLightHexColor(entry.color),
  };
}
