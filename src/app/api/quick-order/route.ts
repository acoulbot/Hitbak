import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { name, phone, email, comment, items, productId, productName, quantity } = body;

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

  if (items && Array.isArray(items) && items.length > 0) {
    const order = await prisma.quickOrder.create({
      data: {
        name,
        phone,
        productId: "cart-order",
        productName: items.map((i: { name: string; quantity: number }) => `${i.name} x${i.quantity}`).join("; "),
        quantity: items.reduce((s: number, i: { quantity: number }) => s + i.quantity, 0),
        comment: [email ? `Email: ${email}` : "", comment || ""].filter(Boolean).join(" | "),
      },
    });
    return NextResponse.json({ success: true, id: order.id });
  }

  if (!productId) {
    return NextResponse.json({ error: "Товар или корзина обязательны" }, { status: 400 });
  }

  const order = await prisma.quickOrder.create({
    data: {
      name,
      phone,
      productId,
      productName: productName || "",
      quantity: quantity || 1,
      comment: [email ? `Email: ${email}` : "", comment || ""].filter(Boolean).join(" | "),
    },
  });

  return NextResponse.json({ success: true, id: order.id });
}
