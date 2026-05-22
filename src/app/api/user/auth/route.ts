import { prisma } from "@/lib/prisma";
import { signToken } from "@/lib/auth";

export async function POST(request: Request) {
  const { email, verified } = await request.json();

  if (!email || !email.includes("@")) {
    return Response.json({ error: "Укажите корректный email" }, { status: 400 });
  }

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
