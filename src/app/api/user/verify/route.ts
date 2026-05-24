import { prisma } from "@/lib/prisma";
import { sendVerificationCode } from "@/lib/email";
import { rateLimit, getClientIp } from "@/lib/rateLimit";

function generateCode(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const { action, email, code } = await request.json();

    if (action === "send-code") {
      const rl = rateLimit(`send-code:${ip}`, 5, 10 * 60 * 1000);
      if (!rl.ok) {
        return Response.json({ error: "Слишком много запросов. Попробуйте позже." }, { status: 429 });
      }
      if (!email || !email.includes("@")) {
        return Response.json({ error: "Укажите корректный email" }, { status: 400 });
      }

      const verificationCode = generateCode();
      const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

      await prisma.emailVerification.deleteMany({ where: { email } });
      await prisma.emailVerification.create({
        data: { email, code: verificationCode, expiresAt },
      });

      await sendVerificationCode(email, verificationCode);
      return Response.json({ success: true, message: "Код отправлен на email" });
    }

    if (action === "verify-code") {
      const rl = rateLimit(`verify-code:${ip}:${email}`, 5, 10 * 60 * 1000);
      if (!rl.ok) {
        return Response.json({ error: "Слишком много попыток. Запросите новый код." }, { status: 429 });
      }
      if (!email || !code) {
        return Response.json({ error: "Укажите email и код" }, { status: 400 });
      }

      const verification = await prisma.emailVerification.findFirst({
        where: { email, code },
        orderBy: { createdAt: "desc" },
      });

      if (!verification) {
        return Response.json({ error: "Неверный код подтверждения" }, { status: 400 });
      }

      if (new Date() > verification.expiresAt) {
        await prisma.emailVerification.delete({ where: { id: verification.id } });
        return Response.json({ error: "Код истёк, запросите новый" }, { status: 400 });
      }

      await prisma.emailVerification.deleteMany({ where: { email } });
      return Response.json({ verified: true });
    }

    return Response.json({ error: "Неизвестное действие" }, { status: 400 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Ошибка сервера";
    return Response.json({ error: message }, { status: 500 });
  }
}
