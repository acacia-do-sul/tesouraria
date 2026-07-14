import "server-only";
import { z } from "zod";

/**
 * Variáveis de ambiente validadas com zod no boot (ticket 01).
 * Falha com mensagem clara se faltar segredo, em vez de quebrar em runtime.
 * Só use segredos por aqui — nunca `process.env` cru. Server-only.
 */
const serverEnvSchema = z.object({
  DATABASE_URL: z.string().min(1, "DATABASE_URL é obrigatório (Neon)"),
  SESSION_SECRET: z
    .string()
    .min(32, "SESSION_SECRET precisa de ≥ 32 caracteres (iron-session)"),
  TESOUREIRO_EMAIL: z.string().email("TESOUREIRO_EMAIL inválido"),
  TESOUREIRO_SENHA_HASH: z
    .string()
    .min(1, "TESOUREIRO_SENHA_HASH é obrigatório (hash da senha)"),
});

const parsed = serverEnvSchema.safeParse(process.env);

if (!parsed.success) {
  const issues = parsed.error.issues
    .map((i) => `  • ${i.path.join(".")}: ${i.message}`)
    .join("\n");
  throw new Error(`Variáveis de ambiente inválidas:\n${issues}`);
}

export const env = parsed.data;
