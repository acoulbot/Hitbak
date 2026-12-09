/**
 * Вебхуки мессенджеров: клиент пишет боту — сообщение попадает в инбокс CRM.
 *
 * Telegram: https://<домен>/api/webhooks/telegram/<TELEGRAM_WEBHOOK_SECRET>
 * Wazzup24 (WhatsApp / MAX / Avito): https://<домен>/api/webhooks/wazzup/<WAZZUP_WEBHOOK_SECRET>
 * Форма сайта: POST https://<домен>/api/webhooks/webform
 */
import crypto from "node:crypto";
import { config } from "../config.js";
import { HttpError, clientIp, post, rateLimit } from "../http.js";
import { getChannel } from "../channels.js";
import { ingest } from "../inbox.js";

const safeEqual = (a, b) => {
  const bufA = Buffer.from(String(a));
  const bufB = Buffer.from(String(b));
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
};

post("/api/webhooks/telegram/:secret", async ({ params, body, req }) => {
  rateLimit(`wh:${clientIp(req)}`, 240, 60_000);
  if (!safeEqual(params.secret, config.telegram.secret)) throw new HttpError(403, "Неверный секрет вебхука");
  const messages = getChannel("telegram").normalizeWebhook(body);
  for (const message of messages) await ingest(message);
  return { data: { ok: true, ingested: messages.length } };
});

post("/api/webhooks/wazzup/:secret", async ({ params, body, req }) => {
  rateLimit(`wh:${clientIp(req)}`, 240, 60_000);
  if (!safeEqual(params.secret, config.wazzup.secret)) throw new HttpError(403, "Неверный секрет вебхука");
  const messages = getChannel("whatsapp").normalizeWebhook(body);
  for (const message of messages) await ingest(message);
  return { data: { ok: true, ingested: messages.length } };
});

/**
 * Заявка с сайта. Первичная запись персональных данных происходит здесь,
 * в вашей российской базе, — это и есть требование ч. 5 ст. 18 152-ФЗ.
 */
post("/api/webhooks/webform", async ({ body, req }) => {
  rateLimit(`form:${clientIp(req)}`, 30, 60_000);
  if (!body.name && !body.phone && !body.email) throw new HttpError(400, "Пустая заявка");
  const messages = getChannel("webform").normalizeWebhook(body);
  for (const message of messages) await ingest(message);
  return { data: { ok: true } };
});

/** Демо-эндпоинт: имитация входящего сообщения без подключения реальных каналов. */
post("/api/webhooks/simulate", async ({ body, user }) => {
  if (!user) throw new HttpError(401, "Требуется авторизация");
  const message = await ingest({
    channel_type: body.channel_type || "telegram",
    external_chat_id: String(body.external_chat_id || Math.floor(Math.random() * 900000 + 100000)),
    external_message_id: "",
    text: body.text || "Здравствуйте! Расскажите про условия.",
    contact_name: body.contact_name || "Новый клиент",
    contact_phone: body.contact_phone || "",
    attachment_url: "",
  });
  return { data: message };
}, { auth: true });
