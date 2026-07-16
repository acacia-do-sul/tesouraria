import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import {
  atribuicoes,
  centrosDeCusto,
  contas,
  lotesImportacao,
  movimentacoes,
  obreiros,
  planoDeContas,
} from "@/db/schema";
import { motivoTrava } from "./lotes";

/**
 * Desfaz um lote (ticket 10): apaga, numa transação, tudo que o lote criou —
 * atribuições → lançamentos → cadastros (ordem FK-safe) — e marca o lote como
 * revertido (não some do histórico). A trava é reavaliada DENTRO da transação:
 * se algum registro virou base de trabalho posterior, nada é apagado.
 */
export async function desfazerLote(loteId: number): Promise<void> {
  await db.transaction(async (tx) => {
    const [lote] = await tx
      .select()
      .from(lotesImportacao)
      .where(eq(lotesImportacao.id, loteId));
    if (!lote) throw new Error("Lote não encontrado.");
    if (lote.revertidoEm) throw new Error("Este lote já foi revertido.");

    const trava = await motivoTrava(tx, lote);
    if (trava) throw new Error(`Travado — ${trava}.`);

    // Tudo escopado ao lote_id. Ordem: dependentes primeiro.
    await tx.delete(atribuicoes).where(eq(atribuicoes.loteId, loteId));
    await tx.delete(movimentacoes).where(eq(movimentacoes.loteId, loteId));
    await tx.delete(obreiros).where(eq(obreiros.loteId, loteId));
    await tx.delete(planoDeContas).where(eq(planoDeContas.loteId, loteId));
    await tx.delete(contas).where(eq(contas.loteId, loteId));
    await tx.delete(centrosDeCusto).where(eq(centrosDeCusto.loteId, loteId));

    await tx
      .update(lotesImportacao)
      .set({ revertidoEm: new Date() })
      .where(eq(lotesImportacao.id, loteId));
  });
}
