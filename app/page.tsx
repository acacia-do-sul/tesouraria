import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function Home() {
  return (
    <main className="flex flex-1 items-center justify-center p-8">
      <div className="w-full max-w-md rounded-xl border bg-card p-8 shadow-sm">
        <div className="mb-1 font-mono text-xs uppercase tracking-widest text-muted-foreground">
          Acácia do Sul
        </div>
        <h1 className="text-2xl font-semibold tracking-tight">Tesouraria</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Andaime pronto (ticket 01). As telas entram nos próximos tickets —
          login, dashboard, obreiros, movimentações, geração e cadastros.
        </p>
        <div className="mt-6 flex gap-2">
          <Button asChild>
            <Link href="/kit">Ver o kit de componentes</Link>
          </Button>
        </div>
      </div>
    </main>
  );
}
