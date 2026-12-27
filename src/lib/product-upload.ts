import { mkdir, readFile, unlink, writeFile } from "fs/promises";
import path from "path";
import { randomBytes } from "crypto";

export function uploadRoot() {
  if (process.env.UPLOAD_DIR) return process.env.UPLOAD_DIR;
  const url = process.env.DATABASE_URL ?? "";
  const file = url.startsWith("file:") ? url.slice("file:".length) : "";
  if (file.includes("/data/")) return path.join(path.dirname(path.resolve(file)), "uploads");
  return path.join(process.cwd(), "data", "uploads");
}

function extFromMime(mime: string) {
  if (mime.includes("png")) return "png";
  if (mime.includes("webp")) return "webp";
  return "jpg";
}

function safePathSegment(value: string) {
  const cleaned = value.replace(/[^a-zA-Z0-9_-]/g, "");
  return cleaned || "tenant";
}

async function removeOwned(url?: string | null) {
  if (!url?.startsWith("/uploads/")) return;
  const relative = url.replace(/^\/uploads\//, "");
  const parts = relative.split("/").filter((part) => part && part !== "." && part !== ".." && !part.includes("\\"));
  if (!parts.length) return;
  const root = path.resolve(uploadRoot());
  const file = path.resolve(/*turbopackIgnore: true*/ root, ...parts);
  if (!file.startsWith(`${root}${path.sep}`)) return;
  try {
    await unlink(/*turbopackIgnore: true*/ file);
  } catch {
    // already gone
  }
}

const MAX_UPLOAD_BASE64_LEN = 2_500_000;
const MAX_COVER_BASE64_LEN = 3_500_000;

export async function saveTenantLogo(tenantId: string, raw: string | null, previous?: string | null) {
  if (!raw) {
    await removeOwned(previous);
    return null;
  }
  if (raw.startsWith("/uploads/") || raw.startsWith("/branding/")) return raw;
  const match = raw.match(/^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!match || match[2].length > MAX_UPLOAD_BASE64_LEN) return previous ?? null;
  const safeTenant = safePathSegment(tenantId);
  const root = path.resolve(uploadRoot());
  const dir = path.resolve(root, "logo", safeTenant);
  if (!dir.startsWith(`${root}${path.sep}`)) return previous ?? null;
  await mkdir(dir, { recursive: true });
  const name = `${randomBytes(8).toString("hex")}.${extFromMime(match[1])}`;
  const target = path.resolve(dir, name);
  if (!target.startsWith(`${dir}${path.sep}`)) return previous ?? null;
  await writeFile(target, Buffer.from(match[2], "base64"));
  if (previous && previous !== raw) await removeOwned(previous);
  return `/uploads/logo/${safeTenant}/${name}`;
}

export async function saveTenantBookingCover(tenantId: string, raw: string | null, previous?: string | null) {
  const safeTenant = safePathSegment(tenantId);
  if (!raw) {
    await removeOwned(previous);
    return null;
  }
  const ownedPrefix = `/uploads/cover/${safeTenant}/`;
  if (raw.startsWith(ownedPrefix) && !raw.includes("..") && !raw.includes("\\")) {
    return raw;
  }
  const match = raw.match(/^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!match || match[2].length > MAX_COVER_BASE64_LEN) return previous ?? null;
  const root = path.resolve(uploadRoot());
  const dir = path.resolve(root, "cover", safeTenant);
  if (!dir.startsWith(`${root}${path.sep}`)) return previous ?? null;
  await mkdir(dir, { recursive: true });
  const name = `${randomBytes(8).toString("hex")}.${extFromMime(match[1])}`;
  const target = path.resolve(dir, name);
  if (!target.startsWith(`${dir}${path.sep}`)) return previous ?? null;
  await writeFile(target, Buffer.from(match[2], "base64"));
  if (previous && previous !== raw) await removeOwned(previous);
  return `/uploads/cover/${safeTenant}/${name}`;
}

export async function uploadToDataUrl(url?: string | null) {
  if (!url) return "";
  if (url.startsWith("data:")) return url;
  if (!url.startsWith("/uploads/")) return url;
  const relative = url.replace(/^\/uploads\//, "");
  const parts = relative.split("/").filter((part) => part && part !== "." && part !== ".." && !part.includes("\\"));
  if (!parts.length) return "";
  const root = path.resolve(uploadRoot());
  const file = path.resolve(/*turbopackIgnore: true*/ root, ...parts);
  if (!file.startsWith(`${root}${path.sep}`)) return "";
  try {
    const data = await readFile(/*turbopackIgnore: true*/ file);
    const ext = path.extname(file).toLowerCase();
    const mime = ext === ".png" ? "image/png" : ext === ".webp" ? "image/webp" : "image/jpeg";
    return `data:${mime};base64,${data.toString("base64")}`;
  } catch {
    return "";
  }
}

export async function saveReceptionistAvatar(tenantId: string, raw: string | null, previous?: string | null) {
  if (!raw) {
    if (previous?.startsWith("/uploads/")) await removeOwned(previous);
    return null;
  }
  if (raw.startsWith("preset:")) {
    if (previous?.startsWith("/uploads/")) await removeOwned(previous);
    return raw;
  }
  if (raw.startsWith("/uploads/") || raw.startsWith("/branding/")) return raw;
  const match = raw.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!match) return previous ?? null;
  const dir = path.join(uploadRoot(), "receptionist", tenantId);
  await mkdir(dir, { recursive: true });
  const name = `${randomBytes(8).toString("hex")}.${extFromMime(match[1])}`;
  await writeFile(path.join(dir, name), Buffer.from(match[2], "base64"));
  if (previous && previous !== raw) await removeOwned(previous);
  return `/uploads/receptionist/${tenantId}/${name}`;
}

export async function saveSupplierProductPhoto(tenantId: string, raw: string | null, previous?: string | null) {
  if (!raw) {
    await removeOwned(previous);
    return null;
  }
  if (raw.startsWith("/uploads/")) return raw;
  const match = raw.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!match) return previous ?? null;
  const dir = path.join(uploadRoot(), "supplier", tenantId);
  await mkdir(dir, { recursive: true });
  const name = `${randomBytes(8).toString("hex")}.${extFromMime(match[1])}`;
  await writeFile(path.join(dir, name), Buffer.from(match[2], "base64"));
  if (previous && previous !== raw) await removeOwned(previous);
  return `/uploads/supplier/${tenantId}/${name}`;
}
