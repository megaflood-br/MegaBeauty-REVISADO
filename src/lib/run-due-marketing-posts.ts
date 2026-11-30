import { prisma } from "@/lib/db";
import { resolvePlatformIntegrations } from "@/lib/integrations";
import { publishInstagramMedia } from "@/lib/instagram-server";
import {
  parsePlannerStatus,
  parsePublishTarget,
  type PlannerPostItem,
} from "@/lib/marketing-planner";
import { loadPlatformModules } from "@/lib/platform-modules-server";
import { publicAppOrigin } from "@/lib/public-url";

export function serializePlannerPost(row: {
  id: string;
  serviceId: string | null;
  packageId: string | null;
  title: string;
  headline: string;
  caption: string;
  format: string;
  style: string;
  imageUrl: string;
  status: string;
  publishTarget: string;
  scheduledFor: Date | null;
  publishedAt: Date | null;
  notes: string | null;
  instagramMediaId: string | null;
  instagramPermalink: string | null;
  errorMessage: string | null;
  createdAt: Date;
}): PlannerPostItem {
  return {
    id: row.id,
    serviceId: row.serviceId,
    packageId: row.packageId,
    title: row.title,
    headline: row.headline,
    caption: row.caption,
    format: row.format,
    style: row.style,
    imageUrl: row.imageUrl,
    status: parsePlannerStatus(row.status),
    publishTarget: parsePublishTarget(row.publishTarget),
    scheduledFor: row.scheduledFor?.toISOString() ?? null,
    publishedAt: row.publishedAt?.toISOString() ?? null,
    notes: row.notes,
    instagramMediaId: row.instagramMediaId,
    instagramPermalink: row.instagramPermalink,
    errorMessage: row.errorMessage,
    createdAt: row.createdAt.toISOString(),
  };
}

function resolveAbsoluteImageUrl(imageUrl: string, origin: string): string | null {
  if (imageUrl.startsWith("https://")) return imageUrl;
  if (!origin.startsWith("https://")) return null;
  const cleanOrigin = origin.replace(/\/+$/, "");
  const cleanPath = imageUrl.startsWith("/") ? imageUrl : `/${imageUrl}`;
  return `${cleanOrigin}${cleanPath}`;
}

export async function publishSingleMarketingPost(input: {
  postId: string;
  tenantId: string;
  originOverride?: string | null;
}): Promise<
  | { ok: true; post: PlannerPostItem }
  | { ok: false; error: string; statusCode?: number; post?: PlannerPostItem }
> {
  const [modules, post, tenant, integrations] = await Promise.all([
    loadPlatformModules(),
    prisma.salonMarketingPost.findFirst({
      where: { id: input.postId, tenantId: input.tenantId },
    }),
    prisma.tenant.findUnique({
      where: { id: input.tenantId },
      select: {
        id: true,
        instagramUserId: true,
        instagramAccessToken: true,
        publicAppUrl: true,
      },
    }),
    resolvePlatformIntegrations(),
  ]);

  if (!modules.instagramPublish) {
    return {
      ok: false,
      statusCode: 403,
      error: "Publicação Direta no Instagram está desativada pelo administrador da plataforma.",
    };
  }

  if (!post || !tenant) {
    return { ok: false, statusCode: 404, error: "Postagem não encontrada." };
  }

  if (!tenant.instagramUserId || !tenant.instagramAccessToken) {
    const error = "Conecte sua conta Instagram Business antes de publicar diretamente.";
    const updated = await prisma.salonMarketingPost.update({
      where: { id: post.id },
      data: { status: "FAILED", errorMessage: error },
    });
    return { ok: false, statusCode: 400, error, post: serializePlannerPost(updated) };
  }

  const origin =
    (input.originOverride && input.originOverride.startsWith("https://") ? input.originOverride : "") ||
    publicAppOrigin(integrations.publicAppUrl, false) ||
    publicAppOrigin(tenant.publicAppUrl, false) ||
    publicAppOrigin(process.env.APP_URL, false) ||
    "";

  const absoluteImageUrl = resolveAbsoluteImageUrl(post.imageUrl, origin);
  if (!absoluteImageUrl) {
    const error =
      "A publicação direta na API do Instagram exige uma URL pública HTTPS configurada no sistema.";
    const updated = await prisma.salonMarketingPost.update({
      where: { id: post.id },
      data: { status: "FAILED", errorMessage: error },
    });
    return { ok: false, statusCode: 400, error, post: serializePlannerPost(updated) };
  }

  const published = await publishInstagramMedia({
    graphVersion: integrations.metaGraphVersion,
    igUserId: tenant.instagramUserId,
    accessToken: tenant.instagramAccessToken,
    imageUrl: absoluteImageUrl,
    caption: post.caption,
    publishTarget: parsePublishTarget(post.publishTarget),
  });

  const updated = await prisma.salonMarketingPost.update({
    where: { id: post.id },
    data: published.ok
      ? {
          status: "PUBLISHED",
          instagramMediaId: published.mediaId,
          instagramPermalink: published.permalink,
          publishedAt: new Date(),
          errorMessage: null,
        }
      : {
          status: "FAILED",
          errorMessage: published.error.slice(0, 400),
        },
  });

  if (!published.ok) {
    return {
      ok: false,
      statusCode: 422,
      error: published.error,
      post: serializePlannerPost(updated),
    };
  }

  return { ok: true, post: serializePlannerPost(updated) };
}

export async function runDueMarketingPosts(options?: {
  tenantId?: string;
  originOverride?: string | null;
  limit?: number;
}): Promise<{ checked: number; published: number; failed: number }> {
  const modules = await loadPlatformModules();
  if (!modules.marketingPlanner || !modules.instagramPublish) {
    return { checked: 0, published: 0, failed: 0 };
  }

  const now = new Date();
  const due = await prisma.salonMarketingPost.findMany({
    where: {
      ...(options?.tenantId ? { tenantId: options.tenantId } : {}),
      status: "SCHEDULED",
      scheduledFor: { lte: now },
    },
    orderBy: { scheduledFor: "asc" },
    take: Math.min(20, Math.max(1, options?.limit ?? 10)),
    select: { id: true, tenantId: true },
  });

  let published = 0;
  let failed = 0;

  for (const row of due) {
    const res = await publishSingleMarketingPost({
      postId: row.id,
      tenantId: row.tenantId,
      originOverride: options?.originOverride,
    }).catch(() => ({ ok: false as const }));
    if (res.ok) published += 1;
    else failed += 1;
  }

  return { checked: due.length, published, failed };
}
