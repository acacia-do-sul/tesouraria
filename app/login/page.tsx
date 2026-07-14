import { redirect } from "next/navigation";
import { getSession } from "@/features/auth/session";
import { LoginCard } from "./_components/login-card";

/** Tela dedicada de login, card centrado sobre o fundo escuro da identidade. */
export default async function LoginPage() {
  const session = await getSession();
  if (session.authenticated) redirect("/");

  return (
    <main className="flex flex-1 items-center justify-center bg-sidebar p-6">
      <LoginCard />
    </main>
  );
}
