import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import { sanitizeSheetName, tablesToXlsx } from "./xlsx";

describe("tablesToXlsx", () => {
  it("gera um workbook com uma aba por tabela e devolve os valores crus", () => {
    const buf = tablesToXlsx([
      { nome: "obreiros", linhas: [{ placet: 1234, nome: "Alexandre" }] },
      {
        nome: "contas",
        linhas: [{ nome: "Banco do Brasil", saldoAbertura: 1287761 }],
      },
    ]);

    const wb = XLSX.read(buf, { type: "buffer" });
    expect(wb.SheetNames).toEqual(["obreiros", "contas"]);

    expect(XLSX.utils.sheet_to_json(wb.Sheets.obreiros)).toEqual([
      { placet: 1234, nome: "Alexandre" },
    ]);
    // centavos preservados como inteiro cru (ADR-0005) — sem virar reais
    expect(XLSX.utils.sheet_to_json(wb.Sheets.contas)[0]).toMatchObject({
      saldoAbertura: 1287761,
    });
  });

  it("não quebra com tabela vazia (aba fica sem linhas)", () => {
    const buf = tablesToXlsx([{ nome: "geracoes", linhas: [] }]);
    const wb = XLSX.read(buf, { type: "buffer" });
    expect(wb.SheetNames).toEqual(["geracoes"]);
    expect(XLSX.utils.sheet_to_json(wb.Sheets.geracoes)).toEqual([]);
  });

  it("desambigua nomes de aba repetidos", () => {
    const buf = tablesToXlsx([
      { nome: "x", linhas: [{ a: 1 }] },
      { nome: "x", linhas: [{ a: 2 }] },
    ]);
    const wb = XLSX.read(buf, { type: "buffer" });
    expect(wb.SheetNames).toEqual(["x", "x 2"]);
  });
});

describe("sanitizeSheetName", () => {
  it("troca caracteres proibidos pelo Excel por espaço", () => {
    expect(sanitizeSheetName("Plano/Contas")).toBe("Plano Contas");
    expect(sanitizeSheetName("a[b]c:d")).toBe("a b c d");
  });

  it("trunca em 31 caracteres (limite do Excel)", () => {
    expect(sanitizeSheetName("a".repeat(40))).toHaveLength(31);
  });

  it("usa um nome padrão quando fica vazio", () => {
    expect(sanitizeSheetName("   ")).toBe("Planilha");
  });
});
