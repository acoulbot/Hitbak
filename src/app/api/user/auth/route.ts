import { prisma } from "@/lib/prisma";
import { signToken } from "@/lib/auth";
import { rateLimit, getClientIp } from "@/lib/rateLimit";
import bcrypt from "bcryptjs";

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = rateLimit(`user-auth:${ip}`, 10, 15 * 60 * 1000);
  if (!rl.ok) {
    return Response.json({ error: "Слишком много попыток. Попробуйте через 15 минут." }, { status: 429 });
  }

  const { email, password, verified } = await request.json();

  if (!email || !email.includes("@")) {
    return Response.json({ error: "Укажите корректный email" }, { status: 400 });
  }

  // Login by email + password
  if (password) {
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !user.password) {
      return Response.json({ error: "Неверный email или пароль" }, { status: 401 });
    }
    const valid = await bcrypt.compare(password, user.password);
    if (!valid) {
      return Response.json({ error: "Неверный email или пароль" }, { status: 401 });
    }
    const token = signToken({ id: user.id, email: user.email, role: "user" });
    return Response.json({
      token,
      user: { id: user.id, email: user.email, name: user.name },
    });
  }

  // Login by verified email code
  if (!verified) {
    return Response.json({ error: "Подтвердите email" }, { status: 400 });
  }

  let user = await prisma.user.findUnique({ where: { email } });

  if (!user) {
    user = await prisma.user.create({
      data: { email, password: "" },
    });
  }

  const token = signToken({ id: user.id, email: user.email, role: "user" });
  return Response.json({
    token,
    user: { id: user.id, email: user.email, name: user.name },
  });
}

// Check if user has password set
export async function GET(request: Request) {
  const url = new URL(request.url);
  const email = url.searchParams.get("email");
  if (!email) return Response.json({ hasPassword: false });

  const user = await prisma.user.findUnique({ where: { email }, select: { password: true } });
  return Response.json({ hasPassword: !!(user && user.password) });
}
