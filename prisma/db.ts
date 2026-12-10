// Prisma 8 adatbázis kliens (PostgreSQL) – modul szintű singleton.
// A route handlerek importálják: import { db } from "@/prisma/db";
// Szerverben soha ne hívd a db.close()-t, a connection pool a folyamat élettartamáig él.

import postgres from "@prisma/orm-postgres/runtime";
import { contractFromJson } from "@prisma/orm-postgres/static";

import type { Contract } from "./contract.d";
import contractJson from "./contract.json" with { type: "json" };

export const contract = contractFromJson<Contract>(contractJson);

// Next.js dev módban a HMR újratölti a modulokat: a globalThis-en tárolt példánnyal
// elkerüljük, hogy minden módosítás után új connection pool nyíljon.
const globalForDb = globalThis as unknown as { db?: ReturnType<typeof createDb> };

function createDb() {
  return postgres({ contract, url: process.env["DATABASE_URL"] });
}

export const db = globalForDb.db ?? createDb();

if (process.env.NODE_ENV !== "production") globalForDb.db = db;
