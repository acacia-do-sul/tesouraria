"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db/client";
import {
  agendamentos,
  ajustes,
  atribuicoes,
  movimentacoes,
  obreiros,
} from "@/db/schema";
import { requireSession } from "@/features/auth/guard";
import {
  agendamentoSchema,
  ajusteSchema,
  type CampoEditavel,
  editarObreiroSchema,
  novoObreiroSchema,
  pagamentoSchema,
} from "./validators";

export type ObreiroResult = { error?: string; id?: number };

const INVALIDO = "Dados inválidos";

function revalidarFicha(id: number) {
  revalidatePath("/obreiros");
  revalidatePath(`/obreiros/${id}`);
}

export async function criarObreiro(input: unknown): Promise<ObreiroResult> {
  await requireSession();
  const p = novoObreiroSchema.safeParse(input);
  if (!p.success) return { error: p.error.issues[0]?.message ?? INVALIDO };
  try {
    const [row] = await db
      .insert(obreiros)
      .values({ ...p.data, status: "Ativo" })
      .returning({ id: obreiros.id });
    revalidatePath("/obreiros");
    return { id: row.id };
  } catch {
    return { error: "PLACET já cadastrado" };
  }
}

/** Edita a identidade (nome + PLACET). PLACET é único. */
export async function editarObreiro(
  id: number,
  input: unknown,
): Promise<ObreiroResult> {
  await requireSession();
  const p = editarObreiroSchema.safeParse(input);
  if (!p.success) return { error: p.error.issues[0]?.message ?? INVALIDO };
  try {
    await db.update(obreiros).set(p.data).where(eq(obreiros.id, id));
  } catch {
    return { error: "PLACET já cadastrado" };
  }
  revalidarFicha(id);
  return {};
}

// mapeamento de validação por campo editável in-place
const campoSchemas: Record<CampoEditavel, z.ZodType> = {
  grau: z.enum(["Aprendiz", "Companheiro", "Mestre"]).nullable(),
  status: z.enum(["Ativo", "Inativo"]),
  contato: z.string().trim().nullable(),
  nascimento: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable(),
  ingresso: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable(),
};

export async function atualizarCampo(
  id: number,
  campo: CampoEditavel,
  valor: string | null,
): Promise<ObreiroResult> {
  await requireSession();
  const schema = campoSchemas[campo];
  if (!schema) return { error: INVALIDO };
  const v = valor === "" ? null : valor;
  const p = schema.safeParse(v);
  if (!p.success) return { error: p.error.issues[0]?.message ?? INVALIDO };
  await db
    .update(obreiros)
    .set({ [campo]: p.data })
    .where(eq(obreiros.id, id));
  revalidarFicha(id);
  return {};
}

export async function registrarPagamento(
  obreiroId: number,
  input: unknown,
): Promise<ObreiroResult> {
  await requireSession();
  const p = pagamentoSchema.safeParse(input);
  if (!p.success) return { error: p.error.issues[0]?.message ?? INVALIDO };
  const { modo, valor, data } = p.data;

  if (modo === "vincular") {
    await db.insert(atribuicoes).values({
      movimentacaoId: p.data.movimentacaoId as number,
      obreiroId,
      valor,
      data,
    });
  } else {
    // espécie: cria a movimentação (Entrada na conta) + a atribuição
    const [mov] = await db
      .insert(movimentacoes)
      .values({
        data,
        contaId: p.data.contaId as number,
        tipo: "Entrada",
        valor,
        descricao: "Pagamento em espécie",
      })
      .returning({ id: movimentacoes.id });
    await db.insert(atribuicoes).values({
      movimentacaoId: mov.id,
      obreiroId,
      valor,
      data,
    });
  }
  revalidarFicha(obreiroId);
  return {};
}

export async function lancarAjuste(
  obreiroId: number,
  input: unknown,
): Promise<ObreiroResult> {
  await requireSession();
  const p = ajusteSchema.safeParse(input);
  if (!p.success) return { error: p.error.issues[0]?.message ?? INVALIDO };
  await db.insert(ajustes).values({ obreiroId, ...p.data });
  revalidarFicha(obreiroId);
  return {};
}

export async function agendarMudanca(
  obreiroId: number,
  input: unknown,
): Promise<ObreiroResult> {
  await requireSession();
  const p = agendamentoSchema.safeParse(input);
  if (!p.success) return { error: p.error.issues[0]?.message ?? INVALIDO };
  await db.insert(agendamentos).values({
    obreiroId,
    tipo: p.data.tipo,
    novoRelacionamentoId:
      p.data.tipo === "trocar" ? p.data.novoRelacionamentoId : null,
    efetivoEm: p.data.efetivoEm,
  });
  revalidarFicha(obreiroId);
  return {};
}

export async function cancelarAgendamento(
  agendamentoId: number,
  obreiroId: number,
): Promise<ObreiroResult> {
  await requireSession();
  await db.delete(agendamentos).where(eq(agendamentos.id, agendamentoId));
  revalidarFicha(obreiroId);
  return {};
}
