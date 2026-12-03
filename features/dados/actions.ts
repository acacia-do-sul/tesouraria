"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import { registrarAuditoria } from "@/features/auditoria/registrar";
import { requireSession } from "@/features/auth/guard";
import type { Previa } from "@/lib/import-previa";
import { gravarLote, type ResultadoGravacao } from "./import-commit";
import { previaDaPlanilha } from "./import-preview";
import { desfazerLote } from "./import-undo";

export type PreviaResult =
  | { ok: true; previa: Previa }
  | { ok: false; erro: string };

export type GravacaoResult =
  | { ok: true; resultado: ResultadoGravacao }
  | { ok: false; erro: string };

export type DesfazerResult = { ok: true } | { ok: false; erro: string };

/** Valida o arquivo enviado (mesma regra da prévia): .xlsx presente, ≤ 20 MB. */
function lerArquivo(formData: FormData): File | string {
  const arquivo = formData.get("arquivo");
  if (!(arquivo instanceof File) || arquivo.size === 0) {
    return "Escolha um arquivo .xlsx da planilha de controle.";
  }
  if (arquivo.size > 20 * 1024 * 1024) {
    return "Arquivo grande demais (máx. 20 MB).";
  }
  return arquivo;
}

/**
 * Gera a prévia de importação a partir do arquivo enviado (ticket 08). Só lê e
 * decide — não grava nada. Sob sessão (ADR-0004).
 */
export async function gerarPreviaImport(
  formData: FormData,
): Promise<PreviaResult> {
  await requireSession();

  const arquivo = lerArquivo(formData);
  if (typeof arquivo === "string") return { ok: false, erro: arquivo };

  try {
    const buffer = Buffer.from(await arquivo.arrayBuffer());
    return { ok: true, previa: await previaDaPlanilha(buffer) };
  } catch (e) {
    return {
      ok: false,
      erro:
        e instanceof Error
          ? `Não consegui ler a planilha: ${e.message}`
          : "Não consegui ler a planilha.",
    };
  }
}

/**
 * Confirma e grava o lote (ticket 09). Re-lê o mesmo arquivo, aplica as remoções
 * ✕ (enviadas como lista de ids) e grava numa transação. Preview obrigatório: a
 * gravação sempre remonta a prévia antes de escrever.
 */
export async function confirmarImport(
  formData: FormData,
): Promise<GravacaoResult> {
  const { email } = await requireSession();

  const arquivo = lerArquivo(formData);
  if (typeof arquivo === "string") return { ok: false, erro: arquivo };

  const excluidosRaw = formData.get("excluidos");
  let excluidos = new Set<string>();
  if (typeof excluidosRaw === "string" && excluidosRaw !== "") {
    try {
      const arr = JSON.parse(excluidosRaw);
      if (Array.isArray(arr)) excluidos = new Set(arr.map(String));
    } catch {
      return { ok: false, erro: "Lista de remoções inválida." };
    }
  }

  try {
    const buffer = Buffer.from(await arquivo.arrayBuffer());
    const resultado = await gravarLote(
      buffer,
      excluidos,
      email ?? "desconhecido",
      arquivo.name,
    );
    // Log fora da transação do lote (gravarLote abre a sua): melhor-esforço,
    // não desfaz uma importação já gravada se o log falhar.
    await registrarAuditoria(db, {
      por: email,
      acao: "import.gravar",
      entidade: "lote",
      entidadeId: resultado.loteId,
      resumo: `Importou "${arquivo.name}" (lote ${resultado.loteId}): ${resultado.nLancamentos} lançamento(s), ${resultado.nCadastros} cadastro(s), ${resultado.nAtribuicoes} atribuição(ões)`,
      detalhes: { arquivo: arquivo.name, ...resultado },
    }).catch(() => {});
    revalidatePath("/logs");
    revalidatePath("/movimentacoes");
    revalidatePath("/dados");
    revalidatePath("/cadastros/contas", "layout");
    return { ok: true, resultado };
  } catch (e) {
    return {
      ok: false,
      erro:
        e instanceof Error
          ? `Não consegui gravar o lote: ${e.message}`
          : "Não consegui gravar o lote.",
    };
  }
}

/**
 * Desfaz um lote gravado (ticket 10). Reverte tudo que o lote criou numa
 * transação; se a trava disparar (registro do lote mexido depois), nada muda e
 * o motivo volta na mensagem. Sob sessão.
 */
export async function desfazerImport(loteId: number): Promise<DesfazerResult> {
  const { email } = await requireSession();

  if (!Number.isInteger(loteId) || loteId <= 0) {
    return { ok: false, erro: "Lote inválido." };
  }

  try {
    await desfazerLote(loteId);
    await registrarAuditoria(db, {
      por: email,
      acao: "import.desfazer",
      entidade: "lote",
      entidadeId: loteId,
      resumo: `Desfez o lote de importação ${loteId}`,
    }).catch(() => {});
    revalidatePath("/logs");
    revalidatePath("/movimentacoes");
    revalidatePath("/dados");
    revalidatePath("/cadastros/contas", "layout");
    return { ok: true };
  } catch (e) {
    return {
      ok: false,
      erro: e instanceof Error ? e.message : "Não consegui desfazer o lote.",
    };
  }
}
