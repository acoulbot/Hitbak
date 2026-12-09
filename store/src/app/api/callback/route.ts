import { prisma } from "@/lib/prisma";
import { enqueueEvent, requestKey } from "@/lib/events";

export async function POST(request: Request) {
  try {
    const key = `callback:${requestKey(request)}`;
    const { name, phone } = await request.json();

    if (!name || !name.trim()) {
      return Response.json({ error: "Укажите ваше имя" }, { status: 400 });
    }

    const digits = phone?.replace(/\D/g, "") || "";
    if (digits.length < 10) {
      return Response.json({ error: "Укажите корректный номер телефона" }, { status: 400 });
    }

    await prisma.$transaction(async (tx) => {
      if (await tx.integrationOutbox.findUnique({ where: { dedupeKey: key } })) return;
      const callback = await tx.callbackRequest.create({ data: { name: name.trim(), phone: phone.trim() } });
      await enqueueEvent(tx, { key, id: callback.id, kind: "callback", name: callback.name, phone: callback.phone });
    });

    return Response.json({ success: true });
  } catch {
    return Response.json({ error: "Ошибка сервера" }, { status: 500 });
  }
}
