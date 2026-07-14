import { AppShell } from "@/components/ui/app-shell";
import { requireSession } from "@/features/auth/guard";

/**
 * Layout das rotas protegidas. A guarda roda no servidor (requireSession),
 * não só no middleware (CVE-2025-29927). Envolve tudo no AppShell (ticket 04).
 */
export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { email } = await requireSession();

  return <AppShell email={email}>{children}</AppShell>;
}
