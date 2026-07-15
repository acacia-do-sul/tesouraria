import { describe, expect, it } from "vitest";
import {
  formatBRL,
  formatCentavosParaInput,
  parseBRLToCentavos,
  rateioIgual,
  reaisToCentavos,
} from "./money";

describe("money", () => {
  it("formata centavos em BRL", () => {
    expect(formatBRL(17800)).toBe("R$ 178,00");
    expect(formatBRL(0)).toBe("R$ 0,00");
    expect(formatBRL(123456)).toBe("R$ 1.234,56");
  });

  it("converte reais para centavos sem erro de float", () => {
    expect(reaisToCentavos(178)).toBe(17800);
    expect(reaisToCentavos(0.1 + 0.2)).toBe(30); // 0.30000000004 → 30
  });

  it("faz parse de strings pt-BR para centavos", () => {
    expect(parseBRLToCentavos("R$ 65,00")).toBe(6500);
    expect(parseBRLToCentavos("1.234,56")).toBe(123456);
    expect(parseBRLToCentavos("65")).toBe(6500);
    expect(parseBRLToCentavos("")).toBeNull();
    expect(parseBRLToCentavos("abc")).toBeNull();
  });

  it("semeia input a partir de centavos (sem R$) no formato da máscara", () => {
    expect(formatCentavosParaInput(6500)).toBe("65,00");
    expect(formatCentavosParaInput(0)).toBe("0,00");
    expect(formatCentavosParaInput(123456)).toBe("1.234,56");
  });

  it("round-trip semear→parsear é identidade (regressão do bug ×100 na grade de preços)", () => {
    for (const centavos of [0, 6500, 8000, 24300, 123456, 1_287_761]) {
      expect(parseBRLToCentavos(formatCentavosParaInput(centavos))).toBe(
        centavos,
      );
    }
  });

  describe("rateioIgual", () => {
    it("divide exato quando não há sobra", () => {
      expect(rateioIgual(30000, 3)).toEqual([10000, 10000, 10000]);
    });

    it("distribui centavos de sobra nas primeiras fatias", () => {
      expect(rateioIgual(10000, 3)).toEqual([3334, 3333, 3333]);
    });

    it("a soma das fatias é sempre o total (nunca cria nem some centavo)", () => {
      for (const [total, n] of [
        [10000, 3],
        [17801, 7],
        [1, 4],
        [999_999, 13],
      ] as const) {
        const fatias = rateioIgual(total, n);
        expect(fatias).toHaveLength(n);
        expect(fatias.reduce((a, b) => a + b, 0)).toBe(total);
      }
    });
  });
});
