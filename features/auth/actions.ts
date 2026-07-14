"use server";

import { redirect } from "next/navigation";
import { env } from "@/env";
import { verifySenha } from "./password";
import { getSession } from "./session";
import { loginSchema } from "./validators";

export type LoginState = { error?: string };

const ERRO_GENERICO = "E-mail ou senha incorretos";

/** Login do usuário único (tesoureiro). Erro genérico (não revela qual campo). */
export async function login(
  _prev: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    senha: formData.get("senha"),
  });
  if (!parsed.success) return { error: ERRO_GENERICO };

  const emailOk =
    parsed.data.email.toLowerCase() === env.TESOUREIRO_EMAIL.toLowerCase();
  const senhaOk = await verifySenha(
    parsed.data.senha,
    env.TESOUREIRO_SENHA_HASH,
  );
  // avalia ambos antes de decidir (não vaza qual falhou pelo tempo/fluxo)
  if (!emailOk || !senhaOk) return { error: ERRO_GENERICO };

  const session = await getSession();
  session.authenticated = true;
  session.email = parsed.data.email;
  await session.save();

  redirect("/");
}

/** Encerra a sessão e volta ao login. */
export async function logout(): Promise<void> {
  const session = await getSession();
  session.destroy();
  redirect("/login");
}
