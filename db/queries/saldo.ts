import { eq } from "drizzle-orm";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import {
  calcularSaldo,
  type FontesLedger,
  type LinhaExtrato,
  montarExtrato,
} from "../../lib/ledger";
import type * as schema from "../schema";
import { ajustes, atribuicoes, mensalidades } from "../schema";

/** Recebe o client por injeção — serve tanto o app (@/db/client) quanto scripts. */
type DB = PostgresJsDatabase<typeof schema>;

/** Busca as três fontes do razão de um obreiro e as normaliza para o cálculo puro. */
async function fontesDoObreiro(
  db: DB,
  obreiroId: number,
): Promise<FontesLedger> {
  const [mens, pags, ajus] = await Promise.all([
    db
      .select({
        competencia: mensalidades.competencia,
        valor: mensalidades.valor,
      })
      .from(mensalidades)
      .where(eq(mensalidades.obreiroId, obreiroId)),
    db
      .select({ data: atribuicoes.data, valor: atribuicoes.valor })
      .from(atribuicoes)
      .where(eq(atribuicoes.obreiroId, obreiroId)),
    db
      .select({ data: ajustes.data, valor: ajustes.valor })
      .from(ajustes)
      .where(eq(ajustes.obreiroId, obreiroId)),
  ]);

  return {
    // a mensalidade entra no razão no 1º dia da sua competência
    mensalidades: mens.map((m) => ({
      data: `${m.competencia}-01`,
      valor: m.valor,
    })),
    pagamentos: pags.map((p) => ({ data: p.data, valor: p.valor })),
    ajustes: ajus.map((a) => ({ data: a.data, valor: a.valor })),
  };
}

/** Saldo derivado do obreiro (centavos). Negativo = deve. 0 sem dados (ADR-0002). */
export async function saldoDoObreiro(
  db: DB,
  obreiroId: number,
): Promise<number> {
  return calcularSaldo(await fontesDoObreiro(db, obreiroId));
}

/** Extrato/razão do obreiro ordenado por data, com saldo corrente. */
export async function extratoDoObreiro(
  db: DB,
  obreiroId: number,
): Promise<LinhaExtrato[]> {
  return montarExtrato(await fontesDoObreiro(db, obreiroId));
}
