import { z } from "zod";

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida")
  .nullable()
  .optional();

const grau = z
  .enum(["Aprendiz", "Companheiro", "Mestre"])
  .nullable()
  .optional();

export const novoObreiroSchema = z.object({
  placet: z.number().int().positive("PLACET inválido"),
  nome: z.string().trim().min(1, "Informe o nome"),
  relacionamentoId: z.number().int().positive("Selecione o relacionamento"),
  grau,
  contato: z.string().trim().optional().nullable(),
  nascimento: isoDate,
  ingresso: isoDate,
});
export type NovoObreiroInput = z.infer<typeof novoObreiroSchema>;

/** Edição da identidade (nome + PLACET) via modal no cabeçalho da ficha. */
export const editarObreiroSchema = z.object({
  nome: z.string().trim().min(1, "Informe o nome"),
  placet: z.number().int().positive("PLACET inválido"),
});
export type EditarObreiroInput = z.infer<typeof editarObreiroSchema>;

/** Campos editáveis in-place (relacionamento NÃO — é agendamento). */
export const CAMPOS_EDITAVEIS = [
  "grau",
  "status",
  "contato",
  "nascimento",
  "ingresso",
] as const;
export type CampoEditavel = (typeof CAMPOS_EDITAVEIS)[number];

export const pagamentoSchema = z
  .object({
    modo: z.enum(["vincular", "especie"]),
    valor: z.number().int().positive("Valor inválido"),
    data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida"),
    movimentacaoId: z.number().int().positive().optional(),
    contaId: z.number().int().positive().optional(),
  })
  .refine((v) => v.modo !== "vincular" || v.movimentacaoId, {
    message: "Selecione a entrada bancária",
    path: ["movimentacaoId"],
  })
  .refine((v) => v.modo !== "especie" || v.contaId, {
    message: "Selecione a conta",
    path: ["contaId"],
  });
export type PagamentoInput = z.infer<typeof pagamentoSchema>;

export const ajusteSchema = z.object({
  valor: z
    .number()
    .int()
    .refine((v) => v !== 0, "Valor não pode ser zero"),
  motivo: z.string().trim().min(1, "Motivo é obrigatório"),
  data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida"),
});
export type AjusteInput = z.infer<typeof ajusteSchema>;

export const agendamentoSchema = z
  .object({
    tipo: z.enum(["trocar", "inativar"]),
    novoRelacionamentoId: z.number().int().positive().optional(),
    efetivoEm: z
      .string()
      .regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Competência inválida"),
  })
  .refine((v) => v.tipo !== "trocar" || v.novoRelacionamentoId, {
    message: "Selecione o novo relacionamento",
    path: ["novoRelacionamentoId"],
  });
export type AgendamentoInput = z.infer<typeof agendamentoSchema>;
