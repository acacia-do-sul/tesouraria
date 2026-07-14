import "server-only";
import { redirect } from "next/navigation";
import { getSession } from "./session";

/**
 * Guarda de rota: exige sessão autenticada. Chamado no layout protegido
 * (Server Component) — a validação acontece no servidor, NÃO só no middleware
 * (CVE-2025-29927, ADR-0004). Redireciona pro login se não autenticado.
 */
export async function requireSession(): Promise<{ email?: string }> {
  const session = await getSession();
  if (!session.authenticated) redirect("/login");
  return { email: session.email };
}
