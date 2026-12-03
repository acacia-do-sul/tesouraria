import "server-only";
import { and, desc, gte, lt } from "drizzle-orm";
import { db } from "@/db/client";
import { auditoria } from "@/db/schema";

/**
 * Eventos de auditoria no intervalo de dias civis [de, ate] (AAAA-MM-DD, inclusive),
 * mais recentes primeiro. Os dias são interpretados no fuso de São Paulo.
 */
export function listAuditoria(de: string, ate: string) {
  return db
    .select()
    .from(auditoria)
    .where(
      and(
        gte(auditoria.em, new Date(`${de}T00:00:00-03:00`)),
        lt(
          auditoria.em,
          new Date(new Date(`${ate}T00:00:00-03:00`).getTime() + 86_400_000),
        ),
      ),
    )
    .orderBy(desc(auditoria.em))
    .limit(2000);
}

export type AuditoriaRow = Awaited<ReturnType<typeof listAuditoria>>[number];
