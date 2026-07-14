import { describe, expect, it } from "vitest";
import { hashSenha, verifySenha } from "./password";

describe("password", () => {
  it("verifica a senha correta e rejeita a errada", async () => {
    const hash = await hashSenha("acacia123");
    expect(await verifySenha("acacia123", hash)).toBe(true);
    expect(await verifySenha("errada", hash)).toBe(false);
  });

  it("gera salt diferente a cada hash (hashes distintos p/ mesma senha)", async () => {
    const a = await hashSenha("mesma");
    const b = await hashSenha("mesma");
    expect(a).not.toBe(b);
    expect(await verifySenha("mesma", a)).toBe(true);
    expect(await verifySenha("mesma", b)).toBe(true);
  });

  it("rejeita formato inválido sem quebrar", async () => {
    expect(await verifySenha("x", "")).toBe(false);
    expect(await verifySenha("x", "semdoispontos")).toBe(false);
  });
});
