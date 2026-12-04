/**
 * Tipos e utilitários PUROS do import de extrato bancário (spec import-extrato).
 * O PDF vira uma lista de pedaços de texto com posição (`TextoPdf`); cada banco
 * tem um leitor que reconstrói as linhas e devolve um `ExtratoLido`.
 */

/** Um pedaço de texto do PDF com sua posição (origem embaixo à esquerda). */
export type TextoPdf = { pagina: number; x: number; y: number; texto: string };

export type Banco = "sicoob" | "bb";

/** Um lançamento lido do extrato. Valor em centavos, sinalizado (crédito +). */
export type LancamentoExtrato = {
  data: string; // AAAA-MM-DD
  valor: number;
  /** Histórico do banco (ex.: "PIX RECEB.OUTRA IF", "Pagamento Fatura de Água"). */
  historico: string;
  /** Quem pagou / recebeu, quando o extrato informa. */
  contraparte: string | null;
  /** Nº do documento, quando é um identificador de verdade. */
  documento: string | null;
  /** Mensagem livre do PIX (ex.: "conserto rechault"). */
  memo: string | null;
};

export type ExtratoLido = {
  banco: Banco;
  /** Identificação estável da conta (ex.: "SICOOB 3180-1/29.228-1"). */
  contaExtrato: string;
  periodo: { de: string; ate: string };
  saldoAnterior: number | null;
  saldoFinal: number | null;
  lancamentos: LancamentoExtrato[];
};

/** Uma linha visual do PDF: pedaços com o mesmo y, ordenados por x. */
export type LinhaPdf = {
  pagina: number;
  y: number;
  itens: TextoPdf[];
  texto: string;
};

/**
 * Agrupa os pedaços em linhas visuais (mesma página, y a até `tolerancia` pt),
 * na ordem de leitura: página crescente, de cima para baixo.
 */
export function agruparLinhas(itens: TextoPdf[], tolerancia = 1.5): LinhaPdf[] {
  const ordenados = itens
    .filter((i) => i.texto.trim() !== "")
    .sort((a, b) => a.pagina - b.pagina || b.y - a.y || a.x - b.x);
  const linhas: LinhaPdf[] = [];
  for (const it of ordenados) {
    const ultima = linhas.at(-1);
    if (
      ultima &&
      ultima.pagina === it.pagina &&
      Math.abs(ultima.y - it.y) <= tolerancia
    ) {
      ultima.itens.push(it);
    } else {
      linhas.push({ pagina: it.pagina, y: it.y, itens: [it], texto: "" });
    }
  }
  for (const l of linhas) {
    l.itens.sort((a, b) => a.x - b.x);
    l.texto = l.itens
      .map((i) => i.texto.trim())
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
  }
  return linhas;
}

/** "1.234,56" → 123456 (centavos). Lança erro se não for um valor. */
export function centavosBR(s: string): number {
  const limpo = s.trim();
  if (!/^\d{1,3}(\.\d{3})*,\d{2}$|^\d+,\d{2}$/.test(limpo)) {
    throw new Error(`Valor ilegível no extrato: "${s}"`);
  }
  return Number(limpo.replace(/\./g, "").replace(",", ""));
}

/** "03/12/2026" → "2026-12-03". */
export function dataBR(s: string): string {
  const [d, m, a] = s.split("/");
  return `${a}-${m}-${d}`;
}
