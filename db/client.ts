import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { env } from "@/env";
import * as schema from "./schema";

/**
 * Client Drizzle (postgres-js) para o app. Portável: mesmo driver para Postgres
 * local (Docker) e Neon (via TCP). Um client por processo (singleton) para não
 * abrir conexões a cada HMR em dev.
 */
const globalForDb = globalThis as unknown as {
  __sql?: ReturnType<typeof postgres>;
};

const sql = globalForDb.__sql ?? postgres(env.DATABASE_URL, { prepare: false });
if (process.env.NODE_ENV !== "production") globalForDb.__sql = sql;

export const db = drizzle(sql, { schema });
