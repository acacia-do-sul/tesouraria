import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import {
  brParaIso,
  centroNomePorPlanoCod,
  codPlano,
  fingerprintMov,
  isMarcadorMov,
  normalizarTexto,
  parseCadastros,
  parseMovimentacoes,
  reaisParaCentavos,
  serialParaIso,
} from "./planilha";

describe("primitivos da planilha", () => {
  it("cod do plano em 3 casas", () => {
    expect(codPlano(1.001)).toBe("1.001");
    expect(codPlano(2.01)).toBe("2.010");
    expect(codPlano(2.5)).toBe("2.500");
  });

  it("data br → ISO e serial Excel → ISO", () => {
    expect(brParaIso("04/05/2026")).toBe("2026-05-04");
    // âncoras conhecidas do serial Excel (base 1899-12-30, com o bug de 1900)
    expect(serialParaIso(2)).toBe("1900-01-01");
    expect(serialParaIso(44197)).toBe("2021-01-01");
  });

  it("reais → centavos sem erro de float", () => {
    expect(reaisParaCentavos(356)).toBe(35600);
    expect(reaisParaCentavos(0.1 + 0.2)).toBe(30);
  });
});

describe("isMarcadorMov", () => {
  it("marca linhas sem CPC, com #N/A, ou tipo em branco", () => {
    expect(isMarcadorMov({ CPC: null, "Tipo Lançamento": "Entrada" })).toBe(
      true,
    );
    expect(isMarcadorMov({ CPC: "#N/A", "Tipo Lançamento": "Entrada" })).toBe(
      true,
    );
    expect(isMarcadorMov({ CPC: 1.001, "Tipo Lançamento": "  " })).toBe(true);
    expect(isMarcadorMov({ CPC: 1.001, "Tipo Lançamento": "Entrada" })).toBe(
      false,
    );
  });
});

describe("fingerprintMov", () => {
  it("normaliza conta e descrição (case/espaço) e usa o valor sinalizado", () => {
    const a = fingerprintMov({
      data: "2026-07-04",
      valor: 27600,
      conta: "Banco do Brasil",
      descricao: "Pix  Recebido",
    });
    const b = fingerprintMov({
      data: "2026-07-04",
      valor: 27600,
      conta: "  banco do brasil ",
      descricao: "pix recebido",
    });
    expect(a).toBe(b);
  });

  it("difere quando o sinal (Entrada/Saída) difere", () => {
    const base = {
      data: "2026-07-04",
      conta: "Caixa",
      descricao: "x",
    };
    expect(fingerprintMov({ ...base, valor: 100 })).not.toBe(
      fingerprintMov({ ...base, valor: -100 }),
    );
  });

  it("normalizarTexto colapsa espaços e minúsculas", () => {
    expect(normalizarTexto("  Ábc   DEF ")).toBe("ábc def");
    expect(normalizarTexto(null)).toBe("");
  });
});

/** Monta um workbook mínimo em memória com as abas que o import lê. */
function wbSintetico() {
  const wb = XLSX.utils.book_new();
  const add = (nome: string, linhas: Record<string, unknown>[]) =>
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(linhas), nome);
  add("CentroDeCusto", [{ "CENTRO DE CUSTO": "Receita Ordinária", CCC: 10 }]);
  add("Plano de Contas", [
    {
      "Código da Conta": 1.001,
      "Nome da Conta": "Mensalidade",
      Tipo: "Receita",
      CCC: 10,
    },
  ]);
  add("ContaDeMovimentção", [{ Conta: "Banco do Brasil" }]);
  add("Cadastro de Obreiros", [
    {
      PLACET: 9999,
      "Nome do Obreiro": "Carlos Novato",
      "Cod relacionamento": 3,
    },
  ]);
  add("Movimentação Financeira", [
    {
      Data: "16/07/2026",
      "Tipo Lançamento": "Entrada",
      "Nome da Conta": "Banco do Brasil",
      "Plano de Contas": "Mensalidade",
      CPC: 1.001,
      Valor: 12.34,
      "Obreiro/Fornecedor": "9999",
      "Lançamento ": "Pix",
    },
  ]);
  return wb;
}

describe("parser para a gravação (ticket 09)", () => {
  it("parseMovimentacoes traz o cod do plano (CPC) e valor sinalizado", () => {
    const [m] = parseMovimentacoes(wbSintetico());
    expect(m.planoCod).toBe("1.001");
    expect(m.valor).toBe(1234);
    expect(m.marcador).toBe(false);
  });

  it("parseCadastros traz o cod de relacionamento do obreiro", () => {
    const cad = parseCadastros(wbSintetico());
    expect(cad.obreiros[0]).toMatchObject({
      placet: 9999,
      codRelacionamento: 3,
    });
  });

  it("centroNomePorPlanoCod deriva o centro via CCC do plano", () => {
    const mapa = centroNomePorPlanoCod(wbSintetico());
    expect(mapa.get("1.001")).toBe("Receita Ordinária");
  });
});
