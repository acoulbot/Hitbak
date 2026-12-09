import Database from "better-sqlite3";
import path from "path";

let db: Database.Database | null = null;

export function getDb(): Database.Database {
  if (!db) {
    const configured = process.env.DATABASE_URL;
    const dbPath = configured?.startsWith("file:") ? path.resolve(process.cwd(), configured.slice(5)) : path.join(process.cwd(), "dev.db");
    db = new Database(dbPath);
    db.pragma("journal_mode = WAL");
  }
  return db;
}
