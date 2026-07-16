"use client";

import { Download, Upload } from "lucide-react";
import { type ReactNode, useState } from "react";
import type { LoteHistorico } from "@/features/dados/lotes";
import { cn } from "@/lib/utils";
import { ImportPanel } from "./import-panel";

type Aba = "export" | "import";

/**
 * Abas **Exportar | Importar** da tela Dados (variante B do protótipo): separa
 * a saída de planilha (Backup + Relatório) da entrada (assistente de import). O
 * conteúdo de export vem pronto do server (prop); o import é o painel cliente.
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
      <div className="inline-flex gap-1 rounded-xl bg-muted p-1">
        <MainTab on={aba === "export"} onClick={() => setAba("export")}>
          <Download className="size-4" />
          Exportar
        </MainTab>
        <MainTab on={aba === "import"} onClick={() => setAba("import")}>
          <Upload className="size-4" />
          Importar
        </MainTab>
      </div>

      {aba === "export" ? exportSection : <ImportPanel lotes={lotes} />}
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
