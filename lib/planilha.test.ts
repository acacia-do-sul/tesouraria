import { describe, expect, it } from "vitest";
import {
  brParaIso,
  codPlano,
  fingerprintMov,
  isMarcadorMov,
  normalizarTexto,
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
