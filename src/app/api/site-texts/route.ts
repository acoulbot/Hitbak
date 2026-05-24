import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const page = searchParams.get("page");
  if (!page) return Response.json([]);

  const texts = await prisma.siteText.findMany({ where: { page } });
  return Response.json(texts);
}
