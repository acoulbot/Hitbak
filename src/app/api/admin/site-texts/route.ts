import { prisma } from "@/lib/prisma";
import { verifyToken, getTokenFromRequest } from "@/lib/auth";

function checkAdmin(request: Request): boolean {
  const token = getTokenFromRequest(request);
  if (!token) return false;
  const payload = verifyToken(token);
  return !!payload && payload.role === "admin";
}

export async function GET(request: Request) {
  if (!checkAdmin(request)) return Response.json({ error: "Нет доступа" }, { status: 401 });
  const texts = await prisma.siteText.findMany({ orderBy: { updatedAt: "desc" } });
  return Response.json(texts);
}

export async function PUT(request: Request) {
  if (!checkAdmin(request)) return Response.json({ error: "Нет доступа" }, { status: 401 });

  const { page, selector, value } = await request.json();
  if (!page || !selector) return Response.json({ error: "page и selector обязательны" }, { status: 400 });

  const text = await prisma.siteText.upsert({
    where: { page_selector: { page, selector } },
    create: { page, selector, value: value || "" },
    update: { value: value || "" },
  });
  return Response.json(text);
}

export async function DELETE(request: Request) {
  if (!checkAdmin(request)) return Response.json({ error: "Нет доступа" }, { status: 401 });

  const { page, selector } = await request.json();
  if (!page || !selector) return Response.json({ error: "page и selector обязательны" }, { status: 400 });

  await prisma.siteText.deleteMany({ where: { page, selector } });
  return Response.json({ ok: true });
}
