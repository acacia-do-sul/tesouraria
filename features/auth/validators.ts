import { z } from "zod";

/** Schema do login, compartilhado cliente+servidor (revalidado na action). */
export const loginSchema = z.object({
  email: z.string().email("Informe um e-mail válido"),
  senha: z.string().min(1, "Informe a senha"),
});

export type LoginInput = z.infer<typeof loginSchema>;
