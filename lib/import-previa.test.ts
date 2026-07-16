import { describe, expect, it } from "vitest";
import { montarPrevia, type SnapshotBanco } from "./import-previa";
import {
  type CadastrosParsed,
  fingerprintMov,
  type MovParsed,
} from "./planilha";

function mov(over: Partial<MovParsed>): MovParsed {
  return {
    data: "2026-07-04",
    tipo: "Entrada",
    valor: 27600,
    descricao: "Pix recebido",
    conta: "Banco do Brasil",
    plano: "Contribuição Mensal",
    planoCod: "1.001",
    competencia: "07/2026",
    pagador: null,
    marcador: false,
    ...over,
  };
}

const semCadastros: CadastrosParsed = {
  centros: [],
  contas: [],
  planos: [],
  obreiros: [],
};
const bancoVazio: SnapshotBanco = {
  fingerprints: [],
  centros: [],
  contas: [],
  planos: [],
  obreiros: [],
};

describe("montarPrevia — dedup por impressão digital", () => {
  it("com contagem: 3 iguais na planilha, 2 no banco → 1 nova, 2 puladas", () => {
    const m = mov({});
    const fp = fingerprintMov(m);
    const previa = montarPrevia([m, mov({}), mov({})], semCadastros, {
      ...bancoVazio,
      fingerprints: [fp, fp],
    });
    const status = previa.movimentacoes.map((x) => x.status);
    expect(status.filter((s) => s === "pular")).toHaveLength(2);
    expect(status.filter((s) => s === "novo")).toHaveLength(1);
    expect(previa.contadores.duplicadas).toBe(2);
    expect(previa.contadores.novos).toBe(1);
  });

  it("dois pagamentos idênticos no mesmo dia, mas descrição diferente, são ambos novos", () => {
    const a = mov({ descricao: "Pix Alexandre" });
    const b = mov({ descricao: "Pix João" });
    const previa = montarPrevia([a, b], semCadastros, bancoVazio);
    expect(previa.movimentacoes.every((x) => x.status === "novo")).toBe(true);
  });

  it("marcador vira 'filtrado' e não é deduplicado", () => {
    const previa = montarPrevia(
      [mov({ marcador: true, valor: 0, descricao: "Saldo Anterior" })],
      semCadastros,
      bancoVazio,
    );
    expect(previa.movimentacoes[0].status).toBe("filtrado");
    expect(previa.contadores.filtrados).toBe(1);
  });
});

describe("montarPrevia — cadastros criar-se-faltar", () => {
  it("cria obreiro/plano/conta/centro ausentes por chave natural", () => {
    const cad: CadastrosParsed = {
      centros: ["Eventos"],
      contas: ["Sicoob"],
      planos: [{ cod: "1.009", nome: "Doação", tipo: "Receita" }],
      obreiros: [{ placet: 9999, nome: "Carlos Novato", codRelacionamento: 1 }],
    };
    const previa = montarPrevia([], cad, bancoVazio);
    const criar = previa.cadastros.filter((c) => c.status === "criar");
    expect(criar).toHaveLength(4);
    expect(previa.contadores.cadastros).toBe(4);
  });

  it("cadastro que já existe com divergência = 'app-vence' (não altera)", () => {
    const cad: CadastrosParsed = {
      ...semCadastros,
      obreiros: [
        { placet: 1234, nome: "Alexandre B. dos Santos", codRelacionamento: 1 },
      ],
    };
    const previa = montarPrevia([], cad, {
      ...bancoVazio,
      obreiros: [{ placet: 1234, nome: "Alexandre Bernardes" }],
    });
    expect(previa.cadastros[0].status).toBe("app-vence");
    expect(previa.contadores.cadastros).toBe(0);
    expect(previa.contadores.avisos).toBe(1);
  });

  it("cadastro idêntico já existente não aparece", () => {
    const cad: CadastrosParsed = {
      ...semCadastros,
      contas: ["Banco do Brasil"],
    };
    const previa = montarPrevia([], cad, {
      ...bancoVazio,
      contas: ["Banco do Brasil"],
    });
    expect(previa.cadastros).toHaveLength(0);
  });
});

describe("montarPrevia — atribuição só em lançamento novo", () => {
  const snapComObreiro: SnapshotBanco = {
    ...bancoVazio,
    obreiros: [{ placet: 1234, nome: "Alexandre Bernardes" }],
  };

  it("resolve o pagador por nome e marca a atribuição", () => {
    const previa = montarPrevia(
      [mov({ pagador: "Alexandre Bernardes" })],
      semCadastros,
      snapComObreiro,
    );
    expect(previa.movimentacoes[0].atribuicao).toBe(
      "Alexandre Bernardes · 1234",
    );
    expect(previa.movimentacoes[0].pagadorPlacet).toBe(1234);
    expect(previa.contadores.atribuidas).toBe(1);
  });

  it("pagador não resolvido → sem atribuição + aviso", () => {
    const previa = montarPrevia(
      [mov({ pagador: "Fulano Desconhecido" })],
      semCadastros,
      snapComObreiro,
    );
    expect(previa.movimentacoes[0].atribuicao).toBeNull();
    expect(previa.movimentacoes[0].aviso).toContain("não bate");
    expect(previa.contadores.avisos).toBe(1);
  });

  it("pagador é um obreiro que será criado → status 'novo_cad'", () => {
    const cad: CadastrosParsed = {
      ...semCadastros,
      obreiros: [{ placet: 9999, nome: "Carlos Novato", codRelacionamento: 1 }],
    };
    const previa = montarPrevia([mov({ pagador: "9999" })], cad, bancoVazio);
    expect(previa.movimentacoes[0].status).toBe("novo_cad");
    expect(previa.movimentacoes[0].atribuicao).toBe("Carlos Novato · 9999");
  });

  it("lançamento duplicado não é atribuído (pagador ignorado)", () => {
    const m = mov({ pagador: "Alexandre Bernardes" });
    const previa = montarPrevia([m], semCadastros, {
      ...snapComObreiro,
      fingerprints: [fingerprintMov(m)],
    });
    expect(previa.movimentacoes[0].status).toBe("pular");
    expect(previa.movimentacoes[0].atribuicao).toBeNull();
    expect(previa.contadores.atribuidas).toBe(0);
  });
});
