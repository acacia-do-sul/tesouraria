import { z } from "zod";

/**
 * Schemas do razão (ticket 08) — revalidados na server action (ADR-0004).
 * Dinheiro em CENTAVOS inteiros (ADR-0005); datas ISO `AAAA-MM-DD` (ADR-0006).
 */

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida");

/** Novo lançamento inline. `valor` é a magnitude em centavos; o sinal vem de `tipo`. */
export const novaMovimentacaoSchema = z.object({
  data: isoDate,
  descricao: z.string().trim().min(1, "Informe a descrição"),
  contaId: z.number().int().positive("Selecione a conta"),
  planoId: z.number().int().positive().nullable().optional(),
  tipo: z.enum(["Entrada", "Saída"]),
  valor: z.number().int().positive("Informe o valor"),
  /** Atribuição já na criação (opcional; desacoplada por padrão). */
  obreiroId: z.number().int().positive().nullable().optional(),
  fornecedor: z.boolean().optional(),
});
export type NovaMovimentacaoInput = z.infer<typeof novaMovimentacaoSchema>;

/**
 * Edição inline de um lançamento existente (só os campos financeiros do razão —
 * data, descrição, conta, plano, tipo, valor). A atribuição/rateio continua
 * sendo mexida pelos seus próprios fluxos; a action reconcilia o que a mudança
 * de valor/tipo/data implica nas atribuições já existentes.
 */
export const editarMovimentacaoSchema = z.object({
  data: isoDate,
  descricao: z.string().trim().min(1, "Informe a descrição"),
  contaId: z.number().int().positive("Selecione a conta"),
  planoId: z.number().int().positive().nullable().optional(),
  tipo: z.enum(["Entrada", "Saída"]),
  valor: z.number().int().positive("Informe o valor"),
});
export type EditarMovimentacaoInput = z.infer<typeof editarMovimentacaoSchema>;

/** Rateio: 1+ fatias (obreiro + valor em centavos). Soma validada na action. */
export const rateioSchema = z.object({
  fatias: z
    .array(
      z.object({
        obreiroId: z.number().int().positive("Selecione o obreiro"),
        valor: z.number().int().positive("Valor inválido"),
      }),
    )
    .min(1, "Adicione ao menos um obreiro com valor"),
});
export type RateioInput = z.infer<typeof rateioSchema>;
