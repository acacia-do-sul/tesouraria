"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import {
  agendamentos,
  geracoes,
  mensalidades,
  obreiros,
  relacionamentos,
} from "@/db/schema";
import { requireSession } from "@/features/auth/guard";
import { planejarGeracao } from "./planejar";
import { carregarDadosGeracao } from "./queries";
import { gerarSchema, precoSchema } from "./validators";

const INVALIDO = "Dados inválidos";

/** Edita a grade de preços (§5). O reajuste só afeta gerações FUTURAS (congelamento, §4.2). */
export async function atualizarPreco(
  id: number,
  input: unknown,
): Promise<{ error?: string }> {
  await requireSession();
  const p = precoSchema.safeParse(input);
  if (!p.success) return { error: p.error.issues[0]?.message ?? INVALIDO };
  await db
    .update(relacionamentos)
    .set({ loja: p.data.loja, agape: p.data.agape, festa: p.data.festa })
    .where(eq(relacionamentos.id, id));
  // A grade muda mensalidades FUTURAS e o valor exibido nos selects de obreiros.
  revalidatePath("/geracao");
  revalidatePath("/obreiros");
  return {};
}

export type GerarResult = {
  error?: string;
  nObreiros?: number;
  total?: number;
};

/**
 * Geração idempotente da competência `C` (spec §4.3). Tudo numa transação:
 *  1. Se `C` já foi gerada → aborta (não duplica).
 *  2. Promove agendamentos `efetivo_em ≤ C` não aplicados (trocar / inativar) e marca `aplicado_em`.
 *  3. Cria 1 mensalidade por obreiro Ativo sem mensalidade em `C`, com componentes CONGELADOS.
 *  4. Registra a geração.
 *
 * Idempotência em três camadas: (a) checagem de `geracoes` dentro da transação;
 * (b) `unique(competencia)` em `geracoes`; (c) `unique(obreiro_id, competencia)` em
 * `mensalidades`. Qualquer corrida perde no commit e não duplica.
 */
export async function gerarCompetencia(input: unknown): Promise<GerarResult> {
  const { email } = await requireSession();
  const p = gerarSchema.safeParse(input);
  if (!p.success) return { error: p.error.issues[0]?.message ?? INVALIDO };
  const competencia = p.data.competencia;
  const por = email ?? "Tesoureiro";

  try {
    const resultado = await db.transaction(async (tx) => {
      // 1. Idempotência: aborta se a competência já foi gerada.
      const [existente] = await tx
        .select({ id: geracoes.id })
        .from(geracoes)
        .where(eq(geracoes.competencia, competencia))
        .limit(1);
      if (existente) return { jaGerada: true as const };

      // 2. Carrega dados e planeja (lógica pura) — na mesma transação.
      const dados = await carregarDadosGeracao(tx, competencia);
      const plano = planejarGeracao(dados);

      // 3. Promove os agendamentos que entram.
      const agora = new Date();
      for (const promo of plano.promocoes) {
        if (promo.tipo === "inativar") {
          await tx
            .update(obreiros)
            .set({ status: "Inativo" })
            .where(eq(obreiros.id, promo.obreiroId));
        } else if (promo.novoRelacionamentoId != null) {
          await tx
            .update(obreiros)
            .set({ relacionamentoId: promo.novoRelacionamentoId })
            .where(eq(obreiros.id, promo.obreiroId));
        }
        await tx
          .update(agendamentos)
          .set({ aplicadoEm: agora })
          .where(eq(agendamentos.id, promo.agendamentoId));
      }

      // 4. Cria as mensalidades com componentes congelados.
      if (plano.mensalidades.length > 0) {
        await tx.insert(mensalidades).values(
          plano.mensalidades.map((m) => ({
            obreiroId: m.obreiroId,
            competencia,
            valor: m.valor,
            loja: m.loja,
            agape: m.agape,
            festa: m.festa,
            geradaEm: agora,
          })),
        );
      }

      // 5. Registra a geração.
      await tx.insert(geracoes).values({
        competencia,
        geradaEm: agora,
        por,
        nObreiros: plano.nObreiros,
        total: plano.total,
      });

      return {
        jaGerada: false as const,
        nObreiros: plano.nObreiros,
        total: plano.total,
      };
    });

    if (resultado.jaGerada) {
      return { error: "Competência já gerada — não duplica." };
    }
    revalidatePath("/geracao");
    revalidatePath("/obreiros");
    return { nObreiros: resultado.nObreiros, total: resultado.total };
  } catch (e) {
    // Corrida perdida numa unique constraint = já gerada por outra chamada.
    if (e instanceof Error && /unique|duplicate/i.test(e.message)) {
      return { error: "Competência já gerada — não duplica." };
    }
    return { error: "Não foi possível gerar a competência." };
  }
}
