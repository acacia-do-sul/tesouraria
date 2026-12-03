import { describe, expect, it } from "vitest";
import { diffCampos } from "./diff";

describe("diffCampos", () => {
  it("devolve só os campos que mudaram", () => {
    expect(
      diffCampos(
        { loja: 28353, agape: 3100, festa: 3300 },
        { loja: 24300, agape: 4100, festa: 3300 },
      ),
    ).toEqual({
      antes: { loja: 28353, agape: 3100 },
      depois: { loja: 24300, agape: 4100 },
    });
  });

  it("retorna null quando nada mudou", () => {
    expect(diffCampos({ nome: "A", x: 1 }, { nome: "A" })).toBeNull();
  });

  it("ignora campos ausentes em depois (update parcial)", () => {
    expect(diffCampos({ nome: "A", placet: 1 }, { placet: 2 })).toEqual({
      antes: { placet: 1 },
      depois: { placet: 2 },
    });
  });

  it("trata undefined e null como iguais e normaliza para null", () => {
    expect(diffCampos({ contato: null }, { contato: undefined })).toBeNull();
    expect(diffCampos({}, { contato: "x" })).toEqual({
      antes: { contato: null },
      depois: { contato: "x" },
    });
  });
});
