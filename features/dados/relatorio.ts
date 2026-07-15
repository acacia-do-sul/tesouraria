import "server-only";
import { and, asc, eq, gt, lte, sql } from "drizzle-orm";
import { db } from "@/db/client";
import {
  ajustes,
  atribuicoes,
  centrosDeCusto,
  contas,
  mensalidades,
  movimentacoes,
  obreiros,
  planoDeContas,
  relacionamentos,
} from "@/db/schema";
import { CORTE_HISTORICO, formatCompetencia, isoDateToBR } from "@/lib/dates";
import { calcularSaldo, type FontesLedger } from "@/lib/ledger";
import { formatBRL } from "@/lib/money";
import type { SheetInput } from "@/lib/xlsx";

/**
 * Relatório do Mês (ticket 07): abas curadas e limpas para apresentação —
 * Razão do mês + Saldo dos Obreiros (na Data de Apuração) + Capa. Não é
 * re-importável. Saldo por obreiro reusa `calcularSaldo` (mesma derivação do
 * app; ADR-0002) com corte por data. Dinheiro formatado em `R$`.
 */

function situacao(saldo: number): string {
  if (saldo < 0) return "Deve";
  if (saldo > 0) return "Crédito";
  return "Em dia";
}

/** Competências (`AAAA-MM`) que têm movimentação, mais recente primeiro. */
export async function competenciasDisponiveis(): Promise<string[]> {
  const rows = await db
    .select({
      mes: sql<string>`to_char(${movimentacoes.data}::date, 'YYYY-MM')`,
    })
    .from(movimentacoes)
    .groupBy(sql`to_char(${movimentacoes.data}::date, 'YYYY-MM')`)
    .orderBy(sql`to_char(${movimentacoes.data}::date, 'YYYY-MM') desc`);
  return rows.map((r) => r.mes);
}

