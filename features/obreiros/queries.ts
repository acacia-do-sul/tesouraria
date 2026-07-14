import "server-only";
import { asc, eq, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { extratoDoObreiro, saldoDoObreiro } from "@/db/queries/saldo";
import {
  agendamentos,
  ajustes,
  atribuicoes,
  contas,
  mensalidades,
  movimentacoes,
  obreiros,
  relacionamentos,
} from "@/db/schema";

/** Lista de obreiros com relacionamento e saldo derivado (agregado em SQL). */
export async function listObreiros() {
  const rows = await db
    .select({
      id: obreiros.id,
      placet: obreiros.placet,
      nome: obreiros.nome,
      status: obreiros.status,
      relLabel: relacionamentos.label,
      pago: sql<string>`coalesce((select sum(valor) from ${atribuicoes} where ${atribuicoes.obreiroId} = ${obreiros.id}), 0)`,
      ajuste: sql<string>`coalesce((select sum(valor) from ${ajustes} where ${ajustes.obreiroId} = ${obreiros.id}), 0)`,
      mensal: sql<string>`coalesce((select sum(valor) from ${mensalidades} where ${mensalidades.obreiroId} = ${obreiros.id}), 0)`,
    })
    .from(obreiros)
    .innerJoin(
      relacionamentos,
      eq(obreiros.relacionamentoId, relacionamentos.id),
    )
    .orderBy(asc(obreiros.nome));

  return rows.map((r) => ({
    id: r.id,
    placet: r.placet,
    nome: r.nome,
    status: r.status,
    relLabel: r.relLabel,
    saldo: Number(r.pago) + Number(r.ajuste) - Number(r.mensal),
  }));
}

export type ObreiroListItem = Awaited<ReturnType<typeof listObreiros>>[number];

/** Dados de uma ficha: obreiro + relacionamento vigente (com componentes). */
export async function getObreiro(id: number) {
  const [row] = await db
    .select({
      id: obreiros.id,
      placet: obreiros.placet,
      nome: obreiros.nome,
      status: obreiros.status,
      grau: obreiros.grau,
      contato: obreiros.contato,
      nascimento: obreiros.nascimento,
      ingresso: obreiros.ingresso,
      relacionamentoId: obreiros.relacionamentoId,
      relLabel: relacionamentos.label,
      loja: relacionamentos.loja,
      agape: relacionamentos.agape,
      festa: relacionamentos.festa,
    })
    .from(obreiros)
    .innerJoin(
      relacionamentos,
      eq(obreiros.relacionamentoId, relacionamentos.id),
    )
    .where(eq(obreiros.id, id))
    .limit(1);
  if (!row) return null;
  return { ...row, mensalidade: row.loja + row.agape + row.festa };
}

export type ObreiroFicha = NonNullable<Awaited<ReturnType<typeof getObreiro>>>;

export function getSaldo(id: number) {
  return saldoDoObreiro(db, id);
}

export function getExtrato(id: number) {
  return extratoDoObreiro(db, id);
}

/** Agendamentos pendentes/aplicados do obreiro, com o rótulo do novo relacionamento. */
export async function getAgendamentos(id: number) {
  return db
    .select({
      id: agendamentos.id,
      tipo: agendamentos.tipo,
      efetivoEm: agendamentos.efetivoEm,
      aplicadoEm: agendamentos.aplicadoEm,
      novoRelLabel: relacionamentos.label,
    })
    .from(agendamentos)
    .leftJoin(
      relacionamentos,
      eq(agendamentos.novoRelacionamentoId, relacionamentos.id),
    )
    .where(eq(agendamentos.obreiroId, id))
    .orderBy(asc(agendamentos.efetivoEm));
}

export type AgendamentoItem = Awaited<
  ReturnType<typeof getAgendamentos>
>[number];

/** Relacionamentos para selects (novo obreiro, agendar troca). */
export async function listRelacionamentos() {
  const rows = await db
    .select()
    .from(relacionamentos)
    .orderBy(asc(relacionamentos.cod));
  return rows.map((r) => ({
    id: r.id,
    label: r.label,
    mensalidade: r.loja + r.agape + r.festa,
  }));
}

export type RelacionamentoOption = Awaited<
  ReturnType<typeof listRelacionamentos>
>[number];

/** Entradas bancárias ainda não atribuídas (para "Vincular a um Pix"). */
export async function entradasLivres() {
  return db
    .select({
      id: movimentacoes.id,
      data: movimentacoes.data,
      descricao: movimentacoes.descricao,
      valor: movimentacoes.valor,
      contaNome: contas.nome,
    })
    .from(movimentacoes)
    .innerJoin(contas, eq(movimentacoes.contaId, contas.id))
    .where(
      sql`${movimentacoes.tipo} = 'Entrada' and ${movimentacoes.id} not in (select ${atribuicoes.movimentacaoId} from ${atribuicoes})`,
    )
    .orderBy(asc(movimentacoes.data));
}

export type EntradaLivre = Awaited<ReturnType<typeof entradasLivres>>[number];

/** Contas de movimentação (para "Recebi em espécie"). */
export async function listContas() {
  return db
    .select({ id: contas.id, nome: contas.nome, tipo: contas.tipo })
    .from(contas)
    .orderBy(asc(contas.nome));
}

export type ContaOption = Awaited<ReturnType<typeof listContas>>[number];
