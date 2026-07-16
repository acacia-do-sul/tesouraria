import { listarLotes } from "@/features/dados/lotes";
import { competenciasDisponiveis } from "@/features/dados/relatorio";
import { hojeISO } from "@/lib/dates";
import { DadosTabs } from "./_components/dados-tabs";
import { ExportSection } from "./_components/export-section";

/**
 * Tela "Dados" (variante B do protótipo): abas **Exportar | Importar**. Exportar
 * = Backup Completo (06) + Relatório do Mês (07); Importar = assistente de import
 * recorrente com lote reversível (08–10).
 */
export default async function DadosPage() {
  const [competencias, lotes] = await Promise.all([
    competenciasDisponiveis(),
    listarLotes(),
  ]);
  const hoje = hojeISO();

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 p-6">
      <div>
        <h2 className="text-lg font-semibold tracking-tight">Dados</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Entrada e saída de planilha, separadas pelo sentido do fluxo.
        </p>
      </div>

      <DadosTabs
        exportSection={
          <ExportSection competencias={competencias} hoje={hoje} />
        }
        lotes={lotes}
      />
    </div>
  );
}
