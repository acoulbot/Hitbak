import type { Prisma } from "@/generated/prisma/client";

export interface StoreEvent {
  key: string;
  id: string;
  kind: "order" | "callback";
  name: string;
  phone: string;
  email?: string;
  userId?: string;
  address?: string;
  comment?: string;
  total?: number;
  items?: { name: string; quantity: number; price: number }[];
}

export async function enqueueEvent(tx: Prisma.TransactionClient, event: StoreEvent) {
  await tx.integrationOutbox.create({ data: {
    eventType: event.kind, aggregateId: event.id, dedupeKey: event.key,
    payload: JSON.stringify(event),
  } });
  const recipients = [...new Set((process.env.ORDER_NOTIFICATION_EMAILS || "s9671027862@yandex.ru,acoulbot@gmail.com")
    .split(",").map((email) => email.trim().toLowerCase()).filter(Boolean))];
  if (!recipients.length || recipients.some((email) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
    throw new Error("ORDER_NOTIFICATION_EMAILS must contain valid email addresses");
  }
  for (const recipient of recipients) {
    await tx.notificationOutbox.create({ data: {
      eventType: event.kind, aggregateId: event.id, dedupeKey: `${event.key}:${recipient}`,
      payload: JSON.stringify({ event, recipient }),
    } });
  }
}

export function requestKey(request: Request): string {
  const key = request.headers.get("idempotency-key");
  if (!key || key.length > 128 || !/^[a-zA-Z0-9_-]+$/.test(key)) {
    throw new Error("Передайте Idempotency-Key (до 128 букв, цифр, дефисов)");
  }
  return key;
}
