/** Build and exercise production against isolated fixtures. Does not read .env
 * secrets into the child environment and never uses the working databases. */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const store = path.join(root, "store");
const fixture = path.join(os.tmpdir(), `tabakotop-fixture-${crypto.randomUUID()}`);
const env = { ...process.env,
  FIXTURE_DIR: fixture,
  DATABASE_URL: `file:${path.join(fixture, "store.db")}`,
  CRM_DATA_DIR: path.join(fixture, "crm"),
  CRM_DATABASE_URL: "",
  CRM_SOURCE_DIR: "../crm",
  CRM_SECRET_KEY: crypto.randomBytes(48).toString("hex"),
  JWT_SECRET: crypto.randomBytes(48).toString("hex"),
  SECRET_KEY: crypto.randomBytes(48).toString("hex"),
  RESEND_API_KEY: "re_test_placeholder",
  BACKUP_ENABLED: "false",
  TASK_REMINDER_INTERVAL_MINUTES: "0",
};
const npm = process.env.npm_execpath;
if (!npm) throw new Error("Run npm run verify:production from the repository root");
function run(args) {
  const result = spawnSync(process.execPath, args, { cwd: store, env, stdio: "inherit" });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`Verification failed (exit ${result.status})`);
}
try {
  run(["scripts/fixture.mjs"]);
  run(["scripts/crm-migrate.mjs", "--initialize-new-crm"]);
  run([npm, "run", "build"]);
  run(["--import", "tsx", "test/http-smoke.mjs"]);
  console.info("Production build and HTTP verification passed using isolated fixtures.");
} finally {
  // This path is unique, created by this command, and never points at live data.
  fs.rmSync(fixture, { recursive: true, force: true });
}
