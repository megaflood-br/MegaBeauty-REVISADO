import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { resolvePlatformIntegrations } from "@/lib/integrations";
import {
  requireSalonMarketingApi,
  resolvePublicOriginForRequest,
} from "@/lib/instagram-server";
import { runDueMarketingPosts } from "@/lib/run-due-marketing-posts";

export const runtime = "nodejs";
export const maxDuration = 60;

function json(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}

function hasValidCronSecret(request: Request): boolean {
  const configured = process.env.CRON_SECRET?.trim();
  if (!configured) return false;
  const authHeader = request.headers.get("authorization") || "";
  const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
  if (!match) return false;
  const provided = match[1].trim();
  const a = Buffer.from(provided);
  const b = Buffer.from(configured);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

async function handleRunDue(request: Request) {
  const integrations = await resolvePlatformIntegrations();
  const origin = resolvePublicOriginForRequest(request, integrations.publicAppUrl);

  if (hasValidCronSecret(request)) {
    const result = await runDueMarketingPosts({ originOverride: origin, limit: 20 });
    return json({ ok: true, scope: "global", ...result });
  }

  const auth = await requireSalonMarketingApi(request, "edit");
  if (!auth.ok) return json({ error: auth.error }, auth.status);

  const result = await runDueMarketingPosts({
    tenantId: auth.session.tenantId,
    originOverride: origin,
    limit: 10,
  });
  revalidatePath("/marketing");
  return json({ ok: true, scope: "tenant", ...result });
}

export async function POST(request: Request) {
  return handleRunDue(request);
}

export async function GET(request: Request) {
  if (!hasValidCronSecret(request)) {
    return json({ error: "Não autorizado." }, 401);
  }
  return handleRunDue(request);
}
