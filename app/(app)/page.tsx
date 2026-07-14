import Link from "next/link";
import { Button } from "@/components/ui/button";

/** Home após login (Dashboard). Placeholder até o ticket 10. */
export default function DashboardPage() {
  return (
    <div className="mx-auto w-full max-w-2xl p-8">
      <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Você está autenticado. O painel analítico entra no ticket 10; a
        navegação (sidebar) no ticket 04.
      </p>
      <div className="mt-6">
        <Button asChild variant="outline">
          <Link href="/kit">Ver o kit de componentes</Link>
        </Button>
      </div>
    </div>
  );
}
