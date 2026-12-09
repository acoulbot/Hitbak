import { prisma } from "@/lib/prisma";
import { verifyToken, getTokenFromRequest } from "@/lib/auth";
import { enqueueEvent, requestKey } from "@/lib/events";

function getUserId(request: Request): string | null {
  const token = getTokenFromRequest(request);
  if (!token) return null;
  const payload = verifyToken(token);
  if (!payload || payload.role !== "user") return null;
  return payload.id;
}

export async function GET(request: Request) {
  const userId = getUserId(request);
  if (!userId) return Response.json({ error: "Не авторизован" }, { status: 401 });

  const orders = await prisma.order.findMany({
    where: { userId },
    include: { items: { include: { product: true } } },
    orderBy: { createdAt: "desc" },
  });
  return Response.json(orders);
}

export async function POST(request: Request) {
  const userId = getUserId(request);
  if (!userId) return Response.json({ error: "Не авторизован" }, { status: 401 });

  let key: string;
  try { key = `account:${userId}:${requestKey(request)}`; } catch (err) {
    return Response.json({ error: (err as Error).message }, { status: 400 });
  }
  const previous = await prisma.integrationOutbox.findUnique({ where: { dedupeKey: key } });
  if (previous) {
    const order = await prisma.order.findUnique({ where: { id: previous.aggregateId }, include: { items: { include: { product: true } } } });
    return Response.json(order);
  }

  const { name, phone, address, comment } = await request.json();
  if (!name || !phone || !address) {
    return Response.json({ error: "Заполните имя, телефон и адрес" }, { status: 400 });
  }

  try {
  const order = await prisma.$transaction(async (tx) => {
  const replay = await tx.integrationOutbox.findUnique({ where: { dedupeKey: key } });
  if (replay) return tx.order.findUniqueOrThrow({ where: { id: replay.aggregateId }, include: { items: { include: { product: true } }, user: { select: { email: true } } } });
  const cartItems = await tx.cartItem.findMany({
    where: { userId },
    include: { product: true },
  });

  if (cartItems.length === 0) {
    throw new Error("Корзина пуста");
  }

  const total = cartItems.reduce((sum, item) => sum + item.product.price * item.quantity, 0);

  const order = await tx.order.create({
    data: {
      userId,
      total,
      name,
      phone,
      address,
      comment: comment || "",
      items: {
        create: cartItems.map((item) => ({
          productId: item.productId,
          quantity: item.quantity,
          price: item.product.price,
        })),
      },
    },
    include: { items: { include: { product: true } }, user: { select: { email: true } } },
  });

  await tx.cartItem.deleteMany({ where: { userId } });
  await enqueueEvent(tx, { key, id: order.id, kind: "order", name, phone, address,
    comment: comment || "", userId, email: order.user.email, total,
    items: order.items.map((item) => ({ name: item.product.name, quantity: item.quantity, price: item.price })) });
  await tx.notificationOutbox.create({ data: { eventType: "confirmation", aggregateId: order.id,
    dedupeKey: `${key}:confirmation`, payload: JSON.stringify({ recipient: order.user.email, confirmation: true,
      event: { key, id: order.id, kind: "order", name, phone, address, comment: comment || "", total,
        items: order.items.map((item) => ({ name: item.product.name, quantity: item.quantity, price: item.price })) } }) } });
  return order;
  });
  return Response.json(order);
  } catch {
    return Response.json({ error: "Не удалось оформить заказ; проверьте корзину и повторите попытку" }, { status: 400 });
  }
}
