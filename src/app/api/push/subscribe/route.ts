import { NextResponse } from "next/server";
import { authenticateMobileRequest } from "@/lib/mobile-api-server";
import {
  detectDeviceLabelFromUserAgent,
  validatePushSubscriptionPayload,
} from "@/lib/push-notifications";
import {
  countUserPushDevices,
  removePushSubscription,
  upsertPushSubscription,
} from "@/lib/web-push-server";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const auth = await authenticateMobileRequest(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let body: {
    subscription?: { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } | null };
    endpoint?: unknown;
    keys?: { p256dh?: unknown; auth?: unknown } | null;
    deviceLabel?: unknown;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Corpo da requisição inválido." }, { status: 400 });
  }

  const sub = body.subscription ?? body;
  const userAgent = request.headers.get("user-agent");
  const validated = validatePushSubscriptionPayload({
    endpoint: sub.endpoint,
    keys: sub.keys,
    deviceLabel: body.deviceLabel || detectDeviceLabelFromUserAgent(userAgent),
  });

  if (!validated.ok) {
    return NextResponse.json({ error: validated.error }, { status: 400 });
  }

  await upsertPushSubscription({
    tenantId: auth.session.tenantId,
    userId: auth.session.userId,
    professionalId: auth.access.professionalId ?? null,
    endpoint: validated.endpoint,
    p256dh: validated.p256dh,
    auth: validated.auth,
    deviceLabel: validated.deviceLabel,
    userAgent,
  });

  const myDeviceCount = await countUserPushDevices(auth.session.tenantId, auth.session.userId);
  return NextResponse.json({ ok: true, myDeviceCount });
}

export async function DELETE(request: Request) {
  const auth = await authenticateMobileRequest(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let endpoint: string | null = null;
  try {
    const body = (await request.json()) as { endpoint?: unknown };
    endpoint = typeof body?.endpoint === "string" ? body.endpoint.trim() : null;
  } catch {
    // Allow empty body to clear all subscriptions for current user
  }

  await removePushSubscription({
    tenantId: auth.session.tenantId,
    userId: auth.session.userId,
    endpoint,
  });

  const myDeviceCount = await countUserPushDevices(auth.session.tenantId, auth.session.userId);
  return NextResponse.json({ ok: true, myDeviceCount });
}
