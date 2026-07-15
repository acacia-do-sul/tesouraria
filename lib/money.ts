/**
 * Dinheiro em centavos inteiros (ADR-0005).
 * O valor "cru" em todo o código é `number` de centavos. Reais só existem
 * na borda de exibição/entrada. Nunca use float para dinheiro.
 */

/** Formata centavos como `R$ 1.234,56` (pt-BR). */
export function formatBRL(centavos: number): string {
  return (centavos / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

/** Formata centavos de forma compacta para rótulos de gráfico. Ex.: 580000 → `R$ 5,8 mil`. */
export function formatBRLCompact(centavos: number): string {
  const reais = centavos / 100;
  const sign = reais < 0 ? "-" : "";
  const abs = Math.abs(reais);
  if (abs >= 1000) {
    return `${sign}R$ ${(abs / 1000).toLocaleString("pt-BR", {
      maximumFractionDigits: 1,
    })} mil`;
  }
  return `${sign}R$ ${abs.toLocaleString("pt-BR", { maximumFractionDigits: 0 })}`;
}

/** Converte reais (number) para centavos inteiros. Ex.: 178 → 17800. */
export function reaisToCentavos(reais: number): number {
  return Math.round(reais * 100);
}

/** Converte centavos para reais (number). Ex.: 17800 → 178. */
export function centavosToReais(centavos: number): number {
  return centavos / 100;
}

/**
 * Centavos → string pt-BR editável pela máscara `currency` (sem "R$").
 * Ex.: 6500 → "65,00". É o formato que `MaskedInput`/`parseBRLToCentavos`
 * esperam; use ao semear um input a partir de um valor já em centavos.
 */
export function formatCentavosParaInput(centavos: number): string {
  return (centavos / 100).toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/**
 * Faz o parse de uma string em pt-BR (`"1.234,56"`, `"R$ 65,00"`, `"65"`)
 * para centavos inteiros. Retorna null se não for número válido.
 */
export function parseBRLToCentavos(input: string): number | null {
  const cleaned = input
    .replace(/\s/g, "")
    .replace(/R\$/gi, "")
    .replace(/\./g, "")
    .replace(",", ".");
  if (cleaned === "" || !/^-?\d*\.?\d*$/.test(cleaned)) return null;
  const reais = Number(cleaned);
  if (Number.isNaN(reais)) return null;
  return Math.round(reais * 100);
}

/**
 * Rateia um total (centavos) em `n` fatias tão iguais quanto possível,
 * distribuindo os centavos de sobra de forma determinística (as primeiras
 * fatias recebem o centavo extra). A soma das fatias é sempre igual ao total.
 */
export function rateioIgual(totalCentavos: number, n: number): number[] {
  if (n <= 0) return [];
  const base = Math.floor(totalCentavos / n);
  const resto = totalCentavos - base * n;
  return Array.from({ length: n }, (_, i) => base + (i < resto ? 1 : 0));
}
