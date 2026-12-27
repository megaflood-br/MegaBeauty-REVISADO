import type { NextConfig } from "next";

function buildAllowedDevOrigins() {
  const origins = new Set<string>([
    "127.0.0.1",
    "localhost",
    "**.localhost",
    "aistudio.google.com",
    "**.google.com",
    "**.run.app",
    "**.googleusercontent.com",
    "**.usercontent.goog",
    "**.scf.usercontent.goog",
    "**.web.app",
    "**.firebaseapp.com",
    "beauty.megaflood.cloud",
    "**.megaflood.cloud",
    "**.megaflood.app",
  ]);
  for (const rawUrl of [process.env.APP_URL, process.env.NEXT_PUBLIC_APP_URL]) {
    if (!rawUrl) continue;
    try {
      origins.add(new URL(rawUrl).hostname);
    } catch {
      // Ignore malformed URL values
    }
  }
  return [...origins];
}

function buildAllowedServerActionOrigins() {
  const origins = new Set<string>([
    "floody.com.br",
    "*.floody.com.br",
    "beauty.megaflood.cloud",
    "*.megaflood.cloud",
    "*.megaflood.app",
    "*.run.app",
    "localhost:3000",
    "127.0.0.1:3000",
  ]);
  const rootDomain = (process.env.ROOT_DOMAIN ?? "").trim().replace(/^https?:\/\//i, "").replace(/\/.*$/, "");
  if (rootDomain) {
    origins.add(rootDomain);
    origins.add(`*.${rootDomain}`);
  }
  for (const rawUrl of [process.env.APP_URL, process.env.NEXT_PUBLIC_APP_URL]) {
    if (!rawUrl) continue;
    try {
      const host = new URL(rawUrl).host;
      origins.add(host);
      origins.add(`*.${host.replace(/:\d+$/, "")}`);
    } catch {
      // Ignore malformed URL values
    }
  }
  return [...origins];
}

const nextConfig: NextConfig = {
  outputFileTracingRoot: process.cwd(),
  serverExternalPackages: ["@prisma/client", "bcryptjs", "xlsx", "openai", "qrcode", "web-push"],
  allowedDevOrigins: buildAllowedDevOrigins(),
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
        ],
      },
    ];
  },
  experimental: {
    cpus: 2,
    webpackMemoryOptimizations: true,
    optimizePackageImports: ["lucide-react", "recharts", "date-fns"],
    serverActions: {
      bodySizeLimit: "8mb",
      allowedOrigins: buildAllowedServerActionOrigins(),
    },
    proxyClientMaxBodySize: "25mb",
  },
};

export default nextConfig;
