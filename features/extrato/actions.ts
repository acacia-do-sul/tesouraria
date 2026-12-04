"use server";

import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db/client";
import {
  atribuicoes,
  contas,
  lotesImportacao,
  movimentacoes,
} from "@/db/schema";
import { registrarAuditoria } from "@/features/auditoria/registrar";
import { requireSession } from "@/features/auth/guard";
import { lerExtrato } from "@/lib/extrato/ler";
import type { LinhaPrevia } from "@/lib/extrato/previa";
import type { ExtratoLido } from "@/lib/extrato/tipos";
import { formatBRL } from "@/lib/money";
import { extrairTextoPdf } from "./pdf";
import { type OpcoesExtrato, opcoesExtrato, prepararExtrato } from "./queries";

export type PreviaExtrato = {
  arquivo: string;
  banco: ExtratoLido["banco"];
  contaExtrato: string;
  periodo: ExtratoLido["periodo"];
  saldoAnterior: number | null;
  saldoFinal: number | null;
  conferencia: { ok: boolean | null; diferenca: number };
  contaId: number | null;
  contaMemorizada: boolean;
  linhas: LinhaPrevia[];
  opcoes: OpcoesExtrato;
};

export type PreviaExtratoResult =
  | { ok: true; previa: PreviaExtrato }
  | { ok: false; erro: string };

export type GravarExtratoResult =
  | {
      ok: true;
      loteId: number;
      nLancamentos: number;
      nAtribuicoes: number;
      nPuladas: number;
    }
  | { ok: false; erro: string };

const MAX_BYTES = 10 * 1024 * 1024;

async function lerArquivo(
  formData: FormData,
): Promise<{ nome: string; extrato: ExtratoLido } | string> {
  const arquivo = formData.get("arquivo");
  if (!(arquivo instanceof File) || arquivo.size === 0) {
    return "Escolha o PDF do extrato.";
  }
  if (arquivo.size > MAX_BYTES) return "Arquivo grande demais (máx. 10 MB).";
  if (!/\.pdf$/i.test(arquivo.name) && arquivo.type !== "application/pdf") {
    return "O extrato precisa ser um arquivo PDF.";
  }
  try {
    const itens = await extrairTextoPdf(
      new Uint8Array(await arquivo.arrayBuffer()),
    );
    return { nome: arquivo.name, extrato: lerExtrato(itens) };
  } catch (e) {
    return e instanceof Error
      ? e.message
      : "Não consegui ler o PDF do extrato.";
  }
}

function contaDoForm(formData: FormData): number | null {
  const v = Number(formData.get("contaId"));
  return Number.isInteger(v) && v > 0 ? v : null;
}

/** Lê o PDF e monta a prévia (só leitura — nada é gravado). */
export async function previaExtrato(
  formData: FormData,
): Promise<PreviaExtratoResult> {
  await requireSession();
  const lido = await lerArquivo(formData);
  if (typeof lido === "string") return { ok: false, erro: lido };

  const p = await prepararExtrato(db, lido.extrato, contaDoForm(formData));
  return {
    ok: true,
    previa: {
      arquivo: lido.nome,
      banco: lido.extrato.banco,
      contaExtrato: lido.extrato.contaExtrato,
      periodo: lido.extrato.periodo,
      saldoAnterior: lido.extrato.saldoAnterior,
      saldoFinal: lido.extrato.saldoFinal,
      conferencia: p.conferencia,
      contaId: p.contaId,
      contaMemorizada: p.contaMemorizada,
      linhas: p.linhas,
      opcoes: await opcoesExtrato(),
    },
  };
}

const idOuNulo = z.number().int().positive().nullable();
const escolhasSchema = z.record(
  z.string(),
  z.object({
    incluir: z.boolean(),
    obreiroId: idOuNulo,
    planoId: idOuNulo,
    centroId: idOuNulo,
  }),
);

/**
 * Grava o extrato. Reenvia o PDF e REMONTA a prévia dentro da transação: do
 * cliente vêm só as escolhas por linha (incluir, obreiro, plano, centro). Linha
 * já importada nunca é gravada, e o índice único de `extrato_chave` impede
 * duplicata mesmo com duas gravações simultâneas.
 */
