import { Button } from "@/components/ui/button";
import { logout } from "@/features/auth/actions";
import { requireSession } from "@/features/auth/guard";

/**
 * Layout das rotas protegidas. A guarda roda no servidor (requireSession),
 * não só no middleware (CVE-2025-29927). O shell definitivo (sidebar) entra no
 * ticket 04; por ora, uma topbar mínima com Sair.
 */
export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { email } = await requireSession();

  return (
    <div className="flex flex-1 flex-col">
      <header className="flex items-center justify-between border-b px-6 py-3">
        <div className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
          Acácia do Sul
        </div>
        <div className="flex items-center gap-3 text-sm">
          <span className="text-muted-foreground">{email}</span>
          <form action={logout}>
            <Button type="submit" variant="ghost" size="sm">
              Sair
            </Button>
          </form>
        </div>
      </header>
      <main className="flex flex-1 flex-col">{children}</main>
    </div>
  );
}
