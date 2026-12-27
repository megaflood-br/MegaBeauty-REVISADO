import { NextResponse } from "next/server";
import { authenticateMobileRequest } from "@/lib/mobile-api-server";
import { dispatchPushNotifications, loadSubscriptionsForTarget } from "@/lib/web-push-server";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const auth = await authenticateMobileRequest(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const subscriptions = await loadSubscriptionsForTarget({
    tenantId: auth.session.tenantId,
    targetType: "SELF",
    currentUserId: auth.session.userId,
  });

  if (subscriptions.length === 0) {
    return NextResponse.json(
      { error: "Ative as notificações neste aparelho primeiro para testar." },
      { status: 400 },
    );
  }

  const result = await dispatchPushNotifications({
    tenantId: auth.session.tenantId,
    subscriptions,
    title: `${auth.tenant.name} · Notificações ativas`,
    body: "Tudo certo! As notificações push já estão funcionando no topo do seu aparelho.",
    url: "/avisos",
    tag: `push-test-${auth.session.userId}`,
    senderUserId: auth.session.userId,
    senderName: auth.session.name,
    targetType: "SELF",
    targetLabel: `Teste (${auth.session.name})`,
    kind: "TEST",
    recordLog: false,
  });

  if (result.sentCount === 0) {
    return NextResponse.json(
      { error: "Não foi possível entregar o teste. Tente desativar e ativar novamente neste aparelho." },
      { status: 502 },
    );
  }

  return NextResponse.json({ ok: true, ...result });
}
