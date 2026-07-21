"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import { atribuicoes, movimentacoes } from "@/db/schema";
import { requireSession } from "@/features/auth/guard";
import {
  editarMovimentacaoSchema,
  novaMovimentacaoSchema,
  rateioSchema,
} from "./validators";

export type MovResult = { error?: string; id?: number };

const INVALIDO = "Dados inválidos";
const FALHA = "Não foi possível salvar";

function revalidar() {
  revalidatePath("/movimentacoes");
  // atribuições mexem no saldo derivado — revalida lista + todas as fichas
  revalidatePath("/obreiros", "layout");
  // o valor da movimentação compõe o saldo atual da conta — revalida a lista de
  // contas e as telas de detalhe (layout cascateia para /cadastros/contas/[id])
  revalidatePath("/cadastros/contas", "layout");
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

/**
 * Edita os campos financeiros de um lançamento existente. Reconcilia as
 * atribuições (que copiam valor/data do lançamento; ADR-0002 deriva o saldo
 * delas): muda a data → espelha nas atribuições; muda o valor/tipo → só cascateia
 * quando há UMA atribuição cheia (simples), e bloqueia se for rateio/parcial
 * (re-derivar fatias automaticamente seria arbitrário — peça pra desfazer antes).
 */
export async function editarMovimentacao(
  movimentacaoId: number,
  input: unknown,
): Promise<MovResult> {
  await requireSession();
  if (!movimentacaoId) return { error: INVALIDO };
  const p = editarMovimentacaoSchema.safeParse(input);
  if (!p.success) return { error: p.error.issues[0]?.message ?? INVALIDO };
  const { data, descricao, contaId, planoId, tipo, valor } = p.data;
  const assinado = tipo === "Saída" ? -Math.abs(valor) : Math.abs(valor);

  const [mov] = await db
    .select({ valor: movimentacoes.valor, data: movimentacoes.data })
    .from(movimentacoes)
    .where(eq(movimentacoes.id, movimentacaoId))
    .limit(1);
  if (!mov) return { error: "Lançamento não encontrado" };

  const atrs = await db
    .select({ id: atribuicoes.id, valor: atribuicoes.valor })
    .from(atribuicoes)
    .where(eq(atribuicoes.movimentacaoId, movimentacaoId));

  const valorMudou = assinado !== mov.valor;
  const dataMudou = data !== mov.data;

  // Só uma atribuição cobrindo o valor inteiro é "simples" e pode cascatear.
  const cascataSimples =
    atrs.length === 1 && atrs[0].valor === mov.valor ? atrs[0] : null;
  if (valorMudou && atrs.length > 0 && !cascataSimples) {
    return {
      error:
        "Lançamento rateado entre obreiros — desfaça a atribuição antes de alterar o valor ou o tipo.",
    };
  }

  try {
    await db.transaction(async (tx) => {
      await tx
        .update(movimentacoes)
        .set({
          data,
          descricao,
          contaId,
          planoId: planoId ?? null,
          tipo,
          valor: assinado,
        })
        .where(eq(movimentacoes.id, movimentacaoId));

      // Espelha nas atribuições o que elas copiam do lançamento.
      if (cascataSimples && valorMudou) {
        await tx
          .update(atribuicoes)
          .set({ valor: assinado })
          .where(eq(atribuicoes.id, cascataSimples.id));
      }
      if (dataMudou && atrs.length > 0) {
        await tx
          .update(atribuicoes)
          .set({ data })
          .where(eq(atribuicoes.movimentacaoId, movimentacaoId));
      }
    });
  } catch {
    return { error: FALHA };
  }
  revalidar();
  return { id: movimentacaoId };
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
