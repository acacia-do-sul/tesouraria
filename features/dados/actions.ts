"use server";

import { requireSession } from "@/features/auth/guard";
import type { Previa } from "@/lib/import-previa";
import { previaDaPlanilha } from "./import-preview";

export type PreviaResult =
  | { ok: true; previa: Previa }
  | { ok: false; erro: string };

/**
 * Gera a prévia de importação a partir do arquivo enviado (ticket 08). Só lê e
 * decide — não grava nada. Sob sessão (ADR-0004).
 */
export async function gerarPreviaImport(
  formData: FormData,
): Promise<PreviaResult> {
  await requireSession();

  const arquivo = formData.get("arquivo");
  if (!(arquivo instanceof File) || arquivo.size === 0) {
    return {
      ok: false,
      erro: "Escolha um arquivo .xlsx da planilha de controle.",
    };
  }
  // a planilha é lida inteira em memória; limita para não estourar o servidor.
  if (arquivo.size > 20 * 1024 * 1024) {
    return { ok: false, erro: "Arquivo grande demais (máx. 20 MB)." };
  }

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
