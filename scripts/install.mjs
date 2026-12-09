import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const npm = process.env.npm_execpath;
if (!npm) throw new Error("Run npm ci or npm install from the repository root");
for (const args of [["ci"], ["exec", "--", "prisma", "generate"]]) {
  const result = spawnSync(process.execPath, [npm, ...args], { cwd: path.join(root, "store"), stdio: "inherit", env: process.env });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status || 1);
}
