import "server-only";
import type { ExtractTablesWithRelations } from "drizzle-orm";
import { and, asc, desc, eq, isNull, lte, sql } from "drizzle-orm";
import type { PgTransaction } from "drizzle-orm/pg-core";
import type {
  PostgresJsDatabase,
  PostgresJsQueryResultHKT,
} from "drizzle-orm/postgres-js";
import { db } from "@/db/client";
import type * as schema from "@/db/schema";
import {
  agendamentos,
  geracoes,
  mensalidades,
  obreiros,
  relacionamentos,
} from "@/db/schema";
import { planejarGeracao } from "./planejar";

/**
 * Aceita o client por injeção — serve o app (@/db/client) e a transação da geração,
 * de modo que a leitura e a escrita ocorram na MESMA transação (atomicidade).
 */
type Schema = typeof schema;
export type GeracaoTx = PgTransaction<
  PostgresJsQueryResultHKT,
  Schema,
  ExtractTablesWithRelations<Schema>
>;
type DB = PostgresJsDatabase<Schema> | GeracaoTx;

/**
 * Carrega tudo que a lógica pura de planejamento precisa para a competência `C`.
 * Usa o client recebido, então funciona tanto fora quanto dentro de `db.transaction`.
 */
export async function carregarDadosGeracao(client: DB, competencia: string) {
  const [obreirosRows, agendRows, relRows, mensRows] = await Promise.all([
    client
      .select({
        id: obreiros.id,
        status: obreiros.status,
        relacionamentoId: obreiros.relacionamentoId,
      })
      .from(obreiros),
    client
      .select({
        id: agendamentos.id,
        obreiroId: agendamentos.obreiroId,
        tipo: agendamentos.tipo,
        novoRelacionamentoId: agendamentos.novoRelacionamentoId,
        efetivoEm: agendamentos.efetivoEm,
      })
      .from(agendamentos)
      .where(isNull(agendamentos.aplicadoEm)),
    client
      .select({
        id: relacionamentos.id,
        loja: relacionamentos.loja,
        agape: relacionamentos.agape,
        festa: relacionamentos.festa,
      })
      .from(relacionamentos),
    client
      .select({ obreiroId: mensalidades.obreiroId })
      .from(mensalidades)
      .where(eq(mensalidades.competencia, competencia)),
  ]);

  return {
    competencia,
    obreiros: obreirosRows,
    agendamentos: agendRows.map((a) => ({ ...a, aplicado: false })),
    relacionamentos: relRows,
    obreirosComMensalidade: new Set(mensRows.map((m) => m.obreiroId)),
  };
}

/** A geração registrada de uma competência, ou null se ainda pendente. */
export async function getGeracao(competencia: string) {
  const [row] = await db
    .select()
    .from(geracoes)
    .where(eq(geracoes.competencia, competencia))
    .limit(1);
  return row ?? null;
}

export type GeracaoRow = NonNullable<Awaited<ReturnType<typeof getGeracao>>>;

/** Histórico de competências geradas (mais recentes primeiro). */
export function listGeracoes() {
  return db.select().from(geracoes).orderBy(desc(geracoes.competencia));
}

export type HistoricoRow = Awaited<ReturnType<typeof listGeracoes>>[number];

/** Grade de Relacionamentos & preços (7 linhas, §5) para exibição/edição. */
export function listGradePrecos() {
  return db.select().from(relacionamentos).orderBy(asc(relacionamentos.cod));
}

export type GradePrecoRow = Awaited<ReturnType<typeof listGradePrecos>>[number];

/**
 * "Mudanças que entram nesta geração": agendamentos ainda não aplicados com
 * `efetivo_em ≤ C`, dos obreiros Ativos, com o rótulo do novo relacionamento.
 */
export async function getMudancasQueEntram(competencia: string) {
  return db
    .select({
      id: agendamentos.id,
      obreiroNome: obreiros.nome,
      placet: obreiros.placet,
      tipo: agendamentos.tipo,
      efetivoEm: agendamentos.efetivoEm,
      novoRelLabel: relacionamentos.label,
      novoLoja: relacionamentos.loja,
      novoAgape: relacionamentos.agape,
      novoFesta: relacionamentos.festa,
    })
    .from(agendamentos)
    .innerJoin(obreiros, eq(agendamentos.obreiroId, obreiros.id))
    .leftJoin(
      relacionamentos,
      eq(agendamentos.novoRelacionamentoId, relacionamentos.id),
    )
    .where(
      and(
        isNull(agendamentos.aplicadoEm),
        lte(agendamentos.efetivoEm, competencia),
        eq(obreiros.status, "Ativo"),
      ),
    )
    .orderBy(asc(agendamentos.efetivoEm), asc(obreiros.nome));
}

export type MudancaQueEntra = Awaited<
  ReturnType<typeof getMudancasQueEntram>
>[number];

/** Prévia dos números da geração (para o modal de confirmação). */
export async function getPreviaGeracao(competencia: string) {
  const dados = await carregarDadosGeracao(db, competencia);
  const plano = planejarGeracao(dados);
  return {
    nMensalidades: plano.nObreiros,
    total: plano.total,
    nMudancas: plano.promocoes.length,
  };
}

export type PreviaGeracao = Awaited<ReturnType<typeof getPreviaGeracao>>;

/** Total de obreiros (para diferenciar "nada a gerar" de "sem obreiros"). */
export async function contarObreiros() {
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(obreiros);
  return row?.n ?? 0;
}
