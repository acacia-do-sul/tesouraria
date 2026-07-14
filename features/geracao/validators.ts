import { z } from "zod";

/** Competência `AAAA-MM` (ADR-0006). */
export const competenciaSchema = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Competência inválida");

export const gerarSchema = z.object({
  competencia: competenciaSchema,
});
export type GerarInput = z.infer<typeof gerarSchema>;

/** Edição da grade de preços: componentes em centavos inteiros ≥ 0 (ADR-0005). */
const centavos = z.number().int().min(0, "Valor inválido");

export const precoSchema = z.object({
  loja: centavos,
  agape: centavos,
  festa: centavos,
});
export type PrecoInput = z.infer<typeof precoSchema>;
