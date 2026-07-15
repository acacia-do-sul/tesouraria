import { Database, Download, FileSpreadsheet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { competenciasDisponiveis } from "@/features/dados/relatorio";
import { formatCompetencia, hojeISO } from "@/lib/dates";
import { ImportPanel } from "./_components/import-panel";

/**
 * Tela "Dados" (tickets 06/07): hospeda export e import de planilha. Entrega o
 * Backup Completo (06) e o Relatório do Mês (07); o Import (08+) entra como novo
 * card aqui depois.
 */
export default async function DadosPage() {
  const competencias = await competenciasDisponiveis();
  const hoje = hojeISO();

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 p-6">
      <div>
        <h2 className="text-lg font-semibold tracking-tight">Dados</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Backup e exportação da planilha de controle.
        </p>
      </div>

      <section className="overflow-hidden rounded-xl border bg-card shadow-sm">
        <div className="flex items-center gap-3 border-b p-4">
          <div className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Database className="size-5" />
          </div>
          <div>
            <h3 className="text-sm font-semibold">Backup completo</h3>
            <p className="text-xs text-muted-foreground">
              Dump fiel · portabilidade
            </p>
          </div>
        </div>

        <div className="space-y-3 p-4 text-sm">
          <p className="text-muted-foreground">
            Baixa todo o estado do sistema, uma aba por tabela, num único
            arquivo
            <span className="font-mono"> .xlsx</span>. Cópia fiel para guarda e
            portabilidade.
          </p>
          <p className="flex items-center gap-1.5 text-xs text-amber-700 dark:text-amber-500">
            <span aria-hidden>⚠︎</span>
            Não é re-importável — é retrato de agora, não formato de entrada.
          </p>
        </div>

        <div className="border-t bg-muted/30 p-4">
          <Button asChild>
            <a href="/dados/backup">
              <Download className="size-4" />
              Baixar backup (.xlsx)
            </a>
          </Button>
        </div>
      </section>

      <section className="overflow-hidden rounded-xl border bg-card shadow-sm">
        <div className="flex items-center gap-3 border-b p-4">
          <div className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <FileSpreadsheet className="size-5" />
          </div>
          <div>
            <h3 className="text-sm font-semibold">Relatório do mês</h3>
            <p className="text-xs text-muted-foreground">
              Curado · para apresentação
            </p>
          </div>
        </div>

        <div className="space-y-3 p-4 text-sm">
          <p className="text-muted-foreground">
            Um <span className="font-mono">.xlsx</span> limpo com o{" "}
            <b>Razão do mês</b>, o <b>Saldo dos obreiros</b> e uma <b>capa</b>{" "}
            de totais. O saldo é apurado na data escolhida (padrão: hoje).
          </p>
        </div>

        {competencias.length === 0 ? (
          <div className="border-t bg-muted/30 p-4 text-sm text-muted-foreground">
            Nenhuma competência com movimentação ainda.
          </div>
        ) : (
          <form
            method="get"
            action="/dados/relatorio"
            className="flex flex-wrap items-end gap-3 border-t bg-muted/30 p-4"
          >
            <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
              Competência
              <select
                name="competencia"
                defaultValue={competencias[0]}
                className="h-9 rounded-md border border-input bg-transparent px-3 text-sm text-foreground shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                {competencias.map((c) => (
                  <option key={c} value={c}>
                    {formatCompetencia(c)}
                  </option>
                ))}
              </select>
            </label>
            <label
              htmlFor="apuracao"
              className="flex flex-col gap-1 text-xs font-medium text-muted-foreground"
            >
              Data de apuração
              <Input
                id="apuracao"
                type="date"
                name="apuracao"
                defaultValue={hoje}
                className="w-40"
              />
            </label>
            <Button type="submit">
              <Download className="size-4" />
              Baixar relatório (.xlsx)
            </Button>
          </form>
        )}
      </section>

      <ImportPanel />
    </div>
  );
}
