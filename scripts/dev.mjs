import fs from "node:fs";
import http from "node:http";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import {
  ensureLocalDevEnv,
  getDbSetupPlan,
  resolveLocalBin,
} from "./ensure-db.mjs";

const cwd = process.cwd();
const scriptsDir = path.dirname(fileURLToPath(import.meta.url));
const ensureDbScriptPath = path.join(scriptsDir, "ensure-db.mjs");

// Ensure .env exists before Next.js boots and loads environment variables.
ensureLocalDevEnv();

const plan = getDbSetupPlan();

const helperEnv = {
  ...process.env,
  CHECKPOINT_DISABLE: "1",
  PRISMA_HIDE_UPDATE_MESSAGE: "1",
  NODE_OPTIONS: process.env.NODE_OPTIONS
    ? process.env.NODE_OPTIONS
    : "--max-old-space-size=512",
};

// Only block before Next.js if @prisma/client has never been generated yet.
if (plan.needsGenerate) {
  try {
    const prismaBin = resolveLocalBin("prisma");
    execFileSync(prismaBin.cmd, [...prismaBin.prefixArgs, "generate"], {
      cwd,
      env: { ...helperEnv, DATABASE_URL: plan.databaseUrl },
      stdio: "inherit",
    });
  } catch (err) {
    console.error("[dev] prisma generate failed before boot:", err instanceof Error ? err.message : err);
  }
}

// Clear stale Next.js 16 dev lock if a previous process exited abruptly (keep types cache for faster boots).
try {
  fs.rmSync(path.join(cwd, ".next", "dev", "lock"), { force: true });
} catch {
  // Non-fatal if lock does not exist or cannot be removed
}

// Start Next.js immediately with full CPU so the dev port binds as fast as possible.
const port = Number(process.env.PORT) || 3000;
const nextBin = resolveLocalBin("next");
const nextEnv = {
  ...process.env,
  NEXT_TELEMETRY_DISABLED: "1",
  CHECKPOINT_DISABLE: "1",
  PRISMA_HIDE_UPDATE_MESSAGE: "1",
  NODE_OPTIONS: process.env.NODE_OPTIONS
    ? process.env.NODE_OPTIONS
    : "--max-old-space-size=1536",
};

const nextChild = spawn(
  nextBin.cmd,
  [...nextBin.prefixArgs, "dev", "--turbopack", "-p", String(port), "-H", "0.0.0.0"],
  {
    cwd,
    env: nextEnv,
    stdio: "inherit",
  },
);

let dbChild = null;
let dbTimer = null;
let warmReq = null;
let shuttingDown = false;

function startBackgroundDbSetup() {
  if (shuttingDown || dbChild || !plan.needsPush) return;
  if (dbTimer) {
    clearTimeout(dbTimer);
    dbTimer = null;
  }
  dbChild = spawn(process.execPath, [ensureDbScriptPath], {
    cwd,
    env: helperEnv,
    stdio: "inherit",
  });
  if (dbChild.pid) {
    try {
      os.setPriority(dbChild.pid, 10);
    } catch {
      // Non-fatal if priority adjustment is not permitted
    }
  }
  dbChild.on("exit", (code) => {
    if (code && code !== 0) {
      console.error(`[dev] Background database setup exited with code ${code}`);
    }
    dbChild = null;
  });
}

function scheduleBackgroundDbSetup(delayMs = 500) {
  if (shuttingDown || dbChild || !plan.needsPush) return;
  if (dbTimer) clearTimeout(dbTimer);
  dbTimer = setTimeout(() => {
    dbTimer = null;
    startBackgroundDbSetup();
  }, delayMs);
}

function warmRootThenRunDb(targetPort) {
  if (shuttingDown) return;
  // Give Next.js 100% CPU to compile the root route before spawning Prisma push/seed.
  warmReq = http.get(
    { host: "127.0.0.1", port: targetPort, path: "/", timeout: 30000 },
    (res) => {
      res.resume();
      res.on("end", () => {
        warmReq = null;
        scheduleBackgroundDbSetup(500);
      });
    },
  );
  warmReq.on("error", () => {
    warmReq = null;
    scheduleBackgroundDbSetup(500);
  });
  warmReq.on("timeout", () => {
    warmReq?.destroy();
    warmReq = null;
    scheduleBackgroundDbSetup(500);
  });
}

function waitForPortThenWarm(targetPort, maxWaitMs = 15000) {
  const startedAt = Date.now();
  const probe = () => {
    if (shuttingDown) return;
    if (Date.now() - startedAt >= maxWaitMs) {
      startBackgroundDbSetup();
      return;
    }
    const socket = net.createConnection({ host: "127.0.0.1", port: targetPort });
    socket.once("connect", () => {
      socket.destroy();
      warmRootThenRunDb(targetPort);
    });
    socket.once("error", () => {
      socket.destroy();
      dbTimer = setTimeout(probe, 200);
    });
  };
  dbTimer = setTimeout(probe, 200);
}

waitForPortThenWarm(port);

function cleanupTimers() {
  if (dbTimer) {
    clearTimeout(dbTimer);
    dbTimer = null;
  }
  if (warmReq) {
    warmReq.destroy();
    warmReq = null;
  }
}

function forwardSignal(signal) {
  shuttingDown = true;
  cleanupTimers();
  if (dbChild && !dbChild.killed) {
    dbChild.kill(signal);
  }
  if (!nextChild.killed) {
    nextChild.kill(signal);
  }
}

process.on("SIGINT", () => forwardSignal("SIGINT"));
process.on("SIGTERM", () => forwardSignal("SIGTERM"));

nextChild.on("exit", (code, signal) => {
  shuttingDown = true;
  cleanupTimers();
  if (dbChild && !dbChild.killed) {
    dbChild.kill("SIGTERM");
  }
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }
  process.exit(code ?? 0);
});
