"use client";

import { Download, FileText, Upload } from "lucide-react";
import { type ReactNode, useState } from "react";
import type { LoteHistorico } from "@/features/dados/lotes";
import { cn } from "@/lib/utils";
import { ExtratoPanel } from "./extrato-panel";
import { ImportPanel } from "./import-panel";

type Aba = "export" | "import" | "extrato";

/**
 * Abas da tela Dados: **Exportar** (Backup + Relatório), **Importar planilha**
 * (assistente de import recorrente) e **Extrato bancário** (PDF do banco). Cada
 * import lista só os seus lotes. O extrato usa a largura toda (tabela larga).
 */
export function DadosTabs({
  exportSection,
  lotes,
}: {
  exportSection: ReactNode;
  lotes: LoteHistorico[];
}) {
  const [aba, setAba] = useState<Aba>("export");

  return (
    <div className="space-y-5">
      <div className="mx-auto w-full max-w-3xl">
        <div className="inline-flex flex-wrap gap-1 rounded-xl bg-muted p-1">
          <MainTab on={aba === "export"} onClick={() => setAba("export")}>
            <Download className="size-4" />
            Exportar
          </MainTab>
          <MainTab on={aba === "import"} onClick={() => setAba("import")}>
            <Upload className="size-4" />
            Importar planilha
          </MainTab>
          <MainTab on={aba === "extrato"} onClick={() => setAba("extrato")}>
            <FileText className="size-4" />
            Extrato bancário
          </MainTab>
        </div>
      </div>

      {aba === "extrato" ? (
        <ExtratoPanel lotes={lotes.filter((l) => l.origem === "extrato")} />
      ) : (
        <div className="mx-auto w-full max-w-3xl">
          {aba === "export" ? (
            exportSection
          ) : (
            <ImportPanel lotes={lotes.filter((l) => l.origem !== "extrato")} />
          )}
        </div>
      )}
    </div>
  );
}

function MainTab({
  on,
  onClick,
  children,
}: {
  on: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-2 rounded-lg px-4 py-1.5 text-sm font-semibold transition",
        on
          ? "bg-card text-foreground shadow-sm"
          : "text-muted-foreground hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}
