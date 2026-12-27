"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireTenant } from "@/lib/tenant";
import { canAccess } from "@/lib/permissions";
import { validateManualPushInput } from "@/lib/push-notifications";
import { dispatchPushNotifications, loadSubscriptionsForTarget } from "@/lib/web-push-server";

export async function sendManualPushNotification(formData: FormData) {
  const { session, access } = await requireTenant();

  const validated = validateManualPushInput({
    title: formData.get("title"),
    body: formData.get("body"),
    url: formData.get("url"),
    targetType: formData.get("targetType"),
    targetUserId: formData.get("targetUserId"),
  });
  if (!validated.ok) {
    return { error: validated.error };
  }

  const canBroadcast =
    access.isAdmin ||
    canAccess(access, "settings", "edit") ||
    canAccess(access, "agenda", "edit");

  if (validated.targetType !== "SELF" && !canBroadcast) {
    return { error: "Você não tem permissão para enviar notificações para a equipe." };
  }

  let targetLabel = "Toda a equipe";
  if (validated.targetType === "SELF") {
    targetLabel = `${session.name} (meus aparelhos)`;
  } else if (validated.targetType === "USER" && validated.targetUserId) {
    const targetUser = await prisma.user.findFirst({
      where: { id: validated.targetUserId, tenantId: session.tenantId, active: true },
      select: { id: true, name: true },
    });
    if (!targetUser) {
      return { error: "Destinatário não encontrado neste salão." };
    }
    targetLabel = targetUser.name;
  }

  const subscriptions = await loadSubscriptionsForTarget({
    tenantId: session.tenantId,
    targetType: validated.targetType,
    targetUserId: validated.targetUserId,
    currentUserId: session.userId,
  });

  if (subscriptions.length === 0) {
    return {
      error:
        validated.targetType === "SELF"
          ? "Nenhum aparelho seu está com notificações ativadas. Clique em Ativar notificações primeiro."
          : validated.targetType === "USER"
            ? `${targetLabel} ainda não ativou as notificações no celular ou navegador.`
            : "Nenhum aparelho da equipe ativou as notificações ainda. Peça à equipe para ativar em Avisos ou no App.",
    };
  }

  const result = await dispatchPushNotifications({
    tenantId: session.tenantId,
    subscriptions,
    title: validated.title,
    body: validated.body,
    url: validated.url,
    senderUserId: session.userId,
    senderName: session.name,
    targetType: validated.targetType,
    targetLabel,
    kind: "MANUAL",
    recordLog: true,
  });

  revalidatePath("/avisos");

  if (result.sentCount === 0) {
    return {
      error:
        "Não foi possível entregar a notificação nos aparelhos registrados. Peça para reativarem as notificações no celular.",
    };
  }

  return {
    ok: true as const,
    sentCount: result.sentCount,
    failedCount: result.failedCount,
    totalDevices: result.totalDevices,
  };
}
