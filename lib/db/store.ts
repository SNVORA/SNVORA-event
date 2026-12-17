import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { DatabaseSchema } from "@/types";
import { createInitialSeedData } from "./seed-data";

const DATA_DIR = path.join(process.cwd(), "data");
const DB_FILE_PATH = path.join(DATA_DIR, "snvora-db.json");

function ensureDbFile(): DatabaseSchema {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_FILE_PATH)) {
    const initial = createInitialSeedData();
    fs.writeFileSync(DB_FILE_PATH, JSON.stringify(initial, null, 2), "utf8");
    return initial;
  }
  const raw = fs.readFileSync(DB_FILE_PATH, "utf8");
  const parsed = JSON.parse(raw) as DatabaseSchema;
  if (!Array.isArray(parsed.authTokens)) parsed.authTokens = [];
  return parsed;
}

export function readDatabase(): DatabaseSchema {
  return ensureDbFile();
}

export function writeDatabase(nextData: DatabaseSchema): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tempPath = `${DB_FILE_PATH}.${crypto.randomBytes(4).toString("hex")}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(nextData, null, 2), "utf8");
  fs.renameSync(tempPath, DB_FILE_PATH);
}

export function updateDatabase<T>(updater: (db: DatabaseSchema) => T): T {
  const db = readDatabase();
  const result = updater(db);
  writeDatabase(db);
  return result;
}

export function generateId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}

export function generateBookingCode(existingCount: number): string {
  const num = 1001 + existingCount;
  return `SNV-2026-${num}`;
}
