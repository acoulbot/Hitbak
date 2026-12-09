// Explicit historical replay: only CRM outbox, no historical emails or stock changes.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import nextEnv from "@next/env";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
nextEnv.loadEnvConfig(process.cwd());
const apply = process.argv.includes("--apply");
const file = path.resolve(process.env.DATABASE_URL?.replace(/^file:/, "") || "dev.db");
if (!fs.existsSync(file)) throw new Error("Existing store database not found");
const { PrismaClient } = createRequire(import.meta.url)("../src/generated/prisma/client.ts");
const client = new PrismaClient({ adapter: new PrismaBetterSqlite3({ url: `file:${file}` }) });
try {
  const mapped = new Set((await client.integrationOutbox.findMany({ select: { aggregateId: true } })).map((row) => row.aggregateId));
  const events = [];
  for (const order of await client.order.findMany({ include: { items: { include: { product: true } }, user: { select: { email: true } } } })) {
    if (!mapped.has(order.id)) events.push({ key: `history:order:${order.id}`, id: order.id, kind: "order", userId: order.userId, name: order.name, phone: order.phone, email: order.user.email, address: order.address, comment: order.comment, total: order.total,
      items: order.items.map((item) => ({ name: item.product.name, price: item.price, quantity: item.quantity })) });
  }
  for (const order of await client.quickOrder.findMany()) {
    if (!mapped.has(order.id)) events.push({ key: `history:quick:${order.id}`, id: order.id, kind: "order", name: order.name, phone: order.phone, email: order.email, total: order.total,
      comment: [order.comment, `Архивная заявка: ${order.productName}. Первоначальные цены и отдельные позиции в старом формате могли отсутствовать.`].filter(Boolean).join("\n"), items: [] });
  }
  for (const row of await client.callbackRequest.findMany()) if (!mapped.has(row.id)) events.push({ key: `history:callback:${row.id}`, id: row.id, kind: "callback", name: row.name, phone: row.phone });
  if (apply) for (const event of events) await client.integrationOutbox.upsert({ where: { dedupeKey: event.key }, update: {}, create: { eventType: event.kind, aggregateId: event.id, dedupeKey: event.key, payload: JSON.stringify(event) } });
  console.info(JSON.stringify({ mode: apply ? "queued" : "dry-run", historicalEvents: events.length, historicalEmails: 0, stockChanges: 0 }));
} finally { await client.$disconnect(); }
