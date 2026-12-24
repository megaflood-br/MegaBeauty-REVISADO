import { NextResponse } from "next/server";
import { requireTenant } from "@/lib/tenant";
import { canAccess } from "@/lib/permissions";
import { getMarketingQueueSnapshot, processNextMarketingQueueItem } from "@/lib/marketing-dispatch";

function allowMockSend() {
  return process.env.NODE_ENV !== "production";
}

export async function GET() {
  try {
    const { session, access } = await requireTenant();
    if (!canAccess(access, "marketing") && !canAccess(access, "settings")) {
      return NextResponse.json({ error: "Sem permissão." }, { status: 403 });
    }
    const snapshot = await getMarketingQueueSnapshot(session.tenantId);
    return NextResponse.json(snapshot);
  } catch {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }
}

export async function POST() {
  try {
    const { session, access } = await requireTenant();
    if (!canAccess(access, "marketing", "edit")) {
      return NextResponse.json({ error: "Sem permissão." }, { status: 403 });
    }
    const tick = await processNextMarketingQueueItem(session.tenantId, allowMockSend());
    const snapshot = await getMarketingQueueSnapshot(session.tenantId);
    return NextResponse.json({ tick, snapshot });
  } catch {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }
}
