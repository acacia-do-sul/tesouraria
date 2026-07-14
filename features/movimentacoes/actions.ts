"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import { atribuicoes, movimentacoes } from "@/db/schema";
import { requireSession } from "@/features/auth/guard";
import { novaMovimentacaoSchema, rateioSchema } from "./validators";

export type MovResult = { error?: string; id?: number };

const INVALIDO = "Dados inválidos";
const FALHA = "Não foi possível salvar";

function revalidar() {
  revalidatePath("/movimentacoes");
  // atribuições mexem no saldo derivado — revalida lista + todas as fichas
  revalidatePath("/obreiros", "layout");
}

/**
 * Cria um lançamento inline. Sinal do valor derivado de `tipo` (Saída = −).
 * Criar e atribuir são desacoplados: só cria a atribuição se veio `obreiroId`.
 */
export async function criarMovimentacao(input: unknown): Promise<MovResult> {
  await requireSession();
  const p = novaMovimentacaoSchema.safeParse(input);
  if (!p.success) return { error: p.error.issues[0]?.message ?? INVALIDO };
  const { data, descricao, contaId, planoId, tipo, valor, obreiroId } = p.data;
  const assinado = tipo === "Saída" ? -Math.abs(valor) : Math.abs(valor);
  const forn = obreiroId ? false : Boolean(p.data.fornecedor);
  try {
    const [mov] = await db
      .insert(movimentacoes)
      .values({
        data,
        contaId,
        planoId: planoId ?? null,
        descricao,
        tipo,
        valor: assinado,
        fornecedor: forn,
      })
      .returning({ id: movimentacoes.id });
    if (obreiroId) {
      await db.insert(atribuicoes).values({
        movimentacaoId: mov.id,
        obreiroId,
        valor: assinado,
        data,
      });
    }
    revalidar();
    return { id: mov.id };
  } catch {
    return { error: FALHA };
  }
}

/** Atribuição simples: cria 1 pagamento (atribuição) da entrada a 1 obreiro. */
export async function atribuirSimples(
  movimentacaoId: number,
  obreiroId: number,
): Promise<MovResult> {
  await requireSession();
  if (!movimentacaoId || !obreiroId) return { error: INVALIDO };
  const [mov] = await db
    .select({ valor: movimentacoes.valor, data: movimentacoes.data })
    .from(movimentacoes)
    .where(eq(movimentacoes.id, movimentacaoId))
    .limit(1);
  if (!mov) return { error: "Lançamento não encontrado" };
  await db
    .update(movimentacoes)
    .set({ fornecedor: false })
    .where(eq(movimentacoes.id, movimentacaoId));
  await db.insert(atribuicoes).values({
    movimentacaoId,
    obreiroId,
    valor: mov.valor,
    data: mov.data,
  });
  revalidar();
  return {};
}

/** Marca o lançamento como Fornecedor (não é obreiro); limpa atribuições. */
export async function marcarFornecedor(
  movimentacaoId: number,
): Promise<MovResult> {
  await requireSession();
  if (!movimentacaoId) return { error: INVALIDO };
  await db
    .delete(atribuicoes)
    .where(eq(atribuicoes.movimentacaoId, movimentacaoId));
  await db
    .update(movimentacoes)
    .set({ fornecedor: true })
    .where(eq(movimentacoes.id, movimentacaoId));
  revalidar();
  return {};
}

/**
 * Rateio: divide a entrada entre N obreiros (substitui atribuições existentes).
 * Parcial permitido (sobra fica); soma nunca excede o total; overpay = crédito.
 */
export async function ratear(
  movimentacaoId: number,
  input: unknown,
): Promise<MovResult> {
  await requireSession();
  if (!movimentacaoId) return { error: INVALIDO };
  const p = rateioSchema.safeParse(input);
  if (!p.success) return { error: p.error.issues[0]?.message ?? INVALIDO };
  const [mov] = await db
    .select({ valor: movimentacoes.valor, data: movimentacoes.data })
    .from(movimentacoes)
    .where(eq(movimentacoes.id, movimentacaoId))
    .limit(1);
  if (!mov) return { error: "Lançamento não encontrado" };
  const total = Math.abs(mov.valor);
  const soma = p.data.fatias.reduce((s, f) => s + f.valor, 0);
  if (soma > total) return { error: "A soma excede o valor do lançamento" };
  try {
    await db
      .delete(atribuicoes)
      .where(eq(atribuicoes.movimentacaoId, movimentacaoId));
    await db
      .update(movimentacoes)
      .set({ fornecedor: false })
      .where(eq(movimentacoes.id, movimentacaoId));
    await db.insert(atribuicoes).values(
      p.data.fatias.map((f) => ({
        movimentacaoId,
        obreiroId: f.obreiroId,
        valor: f.valor,
        data: mov.data,
      })),
    );
    revalidar();
    return {};
  } catch {
    return { error: FALHA };
  }
}

/** Desfaz a atribuição (simples/rateio) ou a marca de Fornecedor do lançamento. */
export async function desatribuir(movimentacaoId: number): Promise<MovResult> {
  await requireSession();
  if (!movimentacaoId) return { error: INVALIDO };
  await db
    .delete(atribuicoes)
    .where(eq(atribuicoes.movimentacaoId, movimentacaoId));
  await db
    .update(movimentacoes)
    .set({ fornecedor: false })
    .where(eq(movimentacoes.id, movimentacaoId));
  revalidar();
  return {};
}
