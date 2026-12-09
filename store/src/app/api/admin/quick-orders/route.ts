import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyToken, getTokenFromRequest } from "@/lib/auth";

export async function GET(request: Request) {
  const token = getTokenFromRequest(request);
  if (!token || verifyToken(token)?.role !== "admin") return NextResponse.json({ error: "Нет доступа" }, { status: 401 });
  const orders = await prisma.quickOrder.findMany({
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json(orders);
}
