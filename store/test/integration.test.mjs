import test, { after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { createRequire } from "node:module";
import { DatabaseSync } from "node:sqlite";
import bcrypt from "bcryptjs";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { createDispatcher, checkEmailDeliveries } from "../scripts/outbox.mjs";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tabakotop-integration-"));
const file = path.join(dir, "store.db");
const sqlite = new DatabaseSync(file);
for (const migration of fs.readdirSync("prisma/migrations").filter((name) => /^\d/.test(name)).sort()) {
  if (migration === "20261209120000_add_safe_integration_outbox") {
    sqlite.prepare('INSERT INTO "Admin" (id,username,password) VALUES (?,?,?)').run("legacy-admin", "LegacyCaseSensitive", "$legacy-hash-preserved");
    sqlite.prepare('INSERT INTO "QuickOrder" (id,name,phone,"productId","productName",quantity) VALUES (?,?,?,?,?,?)').run("legacy-order", "Архивный клиент", "79160000000", "legacy-product", "Архивный товар", 4);
  }
  sqlite.exec(fs.readFileSync(path.join("prisma/migrations", migration, "migration.sql"), "utf8"));
}
assert.equal(sqlite.prepare('SELECT password FROM "Admin" WHERE id=?').get("legacy-admin").password, "$legacy-hash-preserved");
assert.equal(sqlite.prepare('SELECT quantity FROM "QuickOrder" WHERE id=?').get("legacy-order").quantity, 4);
assert.equal(sqlite.prepare("PRAGMA integrity_check").get().integrity_check, "ok");
sqlite.prepare('DELETE FROM "QuickOrder" WHERE id=?').run("legacy-order");
sqlite.close();
process.env.DATABASE_URL = `file:${file}`;
process.env.CRM_DATA_DIR = path.join(dir, "crm");
process.env.UNIFIED_APP = "true";
process.env.JWT_SECRET = crypto.randomBytes(48).toString("hex");
process.env.ORDER_NOTIFICATION_EMAILS = "s9671027862@yandex.ru,acoulbot@gmail.com";
process.env.RESEND_API_KEY = "re_test_placeholder";
const { PrismaClient } = createRequire(import.meta.url)("../src/generated/prisma/client.ts");
const client = new PrismaClient({ adapter: new PrismaBetterSqlite3({ url: `file:${file}` }) });
const { prisma: routeClient } = await import("../src/lib/prisma.ts");
const { POST: quick } = await import("../src/app/api/quick-order/route.ts");
const { POST: accountOrder } = await import("../src/app/api/user/orders/route.ts");
const { POST: callback } = await import("../src/app/api/callback/route.ts");
const { POST: login, PUT: changePassword } = await import("../src/app/api/admin/auth/route.ts");
const { GET: clients } = await import("../src/app/api/admin/clients/route.ts");
const { signToken } = await import("../src/lib/auth.ts");
const { initDb, db } = await import("../../crm/server/db.js");
const { deliverStoreEvent, resolveAdmin } = await import("../../crm/server/unified.js");
await initDb();
await client.category.create({ data: { id: "cat", name: "Категория", slug: "category" } });
await client.product.create({ data: { id: "product", categoryId: "cat", name: "Товар", slug: "product", price: 125, inStock: 20 } });
const passwords = [crypto.randomBytes(20).toString("hex"), crypto.randomBytes(20).toString("hex")];
const emails = ["s9671027862@yandex.ru", "acoulbot@gmail.com"];
for (let i = 0; i < 2; i++) await client.admin.create({ data: { username: emails[i], email: emails[i], password: await bcrypt.hash(passwords[i], 12) } });
const request = (endpoint, body, key, token, method = "POST") => new Request(`http://localhost${endpoint}`, {
  method, headers: { "Content-Type": "application/json", ...(key ? { "Idempotency-Key": key } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  ...(body ? { body: JSON.stringify(body) } : {}),
});
after(async () => { await client.$disconnect(); await routeClient.$disconnect(); await db.close(); fs.rmSync(dir, { recursive: true, force: true }); });

test("two independent administrator logins, password change and CRM identities", async () => {
  const ids = [];
  for (let i = 0; i < 2; i++) {
    const response = await login(request("/api/admin/auth", { email: emails[i], password: passwords[i] }));
    assert.equal(response.status, 200);
    const { token } = await response.json();
    assert.ok(token);
    const admin = await client.admin.findUnique({ where: { email: emails[i] } });
    const user = await resolveAdmin(admin);
    ids.push(user.id);
    assert.equal(user.email, emails[i]);
    assert.equal((await login(request("/api/admin/auth", { email: emails[i], password: passwords[1 - i] }))).status, 401);
    const nextPassword = crypto.randomBytes(20).toString("hex");
    assert.equal((await changePassword(request("/api/admin/auth", { currentPassword: passwords[i], newPassword: nextPassword }, null, token, "PUT"))).status, 200);
    assert.equal((await login(request("/api/admin/auth", { email: emails[i], password: nextPassword }))).status, 200);
    const saved = await client.admin.findUnique({ where: { email: emails[i] } });
    assert.match(saved.password, /^\$2[aby]\$/);
  }
  assert.notEqual(ids[0], ids[1]);
});

test("guest order uses server prices, commits outbox, and repeats without duplicates", async () => {
  const body = { name: "Иван Иванов", phone: "+7 (916) 123-45-67", email: "buyer@example.test", items: [{ productId: "product", quantity: 2, price: 0.01, name: "forged" }] };
  const first = await quick(request("/api/quick-order", body, "guest-retry"));
  assert.equal(first.status, 200);
  const order = await first.json();
  const second = await quick(request("/api/quick-order", body, "guest-retry"));
  assert.equal((await second.json()).id, order.id);
  assert.equal(await client.quickOrder.count(), 1);
  assert.equal((await client.quickOrder.findFirst()).total, 250);
  assert.equal(await client.integrationOutbox.count(), 1);
  assert.equal(await client.notificationOutbox.count(), 2);
  const event = JSON.parse((await client.integrationOutbox.findFirst()).payload);
  await deliverStoreEvent(event);
  await deliverStoreEvent(event);
  assert.equal(Number((await db.get("SELECT COUNT(*) AS n FROM orders")).n), 1);
  assert.equal(Number((await db.get("SELECT COUNT(*) AS n FROM activities")).n), 1);
  assert.equal((await client.product.findUnique({ where: { id: "product" } })).inStock, 20);
});

test("invalid quantities and anonymous/regular-user admin access rejected", async () => {
  const response = await quick(request("/api/quick-order", { name: "Иван", phone: "79161234567", productId: "product", quantity: -1 }, "invalid"));
  assert.equal(response.status, 400);
  const token = signToken({ id: "regular", role: "user", email: "buyer@example.test" });
  assert.equal((await clients(request("/api/admin/clients", null, null, token, "GET"))).status, 401);
  assert.equal((await clients(request("/api/admin/clients", null, null, null, "GET"))).status, 401);
});

test("registered customer order and normalized callback share contact, preserve stock", async () => {
  const user = await client.user.create({ data: { email: "buyer@example.test", password: await bcrypt.hash(crypto.randomBytes(20).toString("hex"), 12) } });
  await client.cartItem.create({ data: { userId: user.id, productId: "product", quantity: 3 } });
  const token = signToken({ id: user.id, email: user.email, role: "user" });
  const body = { name: "Иван Иванов", phone: "89161234567", address: "Тестовый адрес" };
  const first = await accountOrder(request("/api/user/orders", body, "account-retry", token));
  assert.equal(first.status, 200);
  const original = await first.json();
  const second = await accountOrder(request("/api/user/orders", body, "account-retry", token));
  assert.equal((await second.json()).id, original.id);
  assert.equal(await client.order.count(), 1);
  assert.equal(await client.cartItem.count(), 0);
  const callbackResponse = await callback(request("/api/callback", { name: "Иван", phone: "89161234567" }, "callback-retry"));
  assert.equal(callbackResponse.status, 200);
  for (const row of await client.integrationOutbox.findMany()) await deliverStoreEvent(JSON.parse(row.payload));
  assert.equal(Number((await db.get("SELECT COUNT(*) AS n FROM contacts")).n), 1);
  assert.equal(Number((await db.get("SELECT COUNT(*) AS n FROM orders")).n), 2);
  assert.equal(Number((await db.get("SELECT COUNT(*) AS n FROM deals")).n), 1);
  assert.equal((await client.product.findUnique({ where: { id: "product" } })).inStock, 20);
});

test("CRM failure retained, per-recipient mail retries do not resend successful recipient", async () => {
  const sent = [];
  let crmFails = true;
  let oneFailure = true;
  const dispatch = createDispatcher({ client, deliver: async (event) => { if (crmFails) throw new Error("unavailable"); return deliverStoreEvent(event); },
    send: async ({ recipient }, key) => {
      if (recipient === emails[1] && oneFailure) { oneFailure = false; throw new Error("MAIL_PROVIDER_503"); }
      sent.push(key); return crypto.randomUUID();
    } });
  await dispatch();
  assert.equal(await client.integrationOutbox.count({ where: { status: "pending" } }), 3);
  const successful = [...sent];
  crmFails = false;
  await client.integrationOutbox.updateMany({ data: { nextAttemptAt: new Date(0) } });
  await client.notificationOutbox.updateMany({ where: { status: "pending" }, data: { nextAttemptAt: new Date(0) } });
  await dispatch();
  assert.equal(await client.integrationOutbox.count({ where: { status: "delivered" } }), 3);
  assert.equal(await client.notificationOutbox.count({ where: { status: "pending" } }), 0);
  for (const key of successful) assert.equal(sent.filter((item) => item === key).length, 1);
  assert.equal(await client.notificationOutbox.count({ where: { deliveredAt: { not: null } } }), 0, "Provider acceptance must not be labelled received");
});

test("provider delivery event required before recording delivered", async () => {
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = async () => Response.json({ last_event: "sent" });
    await checkEmailDeliveries(client);
    assert.equal(await client.notificationOutbox.count({ where: { status: "delivered" } }), 0);
    globalThis.fetch = async () => Response.json({ last_event: "delivered" });
    await checkEmailDeliveries(client);
    assert.equal(await client.notificationOutbox.count({ where: { status: "accepted" } }), 0);
    assert.ok(await client.notificationOutbox.count({ where: { deliveredAt: { not: null } } }));
  } finally { globalThis.fetch = originalFetch; }
});
