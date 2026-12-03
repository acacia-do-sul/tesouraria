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
  relacionamentos,
} from "@/db/schema";
import { diffCampos } from "@/features/auditoria/diff";
import { registrarAuditoria } from "@/features/auditoria/registrar";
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
  revalidatePath("/logs");
}

/** Rótulo curto do obreiro para os resumos do log. */
function rotulo(o: { nome: string; placet: number }): string {
  return `${o.nome} (PLACET ${o.placet})`;
}

export async function criarObreiro(input: unknown): Promise<ObreiroResult> {
  const { email } = await requireSession();
  const p = novoObreiroSchema.safeParse(input);
  if (!p.success) return { error: p.error.issues[0]?.message ?? INVALIDO };
  try {
    const id = await db.transaction(async (tx) => {
      const [row] = await tx
        .insert(obreiros)
        .values({ ...p.data, status: "Ativo" })
        .returning();
      await registrarAuditoria(tx, {
        por: email,
        acao: "obreiro.criar",
        entidade: "obreiro",
        entidadeId: row.id,
        resumo: `Cadastrou o obreiro ${rotulo(row)}`,
        detalhes: { depois: { ...row } },
      });
      return row.id;
    });
    revalidatePath("/obreiros");
    revalidatePath("/logs");
    return { id };
  } catch {
    return { error: "PLACET já cadastrado" };
  }
}

/** Edita a identidade (nome + PLACET). PLACET é único. */
export async function editarObreiro(
  id: number,
  input: unknown,
): Promise<ObreiroResult> {
  const { email } = await requireSession();
  const p = editarObreiroSchema.safeParse(input);
  if (!p.success) return { error: p.error.issues[0]?.message ?? INVALIDO };
  try {
    await db.transaction(async (tx) => {
      const [antes] = await tx
        .select()
        .from(obreiros)
        .where(eq(obreiros.id, id));
      if (!antes) return;
      const diff = diffCampos(antes, p.data);
      if (!diff) return;
      await tx.update(obreiros).set(p.data).where(eq(obreiros.id, id));
      await registrarAuditoria(tx, {
        por: email,
        acao: "obreiro.editar",
        entidade: "obreiro",
        entidadeId: id,
        resumo: `Editou ${rotulo(antes)}: ${Object.keys(diff.depois).join(", ")}`,
        detalhes: diff,
      });
    });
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
  const { email } = await requireSession();
  const schema = campoSchemas[campo];
  if (!schema) return { error: INVALIDO };
  const v = valor === "" ? null : valor;
  const p = schema.safeParse(v);
  if (!p.success) return { error: p.error.issues[0]?.message ?? INVALIDO };
  await db.transaction(async (tx) => {
    const [antes] = await tx.select().from(obreiros).where(eq(obreiros.id, id));
    if (!antes) return;
    const diff = diffCampos(antes, { [campo]: p.data });
    if (!diff) return;
    await tx
      .update(obreiros)
      .set({ [campo]: p.data })
      .where(eq(obreiros.id, id));
    await registrarAuditoria(tx, {
      por: email,
      acao: "obreiro.editar",
      entidade: "obreiro",
      entidadeId: id,
      resumo: `Editou ${rotulo(antes)}: ${campo} ${String(diff.antes[campo] ?? "—")} → ${String(diff.depois[campo] ?? "—")}`,
      detalhes: diff,
    });
  });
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
  const { email } = await requireSession();
  const p = agendamentoSchema.safeParse(input);
  if (!p.success) return { error: p.error.issues[0]?.message ?? INVALIDO };
  const dados = p.data;
  await db.transaction(async (tx) => {
    const [ag] = await tx
      .insert(agendamentos)
      .values({
        obreiroId,
        tipo: dados.tipo,
        novoRelacionamentoId:
          dados.tipo === "trocar" ? dados.novoRelacionamentoId : null,
        efetivoEm: dados.efetivoEm,
      })
      .returning();
    const [o] = await tx
      .select({ nome: obreiros.nome, placet: obreiros.placet })
      .from(obreiros)
      .where(eq(obreiros.id, obreiroId));
    await registrarAuditoria(tx, {
      por: email,
      acao: "agendamento.criar",
      entidade: "obreiro",
      entidadeId: obreiroId,
      resumo: `Agendou ${await descreverAgendamento(tx, ag)} para ${o ? rotulo(o) : `obreiro ${obreiroId}`}`,
      detalhes: { depois: { ...ag } },
    });
  });
  revalidarFicha(obreiroId);
  return {};
}

export async function cancelarAgendamento(
  agendamentoId: number,
  obreiroId: number,
): Promise<ObreiroResult> {
  const { email } = await requireSession();
  await db.transaction(async (tx) => {
    const [ag] = await tx
      .delete(agendamentos)
      .where(eq(agendamentos.id, agendamentoId))
      .returning();
    if (!ag) return;
    const [o] = await tx
      .select({ nome: obreiros.nome, placet: obreiros.placet })
      .from(obreiros)
      .where(eq(obreiros.id, ag.obreiroId));
    await registrarAuditoria(tx, {
      por: email,
      acao: "agendamento.cancelar",
      entidade: "obreiro",
      entidadeId: ag.obreiroId,
      resumo: `Cancelou ${await descreverAgendamento(tx, ag)} de ${o ? rotulo(o) : `obreiro ${ag.obreiroId}`}`,
      detalhes: { antes: { ...ag } },
    });
  });
  revalidarFicha(obreiroId);
  return {};
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** "troca para <relacionamento> em AAAA-MM" / "inativação em AAAA-MM". */
async function descreverAgendamento(
  tx: Tx,
  ag: {
    tipo: "trocar" | "inativar";
    novoRelacionamentoId: number | null;
    efetivoEm: string;
  },
): Promise<string> {
  if (ag.tipo === "inativar") return `inativação em ${ag.efetivoEm}`;
  const [rel] = ag.novoRelacionamentoId
    ? await tx
        .select({ label: relacionamentos.label })
        .from(relacionamentos)
        .where(eq(relacionamentos.id, ag.novoRelacionamentoId))
    : [];
  return `troca para "${rel?.label ?? "?"}" em ${ag.efetivoEm}`;
}
