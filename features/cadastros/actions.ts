"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import { centrosDeCusto, contas, planoDeContas } from "@/db/schema";
import { requireSession } from "@/features/auth/guard";
import { centroSchema, contaSchema, planoSchema } from "./validators";

export type CadResult = { error?: string };

const INVALIDO = "Dados inválidos";
const FALHA = "Não foi possível salvar";

// ---- Plano de Contas ----
export async function criarPlano(input: unknown): Promise<CadResult> {
  await requireSession();
  const p = planoSchema.safeParse(input);
  if (!p.success) return { error: INVALIDO };
  try {
    await db.insert(planoDeContas).values(p.data);
  } catch {
    return { error: "Código já existe" };
  }
  revalidatePath("/cadastros/plano");
  return {};
}

export async function editarPlano(
  id: number,
  input: unknown,
): Promise<CadResult> {
  await requireSession();
  const p = planoSchema.safeParse(input);
  if (!p.success) return { error: INVALIDO };
  try {
    await db.update(planoDeContas).set(p.data).where(eq(planoDeContas.id, id));
  } catch {
    return { error: "Código já existe" };
  }
  revalidatePath("/cadastros/plano");
  return {};
}

export async function excluirPlano(id: number): Promise<CadResult> {
  await requireSession();
  try {
    await db.delete(planoDeContas).where(eq(planoDeContas.id, id));
  } catch {
    return { error: "Em uso — não pode ser excluído" };
  }
  revalidatePath("/cadastros/plano");
  return {};
}

// ---- Centros de Custo ----
export async function criarCentro(input: unknown): Promise<CadResult> {
  await requireSession();
  const p = centroSchema.safeParse(input);
  if (!p.success) return { error: INVALIDO };
  try {
    await db.insert(centrosDeCusto).values(p.data);
  } catch {
    return { error: FALHA };
  }
  revalidatePath("/cadastros/centros");
  return {};
}

export async function editarCentro(
  id: number,
  input: unknown,
): Promise<CadResult> {
  await requireSession();
  const p = centroSchema.safeParse(input);
  if (!p.success) return { error: INVALIDO };
  try {
    await db
      .update(centrosDeCusto)
      .set(p.data)
      .where(eq(centrosDeCusto.id, id));
  } catch {
    return { error: FALHA };
  }
  revalidatePath("/cadastros/centros");
  return {};
}

export async function excluirCentro(id: number): Promise<CadResult> {
  await requireSession();
  try {
    await db.delete(centrosDeCusto).where(eq(centrosDeCusto.id, id));
  } catch {
    return { error: "Em uso — não pode ser excluído" };
  }
  revalidatePath("/cadastros/centros");
  return {};
}

// ---- Contas de Movimentação ----
export async function criarConta(input: unknown): Promise<CadResult> {
  await requireSession();
  const p = contaSchema.safeParse(input);
  if (!p.success) return { error: INVALIDO };
  try {
    await db.insert(contas).values(p.data);
  } catch {
    return { error: FALHA };
  }
  revalidatePath("/cadastros/contas", "layout");
  return {};
}

export async function editarConta(
  id: number,
  input: unknown,
): Promise<CadResult> {
  await requireSession();
  const p = contaSchema.safeParse(input);
  if (!p.success) return { error: INVALIDO };
  try {
    await db.update(contas).set(p.data).where(eq(contas.id, id));
  } catch {
    return { error: FALHA };
  }
  revalidatePath("/cadastros/contas", "layout");
  return {};
}

export async function excluirConta(id: number): Promise<CadResult> {
  await requireSession();
  try {
    await db.delete(contas).where(eq(contas.id, id));
  } catch {
    return { error: "Em uso — não pode ser excluída" };
  }
  revalidatePath("/cadastros/contas", "layout");
  return {};
}
