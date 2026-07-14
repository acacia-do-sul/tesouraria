import "dotenv/config";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

/**
 * Client Drizzle para scripts CLI (seed, carga inicial, verify). Lê DATABASE_URL
 * direto do ambiente — não passa pelo `@/env` (server-only, só roda no Next).
 * `max: 1` porque scripts são de vida curta.
 */
if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL ausente (defina no .env para rodar scripts).");
}

const sql = postgres(process.env.DATABASE_URL, { max: 1 });

export const db = drizzle(sql, { schema });

/** Encerra a conexão (chame ao fim de um script). */
export async function closeDb(): Promise<void> {
  await sql.end();
}
