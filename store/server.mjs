import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createRequire } from "node:module";
import nextEnv from "@next/env";
import next from "next";
import jwt from "jsonwebtoken";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { createDispatcher, checkEmailDeliveries } from "./scripts/outbox.mjs";

const root = path.dirname(fileURLToPath(import.meta.url));
nextEnv.loadEnvConfig(root);
const dev = process.argv.includes("--dev");
process.env.UNIFIED_APP = "true";
process.env.CRM_DATA_DIR ||= path.resolve(root, "../crm/data");
process.env.CRM_SECRET_KEY ||= process.env.JWT_SECRET;
const crmRoot = path.resolve(root, process.env.CRM_SOURCE_DIR || "../crm");
const require = createRequire(import.meta.url);
const { PrismaClient } = require("./src/generated/prisma/client.ts");
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) throw new Error("Set a stable JWT_SECRET of at least 32 characters");
if (!process.env.DATABASE_URL?.startsWith("file:")) throw new Error("DATABASE_URL must reference the existing SQLite database");
const dbFile = path.resolve(root, process.env.DATABASE_URL.slice(5));
if (!fs.existsSync(dbFile)) throw new Error("Existing store database is missing. Refusing to create an empty database.");
if (!process.env.CRM_DATABASE_URL && !fs.existsSync(path.join(process.env.CRM_DATA_DIR, "rucrm.db"))) {
  throw new Error("Existing CRM database is missing. Run explicit initialization for a NEW CRM only.");
}
const prisma = new PrismaClient({ adapter: new PrismaBetterSqlite3({ url: `file:${dbFile}` }) });
const crm = await import(pathToFileURL(path.join(crmRoot, "server/index.js")));
const { setHostedUser } = await import(pathToFileURL(path.join(crmRoot, "server/http.js")));
const { resolveAdmin, exclusively, deliverStoreEvent } = await import(pathToFileURL(path.join(crmRoot, "server/unified.js")));
const { db } = await import(pathToFileURL(path.join(crmRoot, "server/db.js")));
const { runReminders } = await import(pathToFileURL(path.join(crmRoot, "server/tasks.js")));
const { config } = await import(pathToFileURL(path.join(crmRoot, "server/config.js")));
const { runBackupCycle } = await import(pathToFileURL(path.join(crmRoot, "server/backup.js")));
await crm.createServer({ runMigrations: false, withScheduler: false });
const version = await db.get("SELECT MAX(version) AS version FROM schema_migrations");
if (version.version !== 4) throw new Error("Apply CRM migrations explicitly before starting");
const app = next({ dev, dir: root });
await app.prepare();
const nextHandler = app.getRequestHandler();
const dispatch = createDispatcher({ client: prisma, deliver: deliverStoreEvent });
const timer = setInterval(() => dispatch().catch(() => console.error("outbox_tick_failed")), 5000);
timer.unref();
const backgroundTimers = [setInterval(() => checkEmailDeliveries(prisma).catch(() => console.error("mail_delivery_check_failed")), 60000)];
if (config.tasks.reminderIntervalMinutes > 0) backgroundTimers.push(setInterval(() => exclusively(runReminders).catch(() => console.error("crm_reminder_failed")), config.tasks.reminderIntervalMinutes * 60000));
if (config.backup.enabled) backgroundTimers.push(setInterval(() => exclusively(runBackupCycle).catch(() => console.error("crm_backup_failed")), config.backup.intervalHours * 3600000));
backgroundTimers.forEach((job) => job.unref());

