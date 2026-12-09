import { prisma } from "@/lib/prisma";
import { signToken, verifyToken, getTokenFromRequest } from "@/lib/auth";
import bcrypt from "bcryptjs";

function sessionHeaders(token: string) {
  return { "Set-Cookie": `crm_admin=${token}; HttpOnly; SameSite=Strict; Path=/api/crm; Max-Age=2592000${process.env.NODE_ENV === "production" ? "; Secure" : ""}`, "Cache-Control": "no-store" };
}

export async function POST(request: Request) {
  const { username, email, password } = await request.json();
  const identifier = String(email || username || "").trim();

  if (!identifier || !password) {
    return Response.json({ error: "Введите логин и пароль" }, { status: 400 });
  }

  const admin = await prisma.admin.findFirst({
    where: { OR: [{ username: identifier }, { email: identifier.toLowerCase() }] },
  });

  if (!admin || !(await bcrypt.compare(password, admin.password))) {
    return Response.json({ error: "Неверный логин или пароль" }, { status: 401 });
  }

  const token = signToken({ id: admin.id, username: admin.username, email: admin.email || admin.username, role: "admin" });
  return Response.json({ token, username: admin.email || admin.username, email: admin.email || admin.username }, { headers: sessionHeaders(token) });
}

export async function PUT(request: Request) {
  const token = getTokenFromRequest(request);
  if (!token) return Response.json({ error: "Не авторизован" }, { status: 401 });
  const payload = verifyToken(token);
  if (!payload || payload.role !== "admin") return Response.json({ error: "Не авторизован" }, { status: 401 });

  const { currentPassword, newPassword, newUsername, newEmail } = await request.json();

  const admin = await prisma.admin.findUnique({ where: { id: payload.id } });
  if (!admin) return Response.json({ error: "Админ не найден" }, { status: 404 });

  if (newPassword) {
    if (!currentPassword) return Response.json({ error: "Введите текущий пароль" }, { status: 400 });
    if (newPassword.length < 12 || Buffer.byteLength(newPassword, "utf8") > 72) return Response.json({ error: "Пароль: минимум 12 символов, максимум 72 байта" }, { status: 400 });
    if (!(await bcrypt.compare(currentPassword, admin.password))) {
      return Response.json({ error: "Неверный текущий пароль" }, { status: 400 });
    }
    const otherAdmins = await prisma.admin.findMany({ where: { id: { not: admin.id } }, select: { password: true } });
    for (const other of otherAdmins) if (await bcrypt.compare(newPassword, other.password)) {
      return Response.json({ error: "Выберите независимый пароль, отличный от пароля другого администратора" }, { status: 400 });
    }
  }

  const data: Record<string, string> = {};
  if (newUsername && newUsername !== admin.username) {
    const existing = await prisma.admin.findUnique({ where: { username: newUsername } });
    if (existing) return Response.json({ error: "Этот логин уже занят" }, { status: 400 });
    data.username = newUsername;
  }
  if (newEmail && newEmail !== (admin.email || "")) {
    const normalizedEmail = String(newEmail).trim().toLowerCase();
    const existing = await prisma.admin.findFirst({ where: { email: normalizedEmail, NOT: { id: admin.id } } });
    if (existing) return Response.json({ error: "Этот email уже занят" }, { status: 400 });
    data.email = normalizedEmail;
  }
  if (newPassword) {
    data.password = await bcrypt.hash(newPassword, 10);
  }

  if (Object.keys(data).length === 0) {
    return Response.json({ error: "Нечего обновлять" }, { status: 400 });
  }

  await prisma.admin.update({ where: { id: payload.id }, data });
  const nextUsername = data.username || admin.username;
  const nextEmail = data.email || admin.email || nextUsername;
  const newToken = signToken({ id: admin.id, username: nextUsername, email: nextEmail, role: "admin" });
  return Response.json({ success: true, token: newToken, username: nextUsername, email: nextEmail }, { headers: sessionHeaders(newToken) });
}

export async function DELETE() {
  return Response.json({ success: true }, { headers: { "Set-Cookie": `crm_admin=; HttpOnly; SameSite=Strict; Path=/api/crm; Max-Age=0${process.env.NODE_ENV === "production" ? "; Secure" : ""}` } });
}
