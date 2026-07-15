import { describe, expect, it } from "vitest";
import {
  brDateToISO,
  compareCompetencia,
  formatCompetencia,
  formatCompetenciaLongo,
  isCompetencia,
  isDataISO,
  isoDateToBR,
  proximaCompetencia,
} from "./dates";

describe("competência", () => {
  it("valida o formato AAAA-MM", () => {
    expect(isCompetencia("2026-07")).toBe(true);
    expect(isCompetencia("2026-13")).toBe(false);
    expect(isCompetencia("2026-00")).toBe(false);
    expect(isCompetencia("07-2026")).toBe(false);
  });

  it("exibe em pt-BR sem tocar no armazenamento", () => {
    expect(formatCompetencia("2026-07")).toBe("07/2026");
    expect(formatCompetenciaLongo("2026-07")).toBe("julho/2026");
  });

  it("compara como texto = cronológico (o motivo de AAAA-MM)", () => {
    expect(compareCompetencia("2026-06", "2026-07")).toBeLessThan(0);
    expect(compareCompetencia("2027-01", "2026-12")).toBeGreaterThan(0);
    expect(compareCompetencia("2026-07", "2026-07")).toBe(0);
    // ordenação lexicográfica coincide com a cronológica
    const desordenada = ["2027-01", "2026-06", "2026-12", "2026-07"];
    expect([...desordenada].sort()).toEqual([
      "2026-06",
      "2026-07",
      "2026-12",
      "2027-01",
    ]);
  });

  it("avança a competência rolando o ano", () => {
    expect(proximaCompetencia("2026-07")).toBe("2026-08");
    expect(proximaCompetencia("2026-12")).toBe("2027-01");
  });
});

describe("datas civis", () => {
  it("converte dd/mm/aaaa para ISO", () => {
    expect(brDateToISO("30/06/2026")).toBe("2026-06-30");
    expect(brDateToISO("01/01/2026")).toBe("2026-01-01");
  });

  it("rejeita datas impossíveis", () => {
    expect(brDateToISO("31/02/2026")).toBeNull();
    expect(brDateToISO("00/01/2026")).toBeNull();
    expect(brDateToISO("1/1/2026")).toBeNull();
    expect(brDateToISO("30-06-2026")).toBeNull();
  });

  it("volta de ISO para dd/mm/aaaa", () => {
    expect(isoDateToBR("2026-06-30")).toBe("30/06/2026");
  });

  it("valida data ISO real (rejeita mês/dia impossíveis)", () => {
    expect(isDataISO("2026-07-15")).toBe(true);
    expect(isDataISO("2026-06-30")).toBe(true);
    expect(isDataISO("2026-13-45")).toBe(false);
    expect(isDataISO("2026-02-30")).toBe(false);
    expect(isDataISO("2026-7-5")).toBe(false);
    expect(isDataISO("15/07/2026")).toBe(false);
  });
});
