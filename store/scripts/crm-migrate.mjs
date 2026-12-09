import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import nextEnv from "@next/env";
nextEnv.loadEnvConfig(process.cwd());
process.env.UNIFIED_APP = "true";
process.env.CRM_DATA_DIR ||= path.resolve("../crm/data");
const initialize = process.argv.includes("--initialize-new-crm");
const file = path.join(process.env.CRM_DATA_DIR, "rucrm.db");
if (!process.env.CRM_DATABASE_URL && !fs.existsSync(file) && !initialize) throw new Error("CRM DB missing. For a NEW CRM only, explicitly pass --initialize-new-crm");
if (initialize && (process.env.CRM_DATABASE_URL || fs.existsSync(file))) throw new Error("Initialization refused: database already exists or uses PostgreSQL");
const { initDb, db } = await import(pathToFileURL(path.resolve(process.env.CRM_SOURCE_DIR || "../crm", "server/db.js")));
try { await initDb(); } finally { await db.close(); }
