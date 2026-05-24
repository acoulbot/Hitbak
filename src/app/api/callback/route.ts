import { prisma } from "@/lib/prisma";
import { rateLimit, getClientIp } from "@/lib/rateLimit";

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rl = rateLimit(`callback:${ip}`, 5, 60 * 60 * 1000);
    if (!rl.ok) {
      return Response.json({ error: "Слишком много запросов. Попробуйте через час." }, { status: 429 });
    }

    const { name, phone } = await request.json();

    if (!name || !name.trim()) {
      return Response.json({ error: "Укажите ваше имя" }, { status: 400 });
    }

    const digits = phone?.replace(/\D/g, "") || "";
    if (digits.length < 10) {
      return Response.json({ error: "Укажите корректный номер телефона" }, { status: 400 });
    }

    await prisma.callbackRequest.create({
      data: { name: name.trim(), phone: phone.trim() },
    });

    return Response.json({ success: true });
  } catch {
    return Response.json({ error: "Ошибка сервера" }, { status: 500 });
  }
}
