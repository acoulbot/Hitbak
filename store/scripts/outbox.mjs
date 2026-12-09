import crypto from "node:crypto";

const escape = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export function messageFor(event, confirmation = false) {
  const subject = event.kind === "callback" ? "Новое обращение: обратный звонок"
    : `${confirmation ? "Заказ оформлен" : "Новый заказ"} #${event.id.slice(0, 8)}`;
  const text = [subject, `Клиент: ${event.name}`, `Телефон: ${event.phone}`, event.email || "", event.address || "", event.comment || "",
    ...(event.items || []).map((item) => `${item.name} × ${item.quantity}: ${item.price} руб.`),
    event.total === undefined ? "" : `Итого: ${event.total} руб.`].filter(Boolean).join("\n");
  return { subject, text, html: `<div style="font-family:Arial,sans-serif;max-width:640px"><h1>ТАБАКОТОП</h1><pre style="font-family:inherit;white-space:pre-wrap">${escape(text)}</pre></div>` };
}

export async function sendNotification({ recipient, event, confirmation }, dedupeKey) {
  if (!process.env.RESEND_API_KEY) throw new Error("MAIL_NOT_CONFIGURED");
  // Provider idempotency is finite (24h). A timeout with unknown acceptance must
  // be reconciled before retrying outside that window, to avoid duplicate mail.
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST", signal: AbortSignal.timeout(15000),
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json",
      "Idempotency-Key": crypto.createHash("sha256").update(dedupeKey).digest("hex") },
    body: JSON.stringify({ from: process.env.RESEND_FROM_EMAIL, to: [recipient], ...messageFor(event, confirmation) }),
  });
  const result = await response.json();
  if (!response.ok || !result.id) throw new Error(`MAIL_PROVIDER_${response.status}`);
  return result.id;
}

export function createDispatcher({ client, deliver, send = sendNotification, now = () => new Date() }) {
  let running = false;
  return async function dispatch() {
    if (running) return;
    running = true;
    try {
      for (const [table, action] of [[client.integrationOutbox, async (row) => { await deliver(JSON.parse(row.payload)); return {}; }],
        [client.notificationOutbox, async (row) => ({ providerId: await send(JSON.parse(row.payload), row.dedupeKey), acceptedAt: now() })]]) {
        const rows = await table.findMany({ where: { status: "pending", nextAttemptAt: { lte: now() } }, orderBy: { createdAt: "asc" }, take: 25 });
        for (const row of rows) {
          if (table === client.notificationOutbox && row.attempts > 0 && now() - row.createdAt > 23 * 3600_000) {
            await table.update({ where: { id: row.id }, data: { status: "review", lastError: "Provider idempotency window exceeded; reconcile delivery before retry" } });
            continue;
          }
          try {
            const result = await action(row);
            await table.update({ where: { id: row.id }, data: { ...result, status: table === client.notificationOutbox ? "accepted" : "delivered", attempts: { increment: 1 }, lastError: "" } });
          } catch (error) {
            console.error("outbox_delivery_failed", { queue: table === client.notificationOutbox ? "mail" : "crm", id: row.id, error: error.name });
            await table.update({ where: { id: row.id }, data: { attempts: { increment: 1 }, lastError: error.message.startsWith("MAIL_") ? error.message : "Delivery failed; inspect configuration and retry",
              nextAttemptAt: new Date(now().getTime() + Math.min(3600000, 5000 * 2 ** Math.min(row.attempts, 10))) } });
          }
        }
      }
    } finally { running = false; }
  };
}

/** A successful send is only accepted. Mark delivery only when the provider
 * reports that the recipient server accepted this individual message. */
export async function checkEmailDeliveries(client) {
  if (!process.env.RESEND_API_KEY) return;
  const rows = await client.notificationOutbox.findMany({ where: { status: "accepted", providerId: { not: "" } }, take: 20, orderBy: { acceptedAt: "asc" } });
  for (const row of rows) {
    try {
      const response = await fetch(`https://api.resend.com/emails/${encodeURIComponent(row.providerId)}`, {
        signal: AbortSignal.timeout(10000), headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}` },
      });
      if (response.status === 429) return;
      if (!response.ok) throw new Error("MAIL_STATUS_UNAVAILABLE");
      const data = await response.json();
      if (data.last_event === "delivered") await client.notificationOutbox.update({ where: { id: row.id }, data: { status: "delivered", deliveredAt: new Date(), lastError: "" } });
      else if (["bounced", "failed", "suppressed"].includes(data.last_event)) {
        await client.notificationOutbox.update({ where: { id: row.id }, data: { status: "review", lastError: `MAIL_${data.last_event.toUpperCase()}` } });
        console.error("mail_delivery_rejected", { id: row.id, event: data.last_event });
      }
    } catch { console.error("mail_delivery_status_failed", { id: row.id }); }
  }
}
