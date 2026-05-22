import { prisma } from "@/lib/prisma";
import { verifyToken, getTokenFromRequest } from "@/lib/auth";
import bcrypt from "bcryptjs";

export async function GET(request: Request) {
  const token = getTokenFromRequest(request);
  if (!token) return Response.json({ error: "Не авторизован" }, { status: 401 });
  const payload = verifyToken(token);
  if (!payload || payload.role !== "user") return Response.json({ error: "Не авторизован" }, { status: 401 });

  const user = await prisma.user.findUnique({
    where: { id: payload.id },
    select: { id: true, email: true, name: true, lastName: true, phone: true, address: true, zipCode: true, region: true, city: true, street: true, building: true, apartment: true, createdAt: true, password: true },
  });
  if (!user) return Response.json({ error: "Пользователь не найден" }, { status: 404 });
  const { password: _pw, ...safeUser } = user;
  return Response.json({ ...safeUser, hasPassword: !!_pw });
}

export async function PUT(request: Request) {
  const token = getTokenFromRequest(request);
  if (!token) return Response.json({ error: "Не авторизован" }, { status: 401 });
  const payload = verifyToken(token);
  if (!payload || payload.role !== "user") return Response.json({ error: "Не авторизован" }, { status: 401 });

  const body = await request.json();
  const { name, lastName, phone, address, email, currentPassword, newPassword, zipCode, region, city, street, building, apartment } = body;

  const data: Record<string, string> = {};
  if (name !== undefined) data.name = name;
  if (lastName !== undefined) data.lastName = lastName;
  if (phone !== undefined) data.phone = phone;
  if (address !== undefined) data.address = address;
  if (zipCode !== undefined) data.zipCode = zipCode;
  if (region !== undefined) data.region = region;
  if (city !== undefined) data.city = city;
  if (street !== undefined) data.street = street;
  if (building !== undefined) data.building = building;
  if (apartment !== undefined) data.apartment = apartment;

  if (email) {
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing && existing.id !== payload.id) {
      return Response.json({ error: "Этот email уже занят" }, { status: 400 });
    }
    data.email = email;
  }

  if (newPassword) {
    if (newPassword.length < 6) {
      return Response.json({ error: "Пароль должен быть минимум 6 символов" }, { status: 400 });
    }
    const user = await prisma.user.findUnique({ where: { id: payload.id } });
    if (!user) return Response.json({ error: "Пользователь не найден" }, { status: 404 });
    // If user already has a password, require current password to change
    if (user.password) {
      if (!currentPassword) {
        return Response.json({ error: "Введите текущий пароль" }, { status: 400 });
      }
      if (!(await bcrypt.compare(currentPassword, user.password))) {
        return Response.json({ error: "Неверный текущий пароль" }, { status: 400 });
      }
    }
    data.password = await bcrypt.hash(newPassword, 10);
  }

  const user = await prisma.user.update({
    where: { id: payload.id },
    data,
    select: { id: true, email: true, name: true, lastName: true, phone: true, address: true, zipCode: true, region: true, city: true, street: true, building: true, apartment: true },
  });
  return Response.json(user);
}
