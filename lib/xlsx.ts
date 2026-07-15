import * as XLSX from "xlsx";

/**
 * Helper compartilhado de exportação para `.xlsx` (SheetJS). Nasce no ticket 06
 * (Backup Completo) e é reusado pelo Relatório do Mês (07) e pelo export
 * contextual (11). Puro: recebe abas já montadas e devolve o arquivo em buffer;
 * não sabe de negócio nem de banco.
 */
export type SheetInput = {
  /** Nome da aba (será saneado para as regras do Excel). */
  nome: string;
  /** Linhas da aba; as chaves do 1º objeto viram o cabeçalho. */
  linhas: Record<string, unknown>[];
};

// Excel proíbe : \ / ? * [ ] no nome da aba e limita a 31 caracteres.
const CARACTERES_PROIBIDOS = /[:\\/?*[\]]/g;

/** Sanea um nome de aba para as regras do Excel (troca proibidos, trunca, nunca vazio). */
export function sanitizeSheetName(nome: string): string {
  const limpo = nome
    .replace(CARACTERES_PROIBIDOS, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 31);
  return limpo === "" ? "Planilha" : limpo;
}

/** Monta um workbook `.xlsx` com uma aba por entrada e o devolve em buffer. */
export function tablesToXlsx(sheets: SheetInput[]): Buffer {
  const wb = XLSX.utils.book_new();
  const usados = new Set<string>();

  for (const { nome, linhas } of sheets) {
    let nomeAba = sanitizeSheetName(nome);
    if (usados.has(nomeAba)) {
      const base = nomeAba.slice(0, 28);
      let i = 2;
      while (usados.has(`${base} ${i}`)) i++;
      nomeAba = `${base} ${i}`;
    }
    usados.add(nomeAba);
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(linhas), nomeAba);
  }

  return XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
}
