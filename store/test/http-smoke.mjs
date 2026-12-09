import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import bcrypt from "bcryptjs";
if (!process.env.DATABASE_URL || !process.env.CRM_DATA_DIR || !process.env.DATABASE_URL.includes("tabakotop-fixture-")) throw new Error("Use isolated fixture only");
const { PrismaClient } = createRequire(import.meta.url)("../src/generated/prisma/client.ts");
const client = new PrismaClient({ adapter: new PrismaBetterSqlite3({ url: process.env.DATABASE_URL }) });
const emails = ["s9671027862@yandex.ru", "acoulbot@gmail.com"];
const passwords = emails.map(() => crypto.randomBytes(20).toString("hex"));
for (let i = 0; i < 2; i++) await client.admin.upsert({ where: { username: emails[i] }, create: { email: emails[i], username: emails[i], password: await bcrypt.hash(passwords[i], 12) }, update: { password: await bcrypt.hash(passwords[i], 12) } });
const child = spawn(process.execPath, ["--import", "tsx", "server.mjs"], { env: { ...process.env, NODE_ENV: "production", PORT: "32947", TASK_REMINDER_INTERVAL_MINUTES: "0", BACKUP_ENABLED: "false" }, stdio: ["ignore", "pipe", "pipe"] });
let logs = "";
child.stdout.on("data", (chunk) => { logs += chunk; });
child.stderr.on("data", (chunk) => { logs += chunk; });
const base = "http://127.0.0.1:32947";
try {
  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error(`Host startup timeout: ${logs}`)), 30000);
    child.once("exit", (code) => { clearTimeout(timeout); reject(new Error(`Host exited ${code}: ${logs}`)); });
    child.stdout.on("data", (chunk) => { if (chunk.toString().includes("Unified app listening")) { clearTimeout(timeout); resolve(); } });
  });
  const results = [];
  for (const endpoint of ["/", "/admin", "/catalog", "/product/fixture-product", "/api/products", "/api/health", "/api/crm/health", "/api/crm/ready", "/crm/", "/crm/js/app.js", "/crm/fonts.css"]) {
    const response = await fetch(base + endpoint);
    results.push({ endpoint, status: response.status });
    assert.equal(response.status, 200, endpoint);
  }
  assert.equal((await fetch(base + "/api/crm/contacts")).status, 401);
  for (let i = 0; i < 2; i++) {
    const response = await fetch(base + "/api/admin/auth", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: emails[i], password: passwords[i] }) });
    assert.equal(response.status, 200);
    const { token } = await response.json();
    const me = await fetch(base + "/api/crm/auth/me", { headers: { Authorization: `Bearer ${token}` } });
    assert.equal(me.status, 200);
    assert.equal((await me.json()).email, emails[i]);
    for (const endpoint of ["/api/crm/contacts", "/api/crm/orders", "/api/crm/tasks", "/api/crm/stats"]) assert.equal((await fetch(base + endpoint, { headers: { Authorization: `Bearer ${token}` } })).status, 200, endpoint);
    results.push({ administrator: emails[i], login: 200, crm: 200 });
  }
  fs.writeFileSync(path.resolve("../audit/http-smoke-results.json"), JSON.stringify(results, null, 2));
  console.info(JSON.stringify(results, null, 2));
} finally {
  child.kill("SIGTERM");
  await client.$disconnect();
}
