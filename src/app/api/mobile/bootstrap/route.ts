import { NextResponse } from "next/server";
import { authenticateMobileRequest, loadMobileBootstrapData } from "@/lib/mobile-api-server";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const auth = await authenticateMobileRequest(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const url = new URL(request.url);
  const dateParam = url.searchParams.get("date");

  const payload = await loadMobileBootstrapData({
    session: auth.session,
    tenant: auth.tenant,
    access: auth.access,
    modules: auth.modules,
    dateParam,
  });

  return NextResponse.json({ ok: true, data: payload });
}
