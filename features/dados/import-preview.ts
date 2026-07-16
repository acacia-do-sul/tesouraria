import "server-only";
import { eq } from "drizzle-orm";
import * as XLSX from "xlsx";
import { db } from "@/db/client";
import {
  centrosDeCusto,
  contas,
  movimentacoes,
  obreiros,
  planoDeContas,
} from "@/db/schema";
import {
  montarPrevia,
  type Previa,
  type SnapshotBanco,
} from "@/lib/import-previa";
import {
  fingerprintMov,
  parseCadastros,
  parseMovimentacoes,
} from "@/lib/planilha";

/** Retrato do banco para a dedup/criar-se-faltar da prévia (ticket 08). */
export async function snapshotBanco(): Promise<SnapshotBanco> {
  const [movs, centros, contasRows, planos, obs] = await Promise.all([
    db
      .select({
        data: movimentacoes.data,
        valor: movimentacoes.valor,
        conta: contas.nome,
        descricao: movimentacoes.descricao,
      })
      .from(movimentacoes)
      .innerJoin(contas, eq(movimentacoes.contaId, contas.id)),
    db.select({ nome: centrosDeCusto.nome }).from(centrosDeCusto),
    db.select({ nome: contas.nome }).from(contas),
    db
      .select({ cod: planoDeContas.cod, nome: planoDeContas.nome })
      .from(planoDeContas),
    db.select({ placet: obreiros.placet, nome: obreiros.nome }).from(obreiros),
  ]);

  return {
    fingerprints: movs.map((m) => fingerprintMov(m)),
    centros: centros.map((c) => c.nome),
    contas: contasRows.map((c) => c.nome),
    planos,
    obreiros: obs,
  };
}

/**
 * Lê o buffer da planilha e monta a prévia contra o estado atual do banco.
 * NÃO grava nada (ticket 08) — a gravação do lote é o ticket 09.
 */
export async function previaDaPlanilha(buffer: Buffer): Promise<Previa> {
  const wb = XLSX.read(buffer, { type: "buffer" });
  const movs = parseMovimentacoes(wb);
  const cad = parseCadastros(wb);
  return montarPrevia(movs, cad, await snapshotBanco());
}
