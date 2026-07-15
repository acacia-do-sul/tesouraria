import { Database, Download } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Tela "Dados" (ticket 06): hospeda export e import de planilha. Nesta primeira
 * fatia entrega o Backup Completo; Relatório do Mês (07) e Import (08+) entram
 * como novos cards aqui depois.
 */
export default function DadosPage() {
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
    </div>
  );
}