/** Monta as 3 abas do Relatório do Mês para a competência e a data de apuração. */
export async function getRelatorio(
  competencia: string,
  apuracao: string,
): Promise<SheetInput[]> {
  const noMes = sql`to_char(${movimentacoes.data}::date, 'YYYY-MM') = ${competencia}`;

  const [razaoRows, mens, pags, ajus, obs, aberturaRow, bancoRow, mesRow] =
    await Promise.all([
      db
        .select({
          data: movimentacoes.data,
          descricao: movimentacoes.descricao,
          plano: planoDeContas.nome,
          centro: centrosDeCusto.nome,
          conta: contas.nome,
          tipo: movimentacoes.tipo,
          valor: movimentacoes.valor,
        })
        .from(movimentacoes)
        .innerJoin(contas, eq(movimentacoes.contaId, contas.id))
        .leftJoin(planoDeContas, eq(movimentacoes.planoId, planoDeContas.id))
        .leftJoin(centrosDeCusto, eq(movimentacoes.centroId, centrosDeCusto.id))
        .where(noMes)
        .orderBy(asc(movimentacoes.data), asc(movimentacoes.id)),
      db
        .select({
          obreiroId: mensalidades.obreiroId,
          competencia: mensalidades.competencia,
          valor: mensalidades.valor,
        })
        .from(mensalidades),
      db
        .select({
          obreiroId: atribuicoes.obreiroId,
          data: atribuicoes.data,
          valor: atribuicoes.valor,
        })
        .from(atribuicoes),
      db
        .select({
          obreiroId: ajustes.obreiroId,
          data: ajustes.data,
          valor: ajustes.valor,
        })
        .from(ajustes),
      db
        .select({
          id: obreiros.id,
          placet: obreiros.placet,
          nome: obreiros.nome,
          relLabel: relacionamentos.label,
        })
        .from(obreiros)
        .innerJoin(
          relacionamentos,
          eq(obreiros.relacionamentoId, relacionamentos.id),
        )
        .orderBy(asc(obreiros.nome)),
      db
        .select({ v: sql<string>`coalesce(sum(saldo_abertura), 0)` })
        .from(contas),
      db
        .select({ v: sql<string>`coalesce(sum(valor), 0)` })
        .from(movimentacoes)
        .where(
          and(
            gt(movimentacoes.data, CORTE_HISTORICO),
            lte(movimentacoes.data, apuracao),
          ),
        ),
      db
        .select({
          entradas: sql<string>`coalesce(sum(case when valor > 0 then valor else 0 end), 0)`,
          saidas: sql<string>`coalesce(sum(case when valor < 0 then -valor else 0 end), 0)`,
        })
        .from(movimentacoes)
        .where(noMes),
    ]);

  // agrupa as fontes por obreiro e apura o saldo na data (mensalidade usa o 1º
  // dia da competência — o corte `ateData` implementa "competência ≤ mês de D").
  const fontes = new Map<number, FontesLedger>();
  const fonteDe = (id: number) => {
    let f = fontes.get(id);
    if (!f) {
      f = { mensalidades: [], pagamentos: [], ajustes: [] };
      fontes.set(id, f);
    }
    return f;
  };
  for (const m of mens) {
    fonteDe(m.obreiroId).mensalidades.push({
      data: `${m.competencia}-01`,
      valor: m.valor,
    });
  }
  for (const p of pags) {
    fonteDe(p.obreiroId).pagamentos.push({ data: p.data, valor: p.valor });
  }
  for (const a of ajus) {
    fonteDe(a.obreiroId).ajustes.push({ data: a.data, valor: a.valor });
  }

  const vazio: FontesLedger = { mensalidades: [], pagamentos: [], ajustes: [] };
  const saldos = obs.map((o) => ({
    ...o,
    saldo: calcularSaldo(fontes.get(o.id) ?? vazio, { ateData: apuracao }),
  }));

  const inadimplentes = saldos.filter((s) => s.saldo < 0);
  const aReceber = inadimplentes.reduce((acc, s) => acc - s.saldo, 0);
  const saldoBanco =
    Number(aberturaRow[0]?.v ?? 0) + Number(bancoRow[0]?.v ?? 0);
  const entradas = Number(mesRow[0]?.entradas ?? 0);
  const saidas = Number(mesRow[0]?.saidas ?? 0);

  const apuracaoBR = isoDateToBR(apuracao);
  const compBR = formatCompetencia(competencia);

  const capa: SheetInput = {
    nome: "Capa",
    linhas: [
      { Campo: "Relatório", Valor: `Acácia do Sul — Relatório de ${compBR}` },
      { Campo: "Competência", Valor: compBR },
      { Campo: "Saldo apurado em", Valor: apuracaoBR },
      { Campo: "Entradas do mês", Valor: formatBRL(entradas) },
      { Campo: "Saídas do mês", Valor: formatBRL(saidas) },
      { Campo: "Saldo bancário (na data)", Valor: formatBRL(saldoBanco) },
      { Campo: "Inadimplentes", Valor: inadimplentes.length },
      { Campo: "A receber", Valor: formatBRL(aReceber) },
    ],
  };

  const razao: SheetInput = {
    nome: "Razão do mês",
    linhas: razaoRows.map((r) => ({
      Data: isoDateToBR(r.data),
      Descrição: r.descricao ?? "",
      Plano: r.plano ?? "",
      "Centro de custo": r.centro ?? "",
      Conta: r.conta,
      Tipo: r.tipo,
      Valor: formatBRL(r.valor),
    })),
  };

  const saldosSheet: SheetInput = {
    nome: "Saldo dos Obreiros",
    linhas: saldos.map((s) => ({
      PLACET: s.placet,
      Obreiro: s.nome,
      Relacionamento: s.relLabel,
      Situação: situacao(s.saldo),
      [`Saldo em ${apuracaoBR}`]: formatBRL(s.saldo),
    })),
  };

  return [capa, razao, saldosSheet];
}
