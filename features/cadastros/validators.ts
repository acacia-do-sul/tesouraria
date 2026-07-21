import { z } from "zod";

/** Schemas dos cadastros — revalidados na server action (ADR-0004). Money em centavos. */

export const planoSchema = z.object({
  cod: z.string().trim().min(1, "Informe o código"),
  nome: z.string().trim().min(1, "Informe o nome"),
  tipo: z.enum(["Receita", "Despesa", "Transferência"]),
});

export const centroSchema = z.object({
  nome: z.string().trim().min(1, "Informe o nome"),
  descricao: z.string().trim().optional().nullable(),
});

export const contaSchema = z.object({
  nome: z.string().trim().min(1, "Informe o nome"),
  tipo: z.string().trim().min(1, "Informe o tipo"),
  saldoAbertura: z.number().int("Valor inválido"),
});

export type PlanoInput = z.infer<typeof planoSchema>;
export type CentroInput = z.infer<typeof centroSchema>;
export type ContaInput = z.infer<typeof contaSchema>;
