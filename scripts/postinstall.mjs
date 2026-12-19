import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const cwd = process.cwd();
const clientEntry = path.resolve(cwd, "node_modules/.prisma/client/index.js");

if (fs.existsSync(clientEntry)) {
  const sample = fs.readFileSync(clientEntry, "utf8").slice(0, 512);
  if (!sample.includes("did not initialize yet")) {
    process.exit(0);
  }
}

const suffix = process.platform === "win32" ? ".cmd" : "";
const prismaBin = path.resolve(cwd, "node_modules/.bin", `prisma${suffix}`);

if (!fs.existsSync(prismaBin)) {
  process.exit(0);
}

try {
  execFileSync(prismaBin, ["generate"], {
    cwd,
    env: {
      ...process.env,
      CHECKPOINT_DISABLE: "1",
      PRISMA_HIDE_UPDATE_MESSAGE: "1",
      NODE_OPTIONS: process.env.NODE_OPTIONS || "--max-old-space-size=512",
    },
    stdio: "inherit",
  });
} catch (error) {
  console.warn("[postinstall] prisma generate skipped:", error instanceof Error ? error.message : error);
}
