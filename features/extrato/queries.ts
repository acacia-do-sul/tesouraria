import "server-only";
import {
  and,
  asc,
  desc,
  eq,
  gte,
  inArray,
  isNotNull,
  lte,
  sql,
} from "drizzle-orm";
import { db } from "@/db/client";
import {
  centrosDeCusto,
  contas,
  movimentacoes,
  obreiros,
  planoDeContas,
} from "@/db/schema";
import { conferir } from "@/lib/extrato/ler";
import {
  type Contexto,
  chavesDoExtrato,
  type LinhaPrevia,
  montarPreviaExtrato,
} from "@/lib/extrato/previa";
import type { ExtratoLido } from "@/lib/extrato/tipos";

type Executor = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

export type ExtratoPreparado = {
  extrato: ExtratoLido;
  conferencia: { ok: boolean | null; diferenca: number };
  /** Conta do sistema: a memorizada para este extrato, ou a escolhida. */
  contaId: number | null;
  /** A conta veio da memória (true) ou ainda precisa ser confirmada (false). */
  contaMemorizada: boolean;
  linhas: LinhaPrevia[];
};

/**
 * Monta a prévia contra o estado ATUAL do banco. Usada na prévia e de novo,
 * dentro da transação, na gravação (o que é gravado é decidido no servidor).
 */
export async function prepararExtrato(
  dbx: Executor,
  extrato: ExtratoLido,
  contaEscolhida: number | null,
): Promise<ExtratoPreparado> {
  const [memorizada] = await dbx
    .select({ id: contas.id })
    .from(contas)
    .where(eq(contas.extratoConta, extrato.contaExtrato));
  const contaId = memorizada?.id ?? contaEscolhida;

  const chaves = chavesDoExtrato(extrato);
  const datas = extrato.lancamentos.map((l) => l.data).sort();

  const [existentes, movsDaConta, obreirosRows, historico, pagamento] =
    await Promise.all([
      chaves.length
        ? dbx
            .select({ chave: movimentacoes.extratoChave })
            .from(movimentacoes)
            .where(inArray(movimentacoes.extratoChave, chaves))
        : Promise.resolve([]),
      contaId != null && datas.length
        ? dbx
            .select({
              id: movimentacoes.id,
              data: movimentacoes.data,
              valor: movimentacoes.valor,
              descricao: movimentacoes.descricao,
              extratoChave: movimentacoes.extratoChave,
            })
            .from(movimentacoes)
            .where(
              and(
                eq(movimentacoes.contaId, contaId),
                gte(movimentacoes.data, datas[0]),
                lte(movimentacoes.data, datas.at(-1) as string),
              ),
            )
            .orderBy(asc(movimentacoes.id))
        : Promise.resolve([]),
      dbx
        .select({
          id: obreiros.id,
          nome: obreiros.nome,
          status: obreiros.status,
        })
        .from(obreiros),
      dbx
        .select({
          descricao: movimentacoes.descricao,
          valor: movimentacoes.valor,
          planoId: movimentacoes.planoId,
          centroId: movimentacoes.centroId,
          fornecedor: movimentacoes.fornecedor,
        })
        .from(movimentacoes)
        .where(isNotNull(movimentacoes.planoId))
        .orderBy(desc(movimentacoes.data), desc(movimentacoes.id))
        .limit(3000),
      // plano/centro mais usados nos lançamentos que viraram pagamento de obreiro
      dbx.execute<{ plano_id: number | null; centro_id: number | null }>(sql`
        select
          (select m.plano_id from movimentacoes m
            where m.plano_id is not null
              and exists (select 1 from atribuicoes a where a.movimentacao_id = m.id)
            group by m.plano_id order by count(*) desc limit 1) as plano_id,
          (select m.centro_id from movimentacoes m
            where m.centro_id is not null
              and exists (select 1 from atribuicoes a where a.movimentacao_id = m.id)
            group by m.centro_id order by count(*) desc limit 1) as centro_id`),
    ]);

  const ctx: Contexto = {
    chavesExistentes: new Set(
      existentes.map((e) => e.chave).filter((c): c is string => c != null),
    ),
    movsDaConta,
    obreiros: obreirosRows,
    historico: historico.map((h) => ({ ...h, planoId: h.planoId as number })),
    pagamento: {
      planoId: pagamento[0]?.plano_id ?? null,
      centroId: pagamento[0]?.centro_id ?? null,
    },
  };

  return {
    extrato,
    conferencia: conferir(extrato),
    contaId,
    contaMemorizada: memorizada != null,
    linhas: montarPreviaExtrato(extrato, ctx),
  };
}

/** Opções dos seletores da prévia. */
export async function opcoesExtrato() {
  const [contasRows, planos, centros, obreirosRows] = await Promise.all([
    db
      .select({
        id: contas.id,
        nome: contas.nome,
        extratoConta: contas.extratoConta,
      })
      .from(contas)
      .orderBy(asc(contas.nome)),
    db
      .select({
        id: planoDeContas.id,
        cod: planoDeContas.cod,
        nome: planoDeContas.nome,
      })
      .from(planoDeContas)
      .orderBy(asc(planoDeContas.cod)),
    db
      .select({ id: centrosDeCusto.id, nome: centrosDeCusto.nome })
      .from(centrosDeCusto)
      .orderBy(asc(centrosDeCusto.nome)),
    db
      .select({ id: obreiros.id, nome: obreiros.nome, placet: obreiros.placet })
      .from(obreiros)
      .orderBy(asc(obreiros.nome)),
  ]);
  return {
    contas: contasRows,
    planos: planos.map((p) => ({ id: p.id, label: `${p.cod} · ${p.nome}` })),
    centros: centros.map((c) => ({ id: c.id, label: c.nome })),
    obreiros: obreirosRows.map((o) => ({
      id: o.id,
      label: `${o.nome} (${o.placet})`,
    })),
  };
}

export type OpcoesExtrato = Awaited<ReturnType<typeof opcoesExtrato>>;
