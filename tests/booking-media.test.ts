import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { isSafeImageSrc } from "@/lib/product-photo";
import { saveTenantBookingCover } from "@/lib/product-upload";

const ONE_PIXEL_PNG_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=";

describe("Online booking media validation & cover uploads", () => {
  const originalUploadDir = process.env.UPLOAD_DIR;
  let tempDir: string | null = null;

  afterEach(async () => {
    if (originalUploadDir === undefined) {
      delete process.env.UPLOAD_DIR;
    } else {
      process.env.UPLOAD_DIR = originalUploadDir;
    }
    if (tempDir) {
      await fs.rm(tempDir, { recursive: true, force: true }).catch(() => null);
      tempDir = null;
    }
  });

  it("allows safe local uploads, https URLs, and raster data URIs while blocking unsafe schemes", () => {
    expect(isSafeImageSrc("/uploads/cover/tenant_1/abc.jpg")).toBe(true);
    expect(isSafeImageSrc("/branding/logo.png")).toBe(true);
    expect(isSafeImageSrc("https://cdn.example.com/service.webp")).toBe(true);
    expect(isSafeImageSrc(`data:image/png;base64,${ONE_PIXEL_PNG_BASE64}`)).toBe(true);

    expect(isSafeImageSrc("javascript:alert(1)")).toBe(false);
    expect(isSafeImageSrc("data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=")).toBe(false);
    expect(isSafeImageSrc("data:text/html;base64,PGh0bWw+")).toBe(false);
    expect(isSafeImageSrc("/uploads/cover/../secret.txt")).toBe(false);
    expect(isSafeImageSrc("http://insecure.example.com/a.jpg")).toBe(false);
    expect(isSafeImageSrc("")).toBe(false);
  });

  it("saves a tenant cover image inside the confined upload directory and removes replaced files", async () => {
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "floody-cover-test-"));
    process.env.UPLOAD_DIR = tempDir;

    const first = await saveTenantBookingCover(
      "tenant_abc",
      `data:image/png;base64,${ONE_PIXEL_PNG_BASE64}`,
      null,
    );
    expect(first).toMatch(/^\/uploads\/cover\/tenant_abc\/[a-f0-9]+\.png$/);

    const firstDiskPath = path.join(tempDir, first!.replace(/^\/uploads\//, ""));
    await expect(fs.stat(firstDiskPath)).resolves.toBeTruthy();

    // Keeping the same owned path succeeds
    const kept = await saveTenantBookingCover("tenant_abc", first, first);
    expect(kept).toBe(first);

    // Rejects cross-tenant path injection and falls back to previous
    const crossTenant = await saveTenantBookingCover(
      "tenant_abc",
      "/uploads/cover/other_tenant/stolen.png",
      first,
    );
    expect(crossTenant).toBe(first);

    // Clearing cover removes the file from disk
    const cleared = await saveTenantBookingCover("tenant_abc", null, first);
    expect(cleared).toBeNull();
    await expect(fs.stat(firstDiskPath)).rejects.toThrow();
  });
});
