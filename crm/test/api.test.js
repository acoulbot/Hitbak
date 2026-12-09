/** Смоук-тесты: регистрация с кодами, CRM, омниканальный инбокс.  Запуск: npm test */
import assert from "node:assert/strict";
import fs from "node:fs";
import test, { after, before } from "node:test";

process.env.DATA_DIR = "./data-test";
process.env.SECRET_KEY = "test-secret";
fs.rmSync("./data-test", { recursive: true, force: true });

const { createServer } = await import("../server/index.js");
const { db } = await import("../server/db.js");
const server = await createServer();
await new Promise((resolve) => server.listen(0, resolve));
const base = `http://localhost:${server.address().port}`;

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await db.close();
  fs.rmSync("./data-test", { recursive: true, force: true });
});

const call = async (path, { method = "GET", body, token } = {}) => {
  const res = await fetch(base + path, {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, data: await res.json().catch(() => null) };
};

let adminToken;
const codes = {};

before(async () => {
  // Перехватываем коды подтверждения из структурированного лога сервера
  const original = process.stdout.write.bind(process.stdout);
  process.stdout.write = (chunk, ...rest) => {
    const line = String(chunk);
    const match = line.match(/notify\.dev.*?"channel":\s*"(email|sms)"[\s\S]*?Код подтверждения RuCRM: (\d{6})/);
    if (match) codes[match[1]] = match[2];
    return original(chunk, ...rest);
  };
  const res = await call("/api/auth/login", { method: "POST", body: { email: "admin@example.ru", password: "Admin12345!" } });
  adminToken = res.data.access_token;
});

test("сервис отвечает", async () => {
  const res = await call("/api/health");
  assert.equal(res.status, 200);
  assert.equal(res.data.status, "ok");
});

test("сайт отдаётся по корневому адресу", async () => {
  const res = await fetch(base + "/");
  assert.equal(res.status, 200);
  assert.match(res.headers.get("content-type"), /text\/html/);
});

test("без согласия на обработку ПДн регистрация невозможна", async () => {
  const res = await call("/api/auth/register", {
    method: "POST",
    body: { email: "no@example.ru", phone: "+79990000001", password: "Secret12345", pd_consent: false },
  });
  assert.equal(res.status, 400);
});

test("регистрация требует подтверждения почты и телефона", async () => {
  const email = "manager@example.ru";
  const reg = await call("/api/auth/register", {
    method: "POST",
    body: { email, phone: "+79990000002", full_name: "Менеджер", password: "Secret12345", pd_consent: true },
  });
  assert.equal(reg.status, 201);

  const early = await call("/api/auth/login", { method: "POST", body: { email, password: "Secret12345" } });
  assert.equal(early.status, 403, "до подтверждения вход должен быть запрещён");

  const wrong = await call("/api/auth/verify", { method: "POST", body: { email, channel: "email", code: "000000" } });
  assert.equal(wrong.status, 400);

  assert.equal((await call("/api/auth/verify", { method: "POST", body: { email, channel: "email", code: codes.email } })).status, 200);
  const done = await call("/api/auth/verify", { method: "POST", body: { email, channel: "phone", code: codes.sms } });
  assert.equal(done.data.completed, true);

  const ok = await call("/api/auth/login", { method: "POST", body: { email, password: "Secret12345" } });
  assert.equal(ok.status, 200);
});

test("защищённые маршруты закрыты без токена", async () => {
  assert.equal((await call("/api/contacts")).status, 401);
});

test("клиенты, сделки и заказы создаются", async () => {
  const contact = await call("/api/contacts", {
    method: "POST", token: adminToken,
    body: { full_name: "Иванов Иван", phone: "+79161234567", pd_consent: true },
  });
  assert.equal(contact.status, 201);
  assert.equal(contact.data.pd_consent, 1);

  const deal = await call("/api/deals", { method: "POST", token: adminToken, body: { title: "Пилот", amount: 150000, contact_id: contact.data.id } });
  const moved = await call(`/api/deals/${deal.data.id}`, { method: "PATCH", token: adminToken, body: { stage: "won" } });
  assert.equal(moved.data.stage, "won");

  const order = await call("/api/orders", {
    method: "POST", token: adminToken,
    body: { contact_id: contact.data.id, items: [{ name: "Час работ", quantity: 10, price: 4500 }] },
  });
  assert.equal(order.data.total, 45000);
  assert.equal(order.data.items.length, 1);

  const found = await call("/api/search?q=Иванов", { token: adminToken });
  assert.ok(found.data.contacts.length >= 1);
});

test("клиент пишет в Telegram — сотрудник отвечает из CRM", async () => {
  const hook = await call("/api/webhooks/telegram/telegram-secret", {
    method: "POST",
    body: { message: { message_id: 10, chat: { id: 4242 }, from: { first_name: "Мария", last_name: "Петрова" }, text: "Здравствуйте!" } },
  });
  assert.equal(hook.data.ingested, 1);

  const list = await call("/api/inbox/conversations?channel=telegram", { token: adminToken });
  const conv = list.data.find((c) => c.external_chat_id === "4242");
  assert.equal(conv.unread_count, 1);
  assert.equal(conv.contact_name, "Мария Петрова");

  const reply = await call(`/api/inbox/conversations/${conv.id}/reply`, {
    method: "POST", token: adminToken, body: { body: "Здравствуйте! Отправлю КП сегодня." },
  });
  assert.equal(reply.data.direction, "outbound");

  const detail = await call(`/api/inbox/conversations/${conv.id}`, { token: adminToken });
  assert.equal(detail.data.messages.length, 2);
  assert.equal(detail.data.unread_count, 0);
});

test("повторное сообщение попадает в тот же диалог", async () => {
  await call("/api/webhooks/telegram/telegram-secret", {
    method: "POST",
    body: { message: { message_id: 11, chat: { id: 4242 }, from: { first_name: "Мария" }, text: "Жду!" } },
  });
  const list = await call("/api/inbox/conversations?channel=telegram", { token: adminToken });
  assert.equal(list.data.filter((c) => c.external_chat_id === "4242").length, 1);
});

test("вебхук с неверным секретом отклоняется", async () => {
  assert.equal((await call("/api/webhooks/telegram/wrong-secret", { method: "POST", body: {} })).status, 403);
});

test("журнал действий фиксирует доступ к персональным данным", async () => {
  const log = await call("/api/audit", { token: adminToken });
  assert.equal(log.status, 200);
  assert.ok(log.data.some((r) => r.entity === "contact"));
});
