import "server-only";
import { desc, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { lotesImportacao } from "@/db/schema";

/**
 * Histórico de lotes de importação e a **trava** do Desfazer (ticket 10). O
 * Desfazer some com tudo que o lote criou; a trava o bloqueia quando algum
 * registro do lote virou base de trabalho posterior — deletar aí destruiria
 * esse trabalho (ou violaria FK). A trava é reavaliada dentro da transação do
 * Desfazer (import-undo), então aqui é só para exibição.
 */

type Executor = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

type LoteRow = typeof lotesImportacao.$inferSelect;

export type LoteHistorico = {
  id: number;
  criadoEm: string; // ISO AAAA-MM-DD (para exibição)
  por: string;
  arquivo: string;
  competencia: string | null;
  nLancamentos: number;
  nCadastros: number;
  nAtribuicoes: number;
  revertido: boolean;
  origem: string;
  /** motivo da trava, ou null se o lote pode ser desfeito. */
  trava: string | null;
};

/**
 * Retorna o motivo pelo qual o lote NÃO pode ser desfeito, ou `null` se pode.
 * Aceita `db` ou uma transação (`tx`) para poder reavaliar atomicamente no undo.
 */
export async function motivoTrava(
  dbx: Executor,
  lote: LoteRow,
): Promise<string | null> {
  if (lote.revertidoEm) return "lote já revertido";
  const L = lote.id;

  // 1. Um lançamento do lote recebeu atribuição que este lote não criou.
  const [atrManual] = await dbx.execute(sql`
    select 1 from atribuicoes a
    join movimentacoes m on m.id = a.movimentacao_id
    where m.lote_id = ${L} and (a.lote_id is null or a.lote_id <> ${L})
    limit 1`);
  if (atrManual) {
    return "um lançamento deste lote recebeu atribuição manual depois";
  }

  // 2. Cadastro criado pelo lote já é usado por lançamento de fora do lote.
  const [planoUsado] = await dbx.execute(sql`
    select 1 from movimentacoes m
    join plano_de_contas p on p.id = m.plano_id
    where p.lote_id = ${L} and (m.lote_id is null or m.lote_id <> ${L})
    limit 1`);
  if (planoUsado) {
    return "um plano de contas criado pelo lote já é usado por outro lançamento";
  }
  const [contaUsada] = await dbx.execute(sql`
    select 1 from movimentacoes m
    join contas c on c.id = m.conta_id
    where c.lote_id = ${L} and (m.lote_id is null or m.lote_id <> ${L})
    limit 1`);
  if (contaUsada) {
    return "uma conta criada pelo lote já é usada por outro lançamento";
  }
  const [centroUsado] = await dbx.execute(sql`
    select 1 from movimentacoes m
    join centros_de_custo cc on cc.id = m.centro_id
    where cc.lote_id = ${L} and (m.lote_id is null or m.lote_id <> ${L})
    limit 1`);
  if (centroUsado) {
    return "um centro de custo criado pelo lote já é usado por outro lançamento";
  }

  // 3. Obreiro criado pelo lote já ganhou lançamentos/mensalidades por fora.
  const [obreiroUsado] = await dbx.execute(sql`
    select 1 from obreiros o
    where o.lote_id = ${L} and (
      exists (select 1 from mensalidades x where x.obreiro_id = o.id)
      or exists (select 1 from ajustes x where x.obreiro_id = o.id)
      or exists (select 1 from agendamentos x where x.obreiro_id = o.id)
      or exists (
        select 1 from atribuicoes x
        where x.obreiro_id = o.id and (x.lote_id is null or x.lote_id <> ${L})
      )
    ) limit 1`);
  if (obreiroUsado) {
    return "um obreiro criado pelo lote já tem lançamentos/mensalidades por fora";
  }

  // 4. A competência do lote já foi gerada (fechada). Só para a planilha, que
  //    traz mensalidades/saldos; o extrato só tem lançamentos do banco.
  if (lote.competencia && lote.origem !== "extrato") {
    const [gerada] = await dbx.execute(sql`
      select 1 from geracoes where competencia = ${lote.competencia} limit 1`);
    if (gerada)
      return `a competência ${lote.competencia} já foi gerada/fechada`;
  }

  return null;
}

/** Lista os lotes (mais recente primeiro) com contagens e status da trava. */
export async function listarLotes(): Promise<LoteHistorico[]> {
  const rows = await db
    .select()
    .from(lotesImportacao)
    .orderBy(desc(lotesImportacao.id));

  const out: LoteHistorico[] = [];
  for (const l of rows) {
    const revertido = l.revertidoEm != null;
    out.push({
      id: l.id,
      criadoEm: l.criadoEm.toISOString().slice(0, 10),
      por: l.por,
      arquivo: l.arquivo,
      competencia: l.competencia,
      nLancamentos: l.nLancamentos,
      nCadastros: l.nCadastros,
      nAtribuicoes: l.nAtribuicoes,
      revertido,
      origem: l.origem,
      trava: revertido ? null : await motivoTrava(db, l),
    });
  }
  return out;
}
