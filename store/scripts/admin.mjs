import process from "node:process";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import nextEnv from "@next/env";
import bcrypt from "bcryptjs";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
nextEnv.loadEnvConfig(process.cwd());
const email = process.argv[2]?.trim().toLowerCase();
if (!["s9671027862@yandex.ru", "acoulbot@gmail.com"].includes(email)) throw new Error("Specify one of the two administrator email addresses");
if (!process.stdin.isTTY) throw new Error("Interactive terminal required. Passwords must not be piped or supplied as arguments.");
const file = path.resolve(process.env.DATABASE_URL?.replace(/^file:/, "") || "dev.db");
if (!fs.existsSync(file)) throw new Error("Existing store database not found");
function hidden(prompt) {
  return new Promise((resolve) => {
    process.stdout.write(prompt);
    let value = "";
    process.stdin.setRawMode(true);
    process.stdin.resume();
    const receive = (chunk) => {
      for (const char of chunk.toString()) {
        if (char === "\u0003") { process.stdin.setRawMode(false); process.exit(130); }
        if (char === "\r" || char === "\n") {
          process.stdin.off("data", receive); process.stdin.setRawMode(false); process.stdin.pause();
          process.stdout.write("\n"); resolve(value); return;
        }
        if (char === "\u007f" || char === "\b") value = value.slice(0, -1);
        else if (char >= " ") value += char;
      }
    };
    process.stdin.on("data", receive);
  });
}
const password = await hidden(`New independent password for ${email}: `);
if (password.length < 12 || Buffer.byteLength(password) > 72) throw new Error("Use at least 12 characters and at most 72 UTF-8 bytes");
if (password !== await hidden("Repeat password: ")) throw new Error("Passwords differ");
const { PrismaClient } = createRequire(import.meta.url)("../src/generated/prisma/client.ts");
const prisma = new PrismaClient({ adapter: new PrismaBetterSqlite3({ url: `file:${file}` }) });
try {
  const existing = await prisma.admin.findFirst({ where: { OR: [{ email }, { username: email }] } });
  const others = await prisma.admin.findMany({ where: existing ? { id: { not: existing.id } } : {} });
  for (const other of others) if (await bcrypt.compare(password, other.password)) throw new Error("Choose a password different from the other administrator passwords");
  const hash = await bcrypt.hash(password, 12);
  if (existing) await prisma.admin.update({ where: { id: existing.id }, data: { email, password: hash } });
  else await prisma.admin.create({ data: { email, username: email, password: hash } });
  console.info(`Administrator ready: ${email}. Password stored as bcrypt only.`);
} finally { await prisma.$disconnect(); }
