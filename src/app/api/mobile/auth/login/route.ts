import { NextResponse } from "next/server";
import { signSession, verifyPassword } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { SESSION_COOKIE, type Role } from "@/lib/constants";
import { loadEffectiveSalonModules, loadPlatformModules } from "@/lib/platform-modules-server";

export const runtime = "nodejs";

function json(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}

export async function POST(request: Request) {
  try {
    const modules = await loadPlatformModules();
    if (!modules.mobileApp) {
      return json({ error: "Aplicativo Celular desativado pela plataforma." }, 403);
    }

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return json({ error: "Corpo da requisição inválido." }, 400);
    }

    const body = (rawBody ?? {}) as Record<string, unknown>;
    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");
    const setCookie = body.setCookie === true;

    if (!email || !password) {
      return json({ error: "Informe e-mail e senha." }, 400);
    }

    const user = await prisma.user.findUnique({
      where: { email },
      include: { tenant: true },
    });
    if (!user || !user.active || !(await verifyPassword(password, user.passwordHash))) {
      return json({ error: "E-mail ou senha inválidos." }, 401);
    }
    if (user.tenant.isPlatform || user.tenant.kind !== "SALON") {
      return json({ error: "O aplicativo celular está disponível para contas de salão." }, 403);
    }
    if (user.tenant.status === "SUSPENDED") {
      return json({ error: "Conta suspensa. Entre em contato com o suporte." }, 403);
    }
    const effectiveModules = await loadEffectiveSalonModules(user.tenant.plan);
    if (!effectiveModules.mobileApp) {
      return json({ error: "Aplicativo Celular não está disponível no seu plano atual." }, 403);
    }

    const token = await signSession({
      userId: user.id,
      tenantId: user.tenantId,
      email: user.email,
      name: user.name,
      role: user.role as Role,
    });

    const response = json({
      ok: true,
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
      tenant: {
        id: user.tenant.id,
        name: user.tenant.tradeName?.trim() || user.tenant.name,
        slug: user.tenant.slug,
      },
      modules,
    });

    if (setCookie) {
      response.cookies.set(SESSION_COOKIE, token, {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 14,
        secure: process.env.NODE_ENV === "production",
      });
    }

    return response;
  } catch (cause) {
    console.error("mobile login failed", cause);
    return json({ error: "Não foi possível entrar agora." }, 500);
  }
}