export async function gravarExtrato(
  formData: FormData,
): Promise<GravarExtratoResult> {
  const { email } = await requireSession();
  const lido = await lerArquivo(formData);
  if (typeof lido === "string") return { ok: false, erro: lido };

  let escolhas: z.infer<typeof escolhasSchema>;
  try {
    const parsed = escolhasSchema.safeParse(
      JSON.parse(String(formData.get("escolhas") ?? "{}")),
    );
    if (!parsed.success) return { ok: false, erro: "Escolhas inválidas." };
    escolhas = parsed.data;
  } catch {
    return { ok: false, erro: "Escolhas inválidas." };
  }

  try {
    const r = await db.transaction(async (tx) => {
      const p = await prepararExtrato(tx, lido.extrato, contaDoForm(formData));
      if (p.conferencia.ok === false) {
        throw new Error(
          `A soma dos lançamentos não bate com o saldo do extrato (diferença ${formatBRL(p.conferencia.diferenca)}). Nada foi gravado.`,
        );
      }
      if (p.contaId == null) {
        throw new Error("Escolha a conta do sistema para este extrato.");
      }
      const contaId = p.contaId;

      const gravar = p.linhas
        .filter((l) => l.status !== "ja_importada")
        .map((l) => ({ ...l, ...(escolhas[l.chave] ?? {}) }))
        .filter((l) => l.incluir);
      const nPuladas = p.linhas.length - gravar.length;
      if (gravar.length === 0) {
        throw new Error("Nenhuma linha nova para gravar.");
      }

      const competencia =
        gravar
          .map((l) => l.data.slice(0, 7))
          .sort()
          .at(-1) ?? null;
      const nAtribuicoes = gravar.filter(
        (l) => l.obreiroId != null && l.valor > 0,
      ).length;

      const [lote] = await tx
        .insert(lotesImportacao)
        .values({
          por: email ?? "desconhecido",
          arquivo: lido.nome.slice(0, 255),
          competencia,
          nLancamentos: gravar.length,
          nCadastros: 0,
          nAtribuicoes,
          origem: "extrato",
        })
        .returning({ id: lotesImportacao.id });

      // Memoriza a conta deste extrato (1ª vez), se a conta ainda não tem outra.
      if (!p.contaMemorizada) {
        await tx
          .update(contas)
          .set({ extratoConta: lido.extrato.contaExtrato })
          .where(and(eq(contas.id, contaId), isNull(contas.extratoConta)));
      }

      const inseridas = await tx
        .insert(movimentacoes)
        .values(
          gravar.map((l) => ({
            data: l.data,
            contaId,
            planoId: l.planoId,
            centroId: l.centroId,
            descricao: l.descricao,
            tipo: l.valor >= 0 ? ("Entrada" as const) : ("Saída" as const),
            valor: l.valor,
            fornecedor: l.fornecedor,
            loteId: lote.id,
            extratoChave: l.chave,
          })),
        )
        .returning({ id: movimentacoes.id, chave: movimentacoes.extratoChave });
      const idPorChave = new Map(inseridas.map((m) => [m.chave, m.id]));

      const atrs = gravar
        .filter((l) => l.obreiroId != null && l.valor > 0)
        .map((l) => ({
          movimentacaoId: idPorChave.get(l.chave) as number,
          obreiroId: l.obreiroId as number,
          valor: l.valor,
          data: l.data,
          loteId: lote.id,
        }));
      if (atrs.length) await tx.insert(atribuicoes).values(atrs);

      const entradas = gravar
        .filter((l) => l.valor > 0)
        .reduce((s, l) => s + l.valor, 0);
      const saidas = gravar
        .filter((l) => l.valor < 0)
        .reduce((s, l) => s + l.valor, 0);
      await registrarAuditoria(tx, {
        por: email,
        acao: "import.gravar",
        entidade: "lote",
        entidadeId: lote.id,
        resumo: `Importou extrato ${lido.extrato.contaExtrato} (${lido.extrato.periodo.de} a ${lido.extrato.periodo.ate}, lote ${lote.id}): ${gravar.length} lançamento(s) (entradas ${formatBRL(entradas)}, saídas ${formatBRL(-saidas)}), ${atrs.length} pagamento(s) atribuído(s), ${nPuladas} linha(s) pulada(s)`,
        detalhes: {
          arquivo: lido.nome,
          contaExtrato: lido.extrato.contaExtrato,
          contaId,
          periodo: lido.extrato.periodo,
          nLancamentos: gravar.length,
          nAtribuicoes: atrs.length,
          nPuladas,
        },
      });

      return {
        loteId: lote.id,
        nLancamentos: gravar.length,
        nAtribuicoes: atrs.length,
        nPuladas,
      };
    });

    revalidatePath("/dados");
    revalidatePath("/movimentacoes");
    revalidatePath("/obreiros");
    revalidatePath("/cadastros/contas", "layout");
    revalidatePath("/logs");
    return { ok: true, ...r };
  } catch (e) {
    if (
      e instanceof Error &&
      /extrato_chave|unique|duplicate/i.test(e.message)
    ) {
      return {
        ok: false,
        erro: "Parte deste extrato acabou de ser importada por outra ação. Gere a prévia de novo — nada foi duplicado.",
      };
    }
    return {
      ok: false,
      erro: e instanceof Error ? e.message : "Não consegui gravar o extrato.",
    };
  }
}
