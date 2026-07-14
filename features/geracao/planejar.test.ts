import { describe, expect, it } from "vitest";
import {
  type AgendamentoParaGeracao,
  componentesCongelados,
  type ObreiroParaGeracao,
  planejarGeracao,
  type RelacionamentoPreco,
} from "./planejar";

// Tabela de preços real (spec §5), em centavos.
const RELS: RelacionamentoPreco[] = [
  { id: 1, loja: 6500, agape: 8000, festa: 3300 }, // Remido com Ágape → 17800
  { id: 4, loja: 24300, agape: 0, festa: 3300 }, // Não remido sem Ágape → 27600
  { id: 5, loja: 11700, agape: 0, festa: 0 }, // Valor diferenciado 1 → 11700
  { id: 7, loja: 0, agape: 0, festa: 0 }, // Isento → 0
];

const semAgendamentos: AgendamentoParaGeracao[] = [];
const semMensalidade = new Set<number>();

function ativo(id: number, relacionamentoId: number): ObreiroParaGeracao {
  return { id, status: "Ativo", relacionamentoId };
}

describe("componentesCongelados", () => {
  it("soma os três componentes no valor", () => {
    const c = componentesCongelados(RELS[0]);
    expect(c).toMatchObject({
      loja: 6500,
      agape: 8000,
      festa: 3300,
      valor: 17800,
    });
  });

  it("ISENTO gera mensalidade zerada", () => {
    expect(componentesCongelados(RELS[3]).valor).toBe(0);
  });

  it("Valor diferenciado não paga Festa (§5)", () => {
    expect(componentesCongelados(RELS[2])).toMatchObject({
      festa: 0,
      valor: 11700,
    });
  });
});

describe("planejarGeracao — quais obreiros geram", () => {
  it("gera 1 mensalidade por obreiro ativo, com componentes congelados", () => {
    const plano = planejarGeracao({
      competencia: "2026-07",
      obreiros: [ativo(10, 1), ativo(11, 4)],
      agendamentos: semAgendamentos,
      relacionamentos: RELS,
      obreirosComMensalidade: semMensalidade,
    });
    expect(plano.nObreiros).toBe(2);
    expect(plano.total).toBe(17800 + 27600);
    expect(plano.mensalidades).toEqual([
      { obreiroId: 10, loja: 6500, agape: 8000, festa: 3300, valor: 17800 },
      { obreiroId: 11, loja: 24300, agape: 0, festa: 3300, valor: 27600 },
    ]);
  });

  it("ISENTO ativo gera mensalidade zerada (não é pulado)", () => {
    const plano = planejarGeracao({
      competencia: "2026-07",
      obreiros: [ativo(20, 7)],
      agendamentos: semAgendamentos,
      relacionamentos: RELS,
      obreirosComMensalidade: semMensalidade,
    });
    expect(plano.mensalidades).toEqual([
      { obreiroId: 20, loja: 0, agape: 0, festa: 0, valor: 0 },
    ]);
    expect(plano.total).toBe(0);
  });

  it("obreiro Inativo não gera", () => {
    const plano = planejarGeracao({
      competencia: "2026-07",
      obreiros: [{ id: 30, status: "Inativo", relacionamentoId: 1 }],
      agendamentos: semAgendamentos,
      relacionamentos: RELS,
      obreirosComMensalidade: semMensalidade,
    });
    expect(plano.nObreiros).toBe(0);
  });
});

describe("planejarGeracao — idempotência por obreiro", () => {
  it("não duplica: obreiro que já tem mensalidade em C é pulado", () => {
    const plano = planejarGeracao({
      competencia: "2026-07",
      obreiros: [ativo(10, 1), ativo(11, 4)],
      agendamentos: semAgendamentos,
      relacionamentos: RELS,
      obreirosComMensalidade: new Set([10]),
    });
    expect(plano.nObreiros).toBe(1);
    expect(plano.mensalidades.map((m) => m.obreiroId)).toEqual([11]);
  });

  it("segunda passada (todos já com mensalidade) não gera nada", () => {
    const plano = planejarGeracao({
      competencia: "2026-07",
      obreiros: [ativo(10, 1), ativo(11, 4)],
      agendamentos: semAgendamentos,
      relacionamentos: RELS,
      obreirosComMensalidade: new Set([10, 11]),
    });
    expect(plano.nObreiros).toBe(0);
    expect(plano.total).toBe(0);
    expect(plano.promocoes).toEqual([]);
  });
});

describe("planejarGeracao — promoção de agendamentos", () => {
  it("troca: usa o NOVO relacionamento congelado e registra a promoção", () => {
    const plano = planejarGeracao({
      competencia: "2026-07",
      obreiros: [ativo(10, 4)], // hoje Não remido sem Ágape (27600)
      agendamentos: [
        {
          id: 100,
          obreiroId: 10,
          tipo: "trocar",
          novoRelacionamentoId: 1, // vira Remido com Ágape (17800)
          efetivoEm: "2026-07",
          aplicado: false,
        },
      ],
      relacionamentos: RELS,
      obreirosComMensalidade: semMensalidade,
    });
    expect(plano.mensalidades[0].valor).toBe(17800);
    expect(plano.promocoes).toEqual([
      {
        agendamentoId: 100,
        obreiroId: 10,
        tipo: "trocar",
        novoRelacionamentoId: 1,
      },
    ]);
  });

  it("inativar efetivo ≤ C: promove e NÃO gera mensalidade", () => {
    const plano = planejarGeracao({
      competencia: "2026-07",
      obreiros: [ativo(10, 1)],
      agendamentos: [
        {
          id: 100,
          obreiroId: 10,
          tipo: "inativar",
          novoRelacionamentoId: null,
          efetivoEm: "2026-07",
          aplicado: false,
        },
      ],
      relacionamentos: RELS,
      obreirosComMensalidade: semMensalidade,
    });
    expect(plano.nObreiros).toBe(0);
    expect(plano.promocoes).toHaveLength(1);
    expect(plano.promocoes[0].tipo).toBe("inativar");
  });

  it("agendamento futuro (efetivo_em > C) não entra", () => {
    const plano = planejarGeracao({
      competencia: "2026-07",
      obreiros: [ativo(10, 4)],
      agendamentos: [
        {
          id: 100,
          obreiroId: 10,
          tipo: "trocar",
          novoRelacionamentoId: 1,
          efetivoEm: "2026-08",
          aplicado: false,
        },
      ],
      relacionamentos: RELS,
      obreirosComMensalidade: semMensalidade,
    });
    expect(plano.promocoes).toEqual([]);
    expect(plano.mensalidades[0].valor).toBe(27600); // relacionamento atual
  });

  it("agendamento já aplicado não é promovido de novo", () => {
    const plano = planejarGeracao({
      competencia: "2026-07",
      obreiros: [ativo(10, 1)],
      agendamentos: [
        {
          id: 100,
          obreiroId: 10,
          tipo: "inativar",
          novoRelacionamentoId: null,
          efetivoEm: "2026-06",
          aplicado: true,
        },
      ],
      relacionamentos: RELS,
      obreirosComMensalidade: semMensalidade,
    });
    expect(plano.promocoes).toEqual([]);
  });
});
