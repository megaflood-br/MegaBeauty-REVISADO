import { NextResponse } from "next/server";
import { authenticateMobileRequest } from "@/lib/mobile-api-server";
import { countUserPushDevices, getOrCreateVapidConfig } from "@/lib/web-push-server";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const auth = await authenticateMobileRequest(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const [vapid, myDeviceCount] = await Promise.all([
    getOrCreateVapidConfig(),
    countUserPushDevices(auth.session.tenantId, auth.session.userId),
  ]);

  return NextResponse.json({
    ok: true,
    publicKey: vapid.publicKey,
    myDeviceCount,
  });
}
