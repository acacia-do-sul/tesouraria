import { notFound } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Bars, Donut, Sparkline } from "@/components/ui/charts";
import { Money } from "@/components/ui/money";
import { StatusChip } from "@/components/ui/status-chip";
import { KitInteractive } from "./_components/kit-interactive";

/** Kitchen-sink dos primitivos globais. Só em desenvolvimento (ticket 01). */
export default function KitPage() {
  if (process.env.NODE_ENV === "production") notFound();

  return (
    <main className="mx-auto max-w-4xl space-y-10 p-8">
      <header>
        <div className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
          Kit — dev
        </div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Componentes globais (Console)
        </h1>
      </header>

      <Section title="Money (centavos → R$ X,00)">
        <div className="flex flex-wrap items-center gap-4">
          <Money centavos={17800} />
          <Money centavos={-9800} colorBySign />
          <Money centavos={35600} colorBySign />
          <Money centavos={0} colorBySign />
        </div>
      </Section>

      <Section title="StatusChip (eixo semântico)">
        <div className="flex flex-wrap gap-2">
          <StatusChip variant="deve">Deve</StatusChip>
          <StatusChip variant="credito">Crédito</StatusChip>
          <StatusChip variant="em-dia">Em dia</StatusChip>
          <StatusChip variant="entrada">Entrada</StatusChip>
          <StatusChip variant="saida">Saída</StatusChip>
          <StatusChip variant="aviso">Aviso</StatusChip>
          <StatusChip variant="info">Info</StatusChip>
        </div>
      </Section>

      <Section title="Botões (acento petróleo)">
        <div className="flex flex-wrap gap-2">
          <Button>Primário</Button>
          <Button variant="secondary">Secundário</Button>
          <Button variant="outline">Contorno</Button>
          <Button variant="destructive">Destrutivo</Button>
          <Button variant="ghost">Fantasma</Button>
        </div>
      </Section>

      <Section title="Gráficos (escala uniforme)">
        <div className="flex flex-wrap items-end gap-8">
          <Donut
            data={[
              { label: "Remido", value: 30 },
              { label: "Não remido", value: 22 },
              { label: "Diferenciado", value: 12 },
              { label: "Isento", value: 6 },
            ]}
          />
          <div className="w-80">
            <Bars
              data={[
                { label: "mar", value: 4200 },
                { label: "abr", value: -1800 },
                { label: "mai", value: 6100 },
                { label: "jun", value: 3300 },
                { label: "jul", value: -900 },
              ]}
            />
          </div>
          <Sparkline data={[3, 5, 4, 7, 6, 9, 8, 12]} />
        </div>
      </Section>

      <Section title="Interativos (MaskedInput, Modal, ConfirmDialog, Kebab)">
        <KitInteractive />
      </Section>
    </main>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-3">
      <h2 className="text-sm font-medium text-muted-foreground">{title}</h2>
      <div className="rounded-xl border bg-card p-6">{children}</div>
    </section>
  );
}
