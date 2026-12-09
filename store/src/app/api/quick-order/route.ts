import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { enqueueEvent, requestKey } from "@/lib/events";
import { verifyToken, getTokenFromRequest } from "@/lib/auth";

export async function POST(req: NextRequest) {
  let key: string;
  try { key = `quick:${requestKey(req)}`; } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 400 });
  }
  const token = getTokenFromRequest(req);
  const user = token ? verifyToken(token) : null;
  const userId = user?.role === "user" ? user.id : undefined;
  const dedupeKey = `${key}:${userId || "guest"}`;
  try {
    const body = await req.json();
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const phone = typeof body.phone === "string" ? body.phone.trim() : "";
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const comment = typeof body.comment === "string" ? body.comment.slice(0, 4000) : "";
    if (!name || name.length > 200 || /\d/.test(name) || phone.replace(/\D/g, "").length < 10 || phone.length > 40) {
      return NextResponse.json({ error: "Укажите корректные имя и телефон" }, { status: 400 });
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: "Некорректный email" }, { status: 400 });
    }
    const requested = Array.isArray(body.items) && body.items.length ? body.items
      : body.productId ? [{ productId: body.productId, quantity: body.quantity ?? 1 }] : [];
    if (!requested.length || requested.length > 100 || requested.some((item: { productId?: unknown; quantity?: unknown }) =>
      typeof item.productId !== "string" || !Number.isSafeInteger(item.quantity) || Number(item.quantity) < 1 || Number(item.quantity) > 10000)) {
      return NextResponse.json({ error: "Укажите товары и положительное целое количество" }, { status: 400 });
    }
    const result = await prisma.$transaction(async (tx) => {
      const previous = await tx.integrationOutbox.findUnique({ where: { dedupeKey } });
      if (previous) return { id: previous.aggregateId };
      if (userId && !(await tx.user.findUnique({ where: { id: userId }, select: { id: true } }))) throw new Error("Пользователь не найден");
      const products = await tx.product.findMany({ where: { id: { in: requested.map((item: { productId: string }) => item.productId) } } });
      const positions = requested.map((item: { productId: string; quantity: number }) => {
        const product = products.find((p) => p.id === item.productId);
        if (!product) throw new Error("Товар не найден в каталоге");
        return { name: product.name, price: product.price, quantity: item.quantity };
      });
      const total = Math.round(positions.reduce((sum: number, item: { price: number; quantity: number }) => sum + item.price * item.quantity, 0) * 100) / 100;
      const order = await tx.quickOrder.create({ data: {
        name, phone, email, comment, total,
        productId: requested.length === 1 ? requested[0].productId : "cart-order",
        productName: positions.map((item: { name: string; quantity: number }) => `${item.name} x${item.quantity}`).join("; "),
        quantity: positions.reduce((sum: number, item: { quantity: number }) => sum + item.quantity, 0),
      } });
      await enqueueEvent(tx, { key: dedupeKey, id: order.id, kind: "order", name, phone, email, comment, total, items: positions, userId });
      return { id: order.id };
    });
    return NextResponse.json({ success: true, id: result.id });
  } catch (err) {
    // A concurrent replay can lose the unique-key race after the other commits.
    const previous = await prisma.integrationOutbox.findUnique({ where: { dedupeKey } });
    if (previous) return NextResponse.json({ success: true, id: previous.aggregateId });
    console.error("quick_order_failed", { type: err instanceof Error ? err.name : "unknown" });
    return NextResponse.json({ error: "Не удалось оформить заказ. Проверьте товары и повторите попытку." }, { status: 400 });
  }
}
