// Explicit local fixture, never seed or replace a live database.
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
if (!process.env.FIXTURE_DIR || !path.isAbsolute(process.env.FIXTURE_DIR)) throw new Error("Specify an absolute, NEW FIXTURE_DIR");
const dir = process.env.FIXTURE_DIR;
if (fs.existsSync(dir)) throw new Error("Fixture destination must not exist");
fs.mkdirSync(dir, { recursive: true });
const db = new DatabaseSync(path.join(dir, "store.db"));
for (const migration of fs.readdirSync("prisma/migrations").filter((name) => /^\d/.test(name)).sort()) db.exec(fs.readFileSync(path.join("prisma/migrations", migration, "migration.sql"), "utf8"));
db.prepare('INSERT INTO "Category" (id,name,slug) VALUES (?,?,?)').run("fixture-category", "Тестовая категория", "fixture-category");
db.prepare('INSERT INTO "Product" (id,name,slug,price,"categoryId","inStock","updatedAt") VALUES (?,?,?,?,?,?,?)').run("fixture-product", "Тестовый товар", "fixture-product", 125, "fixture-category", 20, new Date().toISOString());
db.close();
console.info(`Isolated fixture: ${dir}`);