const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".woff2": "font/woff2" };
const loginAttempts = new Map();
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost");
    if (url.pathname === "/api/admin/auth" && req.method === "POST") {
      const ip = String(req.headers["x-real-ip"] || req.socket.remoteAddress || "unknown");
      const now = Date.now();
      const attempts = (loginAttempts.get(ip) || []).filter((time) => now - time < 60000);
      if (attempts.length >= 10) { res.writeHead(429, { "Content-Type": "application/json", "Retry-After": "60" }); return res.end('{"error":"Слишком много попыток. Повторите через минуту."}'); }
      attempts.push(now); loginAttempts.set(ip, attempts);
      if (loginAttempts.size > 10000) for (const [key, times] of loginAttempts) if (times.at(-1) < now - 60000) loginAttempts.delete(key);
    }
    if (url.pathname === "/api/health") { res.setHeader("Content-Type", "application/json"); return res.end('{"status":"ok"}'); }
    // Preserve authenticated provider webhooks. They retain the existing CRM
    // secrets and rate limits. Never expose CRM registration/simulation here.
    if (/^\/api\/(?:crm\/)?webhooks\/(telegram|wazzup)\/[^/]+$/.test(url.pathname)
      || ["/api/webhooks/webform", "/api/crm/webhooks/webform"].includes(url.pathname)) {
      req.url = req.url.replace(/^\/api\/crm\//, "/api/");
      return await exclusively(() => crm.handler(req, res));
    }
    if (url.pathname === "/crm") { res.writeHead(308, { Location: "/crm/" }); return res.end(); }
    if (url.pathname.startsWith("/crm/")) {
      const relative = decodeURIComponent(url.pathname.slice(5)) || "index.html";
      const publicRoot = path.join(crmRoot, "public");
      const target = path.resolve(publicRoot, relative);
      if (!target.startsWith(publicRoot + path.sep) || !fs.existsSync(target) || !fs.statSync(target).isFile()) { res.writeHead(404); return res.end(); }
      let data = fs.readFileSync(target);
      if (relative === "fonts.css") data = Buffer.from(data.toString().replaceAll('"/assets/', '"./assets/'));
      res.writeHead(200, { "Content-Type": types[path.extname(target)] || "application/octet-stream", "X-Frame-Options": "SAMEORIGIN", "Cache-Control": "no-cache" });
      return res.end(data);
    }
    if (url.pathname.startsWith("/api/crm/")) {
      if (["/api/crm/health", "/api/crm/ready"].includes(url.pathname)) {
        req.url = req.url.replace(/^\/api\/crm\//, "/api/");
        return await exclusively(() => crm.handler(req, res));
      }
      const token = req.headers.authorization?.startsWith("Bearer ") ? req.headers.authorization.slice(7)
        : req.method === "GET" && /^\/api\/crm\/files\/\d+$/.test(url.pathname)
          ? req.headers.cookie?.split(";").map((value) => value.trim()).find((value) => value.startsWith("crm_admin="))?.slice(10) || "" : "";
      let payload;
      try { payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ["HS256"] }); } catch { /* unauthorized */ }
      const admin = payload?.role === "admin" ? await prisma.admin.findUnique({ where: { id: payload.id } }) : null;
      if (!admin) { res.writeHead(401, { "Content-Type": "application/json" }); return res.end('{"detail":"Требуется вход в /admin"}'); }
      const crmUser = await resolveAdmin(admin);
      setHostedUser(req, crmUser);
      req.url = req.url.replace(/^\/api\/crm\//, "/api/");
      if (req.url.startsWith("/api/auth/") && !req.url.startsWith("/api/auth/me")) { res.writeHead(404); return res.end(); }
      if (req.url.startsWith("/api/inbox/updates")) {
        await new Promise((resolve) => setTimeout(resolve, 2000));
        const row = await exclusively(() => db.get("SELECT MAX(id) AS last FROM messages"));
        res.writeHead(200, { "Content-Type": "application/json" });
        return res.end(JSON.stringify({ last_message_id: Number(row.last || 0), changed: Number(row.last || 0) > Number(url.searchParams.get("since") || 0) }));
      }
      return await exclusively(() => crm.handler(req, res));
    }
    await nextHandler(req, res);
  } catch {
    console.error("unified_request_failed", { method: req.method });
    if (!res.headersSent) res.writeHead(500, { "Content-Type": "application/json" });
    res.end('{"detail":"Внутренняя ошибка сервера"}');
  }
});
const port = Number(process.env.PORT || 3004);
server.listen(port, "127.0.0.1", () => console.info(`Unified app listening on http://127.0.0.1:${port}`));
for (const signal of ["SIGTERM", "SIGINT"]) process.on(signal, async () => {
  clearInterval(timer);
  backgroundTimers.forEach(clearInterval);
  await new Promise((resolve) => server.close(resolve));
  await exclusively(() => db.close());
  await prisma.$disconnect();
  await app.close();
  process.exit(0);
});
