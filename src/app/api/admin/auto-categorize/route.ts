import { prisma } from "@/lib/prisma";
import { verifyToken, getTokenFromRequest } from "@/lib/auth";
import { autoDetectCategory } from "@/lib/autoCategory";

function checkAdmin(request: Request): boolean {
  const token = getTokenFromRequest(request);
  if (!token) return false;
  const payload = verifyToken(token);
  return !!payload && payload.role === "admin";
}

export async function POST(request: Request) {
  if (!checkAdmin(request)) return Response.json({ error: "Нет доступа" }, { status: 401 });

  const body = await request.json();
  const { ids, all } = body as { ids?: string[]; all?: boolean };

  const allCategories = await prisma.category.findMany({ orderBy: { order: "asc" } });
  const catByName = new Map(allCategories.map((c: { name: string; id: string }) => [c.name.toLowerCase(), c.id]));

  const where = all ? {} : ids && ids.length > 0 ? { id: { in: ids } } : {};
  const products = await prisma.product.findMany({ where, select: { id: true, name: true, categoryId: true } });

  let updated = 0;
  let skipped = 0;

  for (const product of products) {
    const detectedName = autoDetectCategory(product.name);
    if (!detectedName) {
      skipped++;
      continue;
    }

    const catId = catByName.get(detectedName.toLowerCase());
    if (!catId) {
      skipped++;
      continue;
    }

    if (product.categoryId === catId) {
      skipped++;
      continue;
    }

    await prisma.product.update({
      where: { id: product.id },
      data: { categoryId: catId },
    });
    updated++;
  }

  return Response.json({ updated, skipped, total: products.length });
}
