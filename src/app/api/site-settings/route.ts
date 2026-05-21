import { prisma } from "@/lib/prisma";

export const revalidate = 60;

export async function GET() {
  const settings = await prisma.siteSetting.findMany();
  const map: Record<string, string> = {};
  for (const s of settings) map[s.key] = s.value;
  return Response.json(map);
}
