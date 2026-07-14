import "server-only";
import { desc, eq, gt, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { contas, geracoes, movimentacoes } from "@/db/schema";
import { listObreiros } from "@/features/obreiros/queries";

export type MovLite = {
  id: number;
  data: string;
  tipo: "Entrada" | "Saída";
  valor: number;
  descricao: string | null;
  contaNome: string;
};

/** Fronteira histórico × ao vivo (§7): a abertura já embute tudo até 30/06. */
const CORTE = "2026-06-30";

/**
 * Números do Dashboard para a competência selecionada. Tudo derivado do dado
 * real (ADR-0002); dinheiro em centavos. O saldo por obreiro reusa
 * `listObreiros` (mesma derivação da tela de Obreiros — os números batem). O
 * saldo consolidado soma a abertura + só as movimentações após o corte.
 */
export async function getDashboard(competencia: string) {
  const [
    obreirosList,
    aberturaRows,
    liveRows,
    mesRows,
    mesesRows,
    geradaRows,
    movsRows,
  ] = await Promise.all([
    listObreiros(),
    db
      .select({ v: sql<string>`coalesce(sum(saldo_abertura), 0)` })
      .from(contas),
    db
      .select({ v: sql<string>`coalesce(sum(valor), 0)` })
      .from(movimentacoes)
      .where(gt(movimentacoes.data, CORTE)),
    db
      .select({
        entradas: sql<string>`coalesce(sum(case when valor > 0 then valor else 0 end), 0)`,
        saidas: sql<string>`coalesce(sum(case when valor < 0 then -valor else 0 end), 0)`,
      })
      .from(movimentacoes)
      .where(
        sql`to_char(${movimentacoes.data}::date, 'YYYY-MM') = ${competencia}`,
      ),
    db
      .select({
        mes: sql<string>`to_char(${movimentacoes.data}::date, 'YYYY-MM')`,
        net: sql<string>`sum(valor)`,
      })
      .from(movimentacoes)
      .groupBy(sql`to_char(${movimentacoes.data}::date, 'YYYY-MM')`)
      .orderBy(sql`to_char(${movimentacoes.data}::date, 'YYYY-MM')`),
    db
      .select({ id: geracoes.id })
      .from(geracoes)
      .where(eq(geracoes.competencia, competencia))
      .limit(1),
    db
      .select({
        id: movimentacoes.id,
        data: movimentacoes.data,
        tipo: movimentacoes.tipo,
        valor: movimentacoes.valor,
        descricao: movimentacoes.descricao,
        contaNome: contas.nome,
      })
      .from(movimentacoes)
      .innerJoin(contas, eq(movimentacoes.contaId, contas.id))
      .orderBy(desc(movimentacoes.data), desc(movimentacoes.id)),
  ]);

  const devedores = obreirosList
    .filter((o) => o.saldo < 0)
    .sort((a, b) => a.saldo - b.saldo);

  // donut: contagem de obreiros Ativos por relacionamento
  const porRel = new Map<string, number>();
  for (const o of obreirosList) {
    if (o.status === "Ativo") {
      porRel.set(o.relLabel, (porRel.get(o.relLabel) ?? 0) + 1);
    }
  }

  const saldoConsolidado =
    Number(aberturaRows[0]?.v ?? 0) + Number(liveRows[0]?.v ?? 0);
  const entradas = Number(mesRows[0]?.entradas ?? 0);
  const saidas = Number(mesRows[0]?.saidas ?? 0);

  const meses = mesesRows.map((m) => ({ mes: m.mes, net: Number(m.net) }));
  const idx = meses.findIndex((m) => m.mes === competencia);
  const deltaMes = idx > 0 ? meses[idx].net - meses[idx - 1].net : null;

  return {
    competencia,
    aReceber: devedores.reduce((acc, s) => acc - s.saldo, 0),
    inadimplentes: devedores.length,
    saldoConsolidado,
    entradas,
    saidas,
    mesNet: entradas - saidas,
    deltaMes,
    obreirosPorRelacionamento: [...porRel.entries()]
      .map(([label, value]) => ({ label, value }))
      .sort((a, b) => a.label.localeCompare(b.label, "pt-BR")),
    execCaixa: meses,
    mesNetSeries: meses.map((m) => m.net),
    jaGerada: geradaRows.length > 0,
    // dados que compõem as informações (para os modais de detalhe)
    obreiros: obreirosList,
    movimentacoes: movsRows,
  };
}

export type DashboardData = Awaited<ReturnType<typeof getDashboard>>;
