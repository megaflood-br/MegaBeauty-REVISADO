import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

export function slugify(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 48);
}

export function digitsOnly(value: string) {
  return value.replace(/\D/g, "");
}

export function normalizePhone(value: string | null | undefined) {
  return digitsOnly(value ?? "");
}

export const HIDDEN_PHONE_LABEL = "Telefone oculto";

export function formatPhoneBR(value: string | null | undefined) {
  if (!value) return "—";
  let digits = digitsOnly(value);
  if (digits.startsWith("55") && digits.length >= 12) digits = digits.slice(2);
  if (digits.length === 11) {
    return `+55 (${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  }
  if (digits.length === 10) {
    return `+55 (${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return value;
}

export function displayPhoneBR(value: string | null | undefined, hidden = false) {
  if (hidden) return HIDDEN_PHONE_LABEL;
  return formatPhoneBR(value);
}

export function redactPhone(value: string | null | undefined, hidden: boolean) {
  return hidden ? "" : value ?? "";
}

export function formAction<T>(fn: (formData: FormData) => Promise<T>) {
  return fn as (formData: FormData) => Promise<void>;
}

export function createClientKey() {
  if (typeof globalThis !== "undefined" && typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }
  return `k_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}
