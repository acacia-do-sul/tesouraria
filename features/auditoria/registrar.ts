import "server-only";
import type { db } from "@/db/client";
import { auditoria, type DetalhesAuditoria } from "@/db/schema";

/** O client do app ou uma transação aberta — grava o log junto da alteração. */
export type DbOuTx =
  | typeof db
  | Parameters<Parameters<typeof db.transaction>[0]>[0];

export type EventoAuditoria = {
  por: string | undefined;
  acao: string;
  entidade: string;
  entidadeId?: number | null;
  resumo: string;
  detalhes?: DetalhesAuditoria | null;
};

/**
 * Grava uma linha de auditoria. Passe a transação da alteração (`tx`) para que o
 * log e a mudança sejam atômicos: se um falhar, nenhum dos dois fica gravado.
 */
export async function registrarAuditoria(
  client: DbOuTx,
  ev: EventoAuditoria,
): Promise<void> {
  await client.insert(auditoria).values({
    por: ev.por ?? "desconhecido",
    acao: ev.acao,
    entidade: ev.entidade,
    entidadeId: ev.entidadeId ?? null,
    resumo: ev.resumo.slice(0, 300),
    detalhes: ev.detalhes ?? null,
  });
}
