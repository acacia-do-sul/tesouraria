import { and, asc, eq, gt, sql } from "drizzle-orm";
import { db } from "@/db/client";
import {
  centrosDeCusto,
  contas,
  movimentacoes,
  planoDeContas,
} from "@/db/schema";
import { CORTE_HISTORICO } from "@/lib/dates";
import "server-only";

export function listPlano() {
  return db.select().from(planoDeContas).orderBy(asc(planoDeContas.cod));
}

export function listCentros() {
  return db.select().from(centrosDeCusto).orderBy(asc(centrosDeCusto.nome));
}

/**
 * Contas com o SALDO ATUAL derivado: saldo de abertura + Σ movimentações
 * "ao vivo" (após o CORTE_HISTORICO). A abertura já embute tudo até o corte, então
 * somar as movimentações anteriores contaria o histórico em dobro — por isso o
 * filtro por data, igual ao saldo consolidado do Dashboard. O saldo de abertura em
 * si só aparece no modal de edição; a lista mostra o saldo atual.
 */
export async function listContas() {
  // Σ movimentações por conta num GROUP BY (uma subquery correlacionada no
  // SELECT não amarrava `contas.id` e somava a tabela inteira em toda linha).
  const [rows, somas] = await Promise.all([
    db.select().from(contas).orderBy(asc(contas.nome)),
    db
      .select({
        contaId: movimentacoes.contaId,
        total: sql<string>`sum(${movimentacoes.valor})`,
      })
      .from(movimentacoes)
      .where(gt(movimentacoes.data, CORTE_HISTORICO))
      .groupBy(movimentacoes.contaId),
  ]);
  const porConta = new Map(somas.map((s) => [s.contaId, Number(s.total)]));
  return rows.map((r) => ({
    ...r,
    saldoAtual: r.saldoAbertura + (porConta.get(r.id) ?? 0),
  }));
}

/**
 * Extrato de uma conta: as movimentações "ao vivo" (após o CORTE_HISTORICO) que
 * compõem seu saldo, com o saldo corrente acumulado a partir do saldo de abertura
 * (que já embute o histórico até o corte). Linhas em ordem decrescente (mais
 * recente primeiro); `saldoCorrente` é o saldo APÓS aquele lançamento.
 */
export async function getContaExtrato(id: number) {
  const [conta] = await db
    .select()
    .from(contas)
    .where(eq(contas.id, id))
    .limit(1);
  if (!conta) return null;

  const movs = await db
    .select({
      id: movimentacoes.id,
      data: movimentacoes.data,
      descricao: movimentacoes.descricao,
      tipo: movimentacoes.tipo,
      valor: movimentacoes.valor,
      planoId: movimentacoes.planoId,
      planoNome: planoDeContas.nome,
      centroNome: centrosDeCusto.nome,
    })
    .from(movimentacoes)
    .leftJoin(planoDeContas, eq(movimentacoes.planoId, planoDeContas.id))
    .leftJoin(centrosDeCusto, eq(movimentacoes.centroId, centrosDeCusto.id))
    .where(
      and(
        eq(movimentacoes.contaId, id),
        gt(movimentacoes.data, CORTE_HISTORICO),
      ),
    )
    .orderBy(asc(movimentacoes.data), asc(movimentacoes.id));

  let saldo = conta.saldoAbertura;
  const linhas = movs.map((m) => {
    saldo += m.valor;
    return { ...m, saldoCorrente: saldo };
  });
  linhas.reverse();

  return { conta, saldoAtual: saldo, linhas };
}

export type PlanoRow = Awaited<ReturnType<typeof listPlano>>[number];
export type CentroRow = Awaited<ReturnType<typeof listCentros>>[number];
export type ContaRow = Awaited<ReturnType<typeof listContas>>[number];
export type ContaExtrato = NonNullable<
  Awaited<ReturnType<typeof getContaExtrato>>
>;
export type LinhaContaExtrato = ContaExtrato["linhas"][number];
