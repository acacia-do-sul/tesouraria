import "server-only";
import { asc, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db/client";
import {
  atribuicoes,
  centrosDeCusto,
  contas,
  movimentacoes,
  obreiros,
  planoDeContas,
  relacionamentos,
} from "@/db/schema";

/**
 * Razão (extrato) completo com o rótulo de conta/plano/centro e as atribuições
 * (com o nome do obreiro) de cada lançamento. Tudo serializável para o cliente.
 * Valores em centavos inteiros (ADR-0005); datas ISO (ADR-0006).
 */
export async function listMovimentacoes() {
  const [movs, atrs] = await Promise.all([
    db
      .select({
        id: movimentacoes.id,
        data: movimentacoes.data,
        descricao: movimentacoes.descricao,
        tipo: movimentacoes.tipo,
        valor: movimentacoes.valor,
        fornecedor: movimentacoes.fornecedor,
        contaId: movimentacoes.contaId,
        contaNome: contas.nome,
        planoId: movimentacoes.planoId,
        planoNome: planoDeContas.nome,
        centroId: movimentacoes.centroId,
        centroNome: centrosDeCusto.nome,
      })
      .from(movimentacoes)
      .innerJoin(contas, eq(movimentacoes.contaId, contas.id))
      .leftJoin(planoDeContas, eq(movimentacoes.planoId, planoDeContas.id))
      .leftJoin(centrosDeCusto, eq(movimentacoes.centroId, centrosDeCusto.id))
      .orderBy(desc(movimentacoes.data), desc(movimentacoes.id)),
    db
      .select({
        id: atribuicoes.id,
        movimentacaoId: atribuicoes.movimentacaoId,
        obreiroId: atribuicoes.obreiroId,
        obreiroNome: obreiros.nome,
        valor: atribuicoes.valor,
      })
      .from(atribuicoes)
      .innerJoin(obreiros, eq(atribuicoes.obreiroId, obreiros.id)),
  ]);

  const porMov = new Map<number, typeof atrs>();
  for (const a of atrs) {
    const lista = porMov.get(a.movimentacaoId) ?? [];
    lista.push(a);
    porMov.set(a.movimentacaoId, lista);
  }

  return movs.map((m) => ({
    ...m,
    atribuicoes: (porMov.get(m.id) ?? []).map((a) => ({
      id: a.id,
      obreiroId: a.obreiroId,
      obreiroNome: a.obreiroNome,
      valor: a.valor,
    })),
  }));
}

export type MovimentacaoRow = Awaited<
  ReturnType<typeof listMovimentacoes>
>[number];
export type AtribuicaoDaMov = MovimentacaoRow["atribuicoes"][number];

/** Contas de movimentação (dropdown Conta do lançamento inline). */
export async function listContasOpt() {
  return db
    .select({ id: contas.id, nome: contas.nome })
    .from(contas)
    .orderBy(asc(contas.nome));
}
export type ContaOpt = Awaited<ReturnType<typeof listContasOpt>>[number];

/** Plano de contas (dropdown Plano do lançamento inline). */
export async function listPlanoOpt() {
  return db
    .select({ id: planoDeContas.id, nome: planoDeContas.nome })
    .from(planoDeContas)
    .orderBy(asc(planoDeContas.cod));
}
export type PlanoOpt = Awaited<ReturnType<typeof listPlanoOpt>>[number];

/**
 * Obreiros com saldo derivado (ADR-0002), para os dropdowns de atribuição/rateio
 * (mostram "· deve R$…"). Saldo = Σ atribuições + Σ ajustes − Σ mensalidades.
 */
export async function listObreirosParaAtribuir() {
  const rows = await db
    .select({
      id: obreiros.id,
      nome: obreiros.nome,
      pago: sql<string>`coalesce((select sum(valor) from ${atribuicoes} where ${atribuicoes.obreiroId} = ${obreiros.id}), 0)`,
      ajuste: sql<string>`coalesce((select sum(valor) from ajustes where ajustes.obreiro_id = ${obreiros.id}), 0)`,
      mensal: sql<string>`coalesce((select sum(valor) from mensalidades where mensalidades.obreiro_id = ${obreiros.id}), 0)`,
    })
    .from(obreiros)
    .innerJoin(
      relacionamentos,
      eq(obreiros.relacionamentoId, relacionamentos.id),
    )
    .orderBy(asc(obreiros.nome));

  return rows.map((r) => ({
    id: r.id,
    nome: r.nome,
    saldo: Number(r.pago) + Number(r.ajuste) - Number(r.mensal),
  }));
}
export type ObreiroAtribuir = Awaited<
  ReturnType<typeof listObreirosParaAtribuir>
>[number];
