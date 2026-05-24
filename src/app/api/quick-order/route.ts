import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyToken, getTokenFromRequest } from "@/lib/auth";
import { sendOrderConfirmationToClient, sendOrderNotificationToAdmin, sendQuickOrderNotificationToAdmin } from "@/lib/email";
import { rateLimit, getClientIp } from "@/lib/rateLimit";

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const rl = rateLimit(`quick-order:${ip}`, 5, 60 * 60 * 1000);
  if (!rl.ok) {
    return NextResponse.json({ error: "Слишком много заказов. Попробуйте через час." }, { status: 429 });
  }

  const body = await req.json();
  const { name, phone, email, comment, items, productId, productName, quantity, total } = body;

  if (!name || !phone) {
    return NextResponse.json({ error: "Имя и телефон обязательны" }, { status: 400 });
  }

  if (/\d/.test(name)) {
    return NextResponse.json({ error: "Имя не может содержать цифры" }, { status: 400 });
  }

  const phoneDigits = phone.replace(/\D/g, "");
  if (phoneDigits.length < 10) {
    return NextResponse.json({ error: "Некорректный телефон" }, { status: 400 });
  }

  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: "Некорректный email" }, { status: 400 });
  }

  const extra = [email ? `Email: ${email}` : "", comment || ""].filter(Boolean).join(" | ");

  // Check if user is authenticated
  const token = getTokenFromRequest(req);
  let userId: string | null = null;
  if (token) {
    const payload = verifyToken(token);
    if (payload && payload.role === "user") userId = payload.id;
  }

  // If user is not logged in but provided email, try to find/create user
  if (!userId && email) {
    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) userId = existingUser.id;
  }

  if (items && Array.isArray(items) && items.length > 0) {
    const quickOrder = await prisma.quickOrder.create({
      data: {
        name: extra ? `${name} [${extra}]` : name,
        phone,
        productId: "cart-order",
        productName: items.map((i: { name: string; quantity: number }) => `${i.name} x${i.quantity}`).join("; "),
        quantity: items.reduce((s: number, i: { quantity: number }) => s + i.quantity, 0),
      },
    });

    // Also create a proper Order if user is identified
    if (userId) {
      const orderTotal = total || items.reduce((s: number, i: { price: number; quantity: number }) => s + i.price * i.quantity, 0);
      const order = await prisma.order.create({
        data: {
          userId,
          total: orderTotal,
          name,
          phone,
          address: "",
          comment: comment || "",
          items: {
            create: items.map((i: { productId: string; quantity: number; price: number }) => ({
              productId: i.productId,
              quantity: i.quantity,
              price: i.price,
            })),
          },
        },
        include: { items: { include: { product: true } } },
      });

      if (email) {
        sendOrderConfirmationToClient(email, order);
      }
      sendOrderNotificationToAdmin(order, email || "не указан");
    } else {
      // Guest order — still notify admin
      sendQuickOrderNotificationToAdmin(
        quickOrder,
        email || undefined,
        comment || undefined,
        items as { name: string; quantity: number; price: number }[],
        total || undefined,
      );
    }

    return NextResponse.json({ success: true, id: quickOrder.id });
  }

  if (!productId) {
    return NextResponse.json({ error: "Товар или корзина обязательны" }, { status: 400 });
  }

  const quickOrder = await prisma.quickOrder.create({
    data: {
      name: extra ? `${name} [${extra}]` : name,
      phone,
      productId,
      productName: productName || "",
      quantity: quantity || 1,
    },
  });

  // Also create a proper Order for single product if user is identified
  if (userId && productId !== "cart-order") {
    const product = await prisma.product.findUnique({ where: { id: productId } });
    if (product) {
      const order = await prisma.order.create({
        data: {
          userId,
          total: product.price * (quantity || 1),
          name,
          phone,
          address: "",
          comment: comment || "",
          items: {
            create: [{ productId, quantity: quantity || 1, price: product.price }],
          },
        },
        include: { items: { include: { product: true } } },
      });

      if (email) {
        sendOrderConfirmationToClient(email, order);
      }
      sendOrderNotificationToAdmin(order, email || "не указан");
    }
  } else if (!userId) {
    // Guest single product order — notify admin
    sendQuickOrderNotificationToAdmin(
      quickOrder,
      email || undefined,
      comment || undefined,
      undefined,
      undefined,
    );
  }

  return NextResponse.json({ success: true, id: quickOrder.id });
}
