import { describe, expect, it } from "vitest";
import {
  formatBRL,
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
