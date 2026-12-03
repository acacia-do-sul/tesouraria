"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import { centrosDeCusto, contas, planoDeContas } from "@/db/schema";
import { diffCampos } from "@/features/auditoria/diff";
import { registrarAuditoria } from "@/features/auditoria/registrar";
import { requireSession } from "@/features/auth/guard";
import { centroSchema, contaSchema, planoSchema } from "./validators";

export type CadResult = { error?: string };

const INVALIDO = "Dados inválidos";
const FALHA = "Não foi possível salvar";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Entidade = "plano" | "centro" | "conta";

const NOME_ENTIDADE: Record<Entidade, string> = {
  plano: "plano de contas",
  centro: "centro de custo",
  conta: "conta",
};

/** Log de criação/edição/exclusão de um cadastro (mesma transação da alteração). */
async function auditar(
  tx: Tx,
  por: string | undefined,
  entidade: Entidade,
  operacao: "criar" | "editar" | "excluir",
  row: { id: number; nome: string },
  detalhes: { antes?: object; depois?: object },
) {
  const verbo = { criar: "Criou", editar: "Editou", excluir: "Excluiu" }[
    operacao
  ];
  const campos =
    operacao === "editar" && detalhes.depois
      ? `: ${Object.keys(detalhes.depois).join(", ")}`
      : "";
  await registrarAuditoria(tx, {
    por,
    acao: `${entidade}.${operacao}`,
    entidade,
    entidadeId: row.id,
    resumo: `${verbo} ${NOME_ENTIDADE[entidade]} "${row.nome}"${campos}`,
    detalhes: detalhes as Record<string, Record<string, unknown>>,
  });
}

function revalidar(path: string, layout = false) {
  if (layout) revalidatePath(path, "layout");
  else revalidatePath(path);
  revalidatePath("/logs");
}

// ---- Plano de Contas ----
export async function criarPlano(input: unknown): Promise<CadResult> {
  const { email } = await requireSession();
  const p = planoSchema.safeParse(input);
  if (!p.success) return { error: INVALIDO };
  try {
    await db.transaction(async (tx) => {
      const [row] = await tx.insert(planoDeContas).values(p.data).returning();
      await auditar(tx, email, "plano", "criar", row, { depois: row });
    });
  } catch {
    return { error: "Código já existe" };
  }
  revalidar("/cadastros/plano");
  return {};
}

export async function editarPlano(
  id: number,
  input: unknown,
): Promise<CadResult> {
  const { email } = await requireSession();
  const p = planoSchema.safeParse(input);
  if (!p.success) return { error: INVALIDO };
  try {
    await db.transaction(async (tx) => {
      const [antes] = await tx
        .select()
        .from(planoDeContas)
        .where(eq(planoDeContas.id, id));
      if (!antes) return;
      const diff = diffCampos(antes, p.data);
      if (!diff) return;
      await tx
        .update(planoDeContas)
        .set(p.data)
        .where(eq(planoDeContas.id, id));
      await auditar(tx, email, "plano", "editar", antes, diff);
    });
  } catch {
    return { error: "Código já existe" };
  }
  revalidar("/cadastros/plano");
  return {};
}

export async function excluirPlano(id: number): Promise<CadResult> {
  const { email } = await requireSession();
  try {
    await db.transaction(async (tx) => {
      const [row] = await tx
        .delete(planoDeContas)
        .where(eq(planoDeContas.id, id))
        .returning();
      if (row)
        await auditar(tx, email, "plano", "excluir", row, { antes: row });
    });
  } catch {
    return { error: "Em uso — não pode ser excluído" };
  }
  revalidar("/cadastros/plano");
  return {};
}

// ---- Centros de Custo ----
export async function criarCentro(input: unknown): Promise<CadResult> {
  const { email } = await requireSession();
  const p = centroSchema.safeParse(input);
  if (!p.success) return { error: INVALIDO };
  try {
    await db.transaction(async (tx) => {
      const [row] = await tx.insert(centrosDeCusto).values(p.data).returning();
      await auditar(tx, email, "centro", "criar", row, { depois: row });
    });
  } catch {
    return { error: FALHA };
  }
  revalidar("/cadastros/centros");
  return {};
}

export async function editarCentro(
  id: number,
  input: unknown,
): Promise<CadResult> {
  const { email } = await requireSession();
  const p = centroSchema.safeParse(input);
  if (!p.success) return { error: INVALIDO };
  try {
    await db.transaction(async (tx) => {
      const [antes] = await tx
        .select()
        .from(centrosDeCusto)
        .where(eq(centrosDeCusto.id, id));
      if (!antes) return;
      const diff = diffCampos(antes, p.data);
      if (!diff) return;
      await tx
        .update(centrosDeCusto)
        .set(p.data)
        .where(eq(centrosDeCusto.id, id));
      await auditar(tx, email, "centro", "editar", antes, diff);
    });
  } catch {
    return { error: FALHA };
  }
  revalidar("/cadastros/centros");
  return {};
}

export async function excluirCentro(id: number): Promise<CadResult> {
  const { email } = await requireSession();
  try {
    await db.transaction(async (tx) => {
      const [row] = await tx
        .delete(centrosDeCusto)
        .where(eq(centrosDeCusto.id, id))
        .returning();
      if (row)
        await auditar(tx, email, "centro", "excluir", row, { antes: row });
    });
  } catch {
    return { error: "Em uso — não pode ser excluído" };
  }
  revalidar("/cadastros/centros");
  return {};
}

// ---- Contas de Movimentação ----
export async function criarConta(input: unknown): Promise<CadResult> {
  const { email } = await requireSession();
  const p = contaSchema.safeParse(input);
  if (!p.success) return { error: INVALIDO };
  try {
    await db.transaction(async (tx) => {
      const [row] = await tx.insert(contas).values(p.data).returning();
      await auditar(tx, email, "conta", "criar", row, { depois: row });
    });
  } catch {
    return { error: FALHA };
  }
  revalidar("/cadastros/contas", true);
  return {};
}

export async function editarConta(
  id: number,
  input: unknown,
): Promise<CadResult> {
  const { email } = await requireSession();
  const p = contaSchema.safeParse(input);
  if (!p.success) return { error: INVALIDO };
  try {
    await db.transaction(async (tx) => {
      const [antes] = await tx.select().from(contas).where(eq(contas.id, id));
      if (!antes) return;
      const diff = diffCampos(antes, p.data);
      if (!diff) return;
      await tx.update(contas).set(p.data).where(eq(contas.id, id));
      await auditar(tx, email, "conta", "editar", antes, diff);
    });
  } catch {
    return { error: FALHA };
  }
  revalidar("/cadastros/contas", true);
  return {};
}

export async function excluirConta(id: number): Promise<CadResult> {
  const { email } = await requireSession();
  try {
    await db.transaction(async (tx) => {
      const [row] = await tx
        .delete(contas)
        .where(eq(contas.id, id))
        .returning();
      if (row)
        await auditar(tx, email, "conta", "excluir", row, { antes: row });
    });
  } catch {
    return { error: "Em uso — não pode ser excluída" };
  }
  revalidar("/cadastros/contas", true);
  return {};
}
