import { describe, expect, it } from "vitest";
import { calcularSaldo, type FontesLedger, montarExtrato } from "./ledger";

const vazio: FontesLedger = { mensalidades: [], pagamentos: [], ajustes: [] };

describe("calcularSaldo", () => {
  it("é 0 sem lançamentos", () => {
    expect(calcularSaldo(vazio)).toBe(0);
  });

  it("mensalidade sem pagamento = deve (negativo)", () => {
    expect(
      calcularSaldo({
        ...vazio,
        mensalidades: [{ data: "2026-07-01", valor: 17800 }],
      }),
    ).toBe(-17800);
  });

  it("pagamento abate a dívida", () => {
    const saldo = calcularSaldo({
      mensalidades: [{ data: "2026-07-01", valor: 17800 }],
      pagamentos: [{ data: "2026-07-10", valor: 17800 }],
      ajustes: [],
    });
    expect(saldo).toBe(0);
  });

  it("overpay vira crédito (positivo)", () => {
    const saldo = calcularSaldo({
      mensalidades: [{ data: "2026-07-01", valor: 10000 }],
      pagamentos: [{ data: "2026-07-10", valor: 15000 }],
      ajustes: [],
    });
    expect(saldo).toBe(5000);
  });

  it("saldo de abertura (ajuste negativo) soma como dívida herdada", () => {
    const saldo = calcularSaldo({
      mensalidades: [],
      pagamentos: [],
      ajustes: [{ data: "2026-06-30", valor: -9800 }],
    });
    expect(saldo).toBe(-9800);
  });

  it("corrente único: soma tudo sem casar competência", () => {
    const saldo = calcularSaldo({
      mensalidades: [
        { data: "2026-07-01", valor: 17800 },
        { data: "2026-08-01", valor: 17800 },
      ],
      pagamentos: [{ data: "2026-07-15", valor: 20000 }],
      ajustes: [{ data: "2026-06-30", valor: -5000 }],
    });
    // 20000 - 5000 - 35600
    expect(saldo).toBe(-20600);
  });

  describe("ateData (Data de Apuração)", () => {
    const fontes: FontesLedger = {
      mensalidades: [
        { data: "2026-07-01", valor: 17800 }, // competência 07
        { data: "2026-08-01", valor: 17800 }, // competência 08
      ],
      pagamentos: [{ data: "2026-07-15", valor: 20000 }],
      ajustes: [{ data: "2026-06-30", valor: -5000 }], // saldo de abertura
    };

    it("sem ateData é o saldo ao vivo (idêntico ao corrente único)", () => {
      expect(calcularSaldo(fontes)).toBe(calcularSaldo(fontes, {}));
      expect(calcularSaldo(fontes)).toBe(-20600);
    });

    it("apura no meio de julho: exclui a mensalidade de agosto", () => {
      // abertura -5000 + pagamento 20000 - mensalidade julho 17800 = -2800
      expect(calcularSaldo(fontes, { ateData: "2026-07-15" })).toBe(-2800);
    });

    it("apura em 30/06: só a abertura entra (congelamento ≤06/2026)", () => {
      expect(calcularSaldo(fontes, { ateData: "2026-06-30" })).toBe(-5000);
    });

    it("é inclusivo na data exata do lançamento", () => {
      // em 01/07 a mensalidade de julho já conta (abertura -5000 - 17800)
      expect(calcularSaldo(fontes, { ateData: "2026-07-01" })).toBe(-22800);
      // um dia antes, não
      expect(calcularSaldo(fontes, { ateData: "2026-06-30" })).toBe(-5000);
    });
  });
});

describe("montarExtrato", () => {
  it("ordena por data e mantém saldo corrente coerente com calcularSaldo", () => {
    const f: FontesLedger = {
      mensalidades: [
        { data: "2026-07-01", valor: 17800 },
        { data: "2026-08-01", valor: 17800 },
      ],
      pagamentos: [{ data: "2026-07-15", valor: 20000 }],
      ajustes: [{ data: "2026-06-30", valor: -5000 }],
    };
    const extrato = montarExtrato(f);

    expect(extrato.map((l) => l.data)).toEqual([
      "2026-06-30",
      "2026-07-01",
      "2026-07-15",
      "2026-08-01",
    ]);
    // saldo corrente acumulado
    expect(extrato.map((l) => l.saldoCorrente)).toEqual([
      -5000, -22800, -2800, -20600,
    ]);
    // a última linha bate com o saldo total
    expect(extrato.at(-1)?.saldoCorrente).toBe(calcularSaldo(f));
  });

  it("no mesmo dia, mensalidade vem antes do pagamento e do ajuste", () => {
    const extrato = montarExtrato({
      mensalidades: [{ data: "2026-07-01", valor: 10000 }],
      pagamentos: [{ data: "2026-07-01", valor: 10000 }],
      ajustes: [{ data: "2026-07-01", valor: -1000 }],
    });
    expect(extrato.map((l) => l.tipo)).toEqual([
      "mensalidade",
      "pagamento",
      "ajuste",
    ]);
  });
});
