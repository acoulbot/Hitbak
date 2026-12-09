/** In-process adapter: no port, HTTP bridge secret, or duplicated password. */
import crypto from "node:crypto";
import { db } from "./db.js";
import { normalizePhone, normalizeEmail } from "./dedupe.js";

let tail = Promise.resolve();
// Serialize CRM requests and integration transactions: its SQLite driver shares
// one connection and awaits between statements. Unrelated writes must not join
// an open transaction. The host handles long-poll separately.
export function exclusively(fn) {
  const job = tail.then(fn, fn);
  tail = job.catch(() => {});
  return job;
}

async function insert(tx, table, data) {
  const keys = Object.keys(data);
  const { lastId } = await tx.run(
    `INSERT INTO ${table} (${keys.join(",")}) VALUES (${keys.map(() => "?").join(",")})`,
    Object.values(data),
  );
  return lastId;
}

export async function resolveAdmin(admin) {
  return exclusively(() => db.transaction(async (tx) => {
    const mapping = await tx.get("SELECT user_id FROM store_admins WHERE store_id = ?", [admin.id]);
    if (mapping) {
      const user = await tx.get("SELECT * FROM users WHERE id = ?", [mapping.user_id]);
      if (!user?.is_active) throw new Error("CRM administrator disabled");
      return user;
    }
    const email = normalizeEmail(admin.email || admin.username);
    let user = await tx.get("SELECT * FROM users WHERE email = ?", [email]);
    // Never silently elevate an existing non-admin account.
    if (user && (user.role !== "admin" || !user.is_active)) throw new Error("CRM account requires administrator reconciliation");
    if (!user) {
      const userId = await insert(tx, "users", {
        email, phone: `store-admin:${admin.id}`, full_name: email,
        // No second credential: a random, unusable password with no retained plaintext.
        password_hash: `disabled$${crypto.randomBytes(32).toString("hex")}`,
        role: "admin", email_verified: 1, phone_verified: 1,
      });
      user = await tx.get("SELECT * FROM users WHERE id = ?", [userId]);
    }
    await insert(tx, "store_admins", { store_id: admin.id, user_id: user.id });
    return user;
  }));
}

export async function deliverStoreEvent(event) {
  return exclusively(() => db.transaction(async (tx) => {
    const existing = await tx.get("SELECT * FROM store_events WHERE event_key = ?", [event.key]);
    if (existing) return existing;
    const phone = normalizePhone(event.phone || "");
    const email = normalizeEmail(event.email || "");
    const keys = [event.userId ? `user:${event.userId}` : "", phone ? `phone:${phone}` : "", email ? `email:${email}` : ""].filter(Boolean);
    let contact = null;
    for (const key of keys) {
      const found = await tx.get("SELECT contact_id FROM store_contacts WHERE identity_key = ?", [key]);
      if (found) {
        contact = await tx.get("SELECT * FROM contacts WHERE id = ?", [found.contact_id]);
        while (contact?.merged_into_id) contact = await tx.get("SELECT * FROM contacts WHERE id = ?", [contact.merged_into_id]);
        if (contact) break;
      }
    }
    if (!contact && (phone || email)) {
      const contacts = await tx.all("SELECT * FROM contacts WHERE merged_into_id IS NULL ORDER BY id");
      const matches = contacts.filter((row) => (phone && normalizePhone(row.phone || "") === phone) || (email && normalizeEmail(row.email || "") === email));
      if (matches.length > 1) throw new Error("Ambiguous CRM contact: reconcile duplicates before retry");
      contact = matches[0];
    }
    if (!contact) {
      const id = await insert(tx, "contacts", { full_name: event.name, phone: event.phone || "", email, source: "store" });
      contact = await tx.get("SELECT * FROM contacts WHERE id = ?", [id]);
    }
    for (const key of keys) {
      const mapping = await tx.get("SELECT id FROM store_contacts WHERE identity_key = ?", [key]);
      if (!mapping) await insert(tx, "store_contacts", { identity_key: key, contact_id: contact.id });
    }
    let orderId = null;
    let dealId = null;
    if (event.kind === "order") {
      orderId = await insert(tx, "orders", {
        number: `SHOP-${event.id}`, contact_id: contact.id,
        total: event.total || 0, status: "draft",
        comment: [event.address, event.comment].filter(Boolean).join("\n"),
      });
      for (const item of event.items || []) {
        await insert(tx, "order_items", { order_id: orderId, name: item.name, quantity: item.quantity, price: item.price, vat_rate: 0 });
      }
    } else {
      const pipeline = await tx.get("SELECT id FROM pipelines WHERE is_default = 1 ORDER BY sort LIMIT 1");
      const stage = pipeline ? await tx.get("SELECT code FROM pipeline_stages WHERE pipeline_id = ? ORDER BY sort LIMIT 1", [pipeline.id]) : null;
      dealId = await insert(tx, "deals", {
        title: `Обратный звонок: ${event.name}`, contact_id: contact.id, source: "store",
        pipeline_id: pipeline?.id ?? null, stage: stage?.code || "new", next_step: "Связаться с клиентом",
      });
    }
    await insert(tx, "activities", {
      type: orderId ? "order" : "note", title: orderId ? `Заказ магазина № ${event.id}` : "Заявка на обратный звонок",
      body: event.comment || "", contact_id: contact.id, order_id: orderId, deal_id: dealId,
    });
    await insert(tx, "store_events", { event_key: event.key, entity_id: event.id, contact_id: contact.id, order_id: orderId, deal_id: dealId });
    return { contact_id: contact.id, order_id: orderId, deal_id: dealId };
  }));
}
