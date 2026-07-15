"use client";

import { AlertTriangle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { MaskedInput } from "@/components/ui/masked-input";
import { atualizarPreco } from "@/features/geracao/actions";
import type { GradePrecoRow } from "@/features/geracao/queries";
import {
  formatBRL,
  formatCentavosParaInput,
  parseBRLToCentavos,
} from "@/lib/money";

type Campo = "loja" | "agape" | "festa";

/**
 * Grade de Relacionamentos & preços EDITÁVEL no ponto de uso (Geração).
 * Clique num valor → edita → Enter/blur salva. É a régua que a geração aplica;
 * reajuste só vale para gerações futuras (congelamento, §4.2). Vive só aqui (ticket 13, opção A).
 */
export function PriceGrid({ grade }: { grade: GradePrecoRow[] }) {
  const router = useRouter();
  const [editando, setEditando] = useState<{ id: number; campo: Campo } | null>(
    null,
  );
  const [rascunho, setRascunho] = useState("");
  const [salvando, setSalvando] = useState(false);

  function iniciar(row: GradePrecoRow, campo: Campo) {
    setEditando({ id: row.id, campo });
    // Semeia com a MESMA string mascarada que o input/parse usam ("65,00"),
    // não os centavos crus ("6500") — senão o blur sem edição multiplica por 100.
    setRascunho(formatCentavosParaInput(row[campo]));
  }

  function cancelar() {
    setEditando(null);
    setRascunho("");
  }

  async function salvar(row: GradePrecoRow, campo: Campo) {
    const centavos = parseBRLToCentavos(rascunho);
    if (centavos === null || centavos < 0) {
      toast.error("Valor inválido.");
      return;
    }
    if (centavos === row[campo]) {
      cancelar();
      return;
    }
    setSalvando(true);
    const res = await atualizarPreco(row.id, {
      loja: campo === "loja" ? centavos : row.loja,
      agape: campo === "agape" ? centavos : row.agape,
      festa: campo === "festa" ? centavos : row.festa,
    });
    setSalvando(false);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    toast.success("Preço atualizado — vale para gerações futuras.");
    cancelar();
    router.refresh();
  }

  return (
    <div className="overflow-hidden rounded-xl border">
      <div className="flex items-center justify-between border-b bg-muted/40 px-4 py-3">
        <div>
          <h2 className="text-sm font-semibold tracking-tight">
            Relacionamentos &amp; preços
          </h2>
          <p className="text-xs text-muted-foreground">
            A régua que a geração aplica — clique num valor para editar.
          </p>
        </div>
      </div>

      <div className="flex items-start gap-2 border-b bg-aviso-soft px-4 py-2.5 text-xs text-aviso">
        <AlertTriangle className="mt-0.5 size-4 shrink-0" />
        <p>
          Reajuste vale só para <b>gerações futuras</b> — mensalidades já
          geradas ficam <b>congeladas</b> e não mudam.
        </p>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-muted/20 text-left text-xs text-muted-foreground">
              <th className="px-4 py-2.5 font-medium">Relacionamento</th>
              <th className="px-4 py-2.5 text-right font-medium">Loja</th>
              <th className="px-4 py-2.5 text-right font-medium">Ágape</th>
              <th className="px-4 py-2.5 text-right font-medium">Festa</th>
              <th className="px-4 py-2.5 text-right font-medium">
                Total / mês
              </th>
            </tr>
          </thead>
          <tbody>
            {grade.map((row) => (
              <tr key={row.id} className="border-b last:border-0">
                <td className="px-4 py-2 font-medium">{row.label}</td>
                {(["loja", "agape", "festa"] as const).map((campo) => {
                  const emEdicao =
                    editando?.id === row.id && editando.campo === campo;
                  return (
                    <td key={campo} className="px-4 py-2 text-right">
                      {emEdicao ? (
                        <MaskedInput
                          autoFocus
                          mask="currency"
                          value={rascunho}
                          onValueChange={setRascunho}
                          disabled={salvando}
                          onBlur={() => salvar(row, campo)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              salvar(row, campo);
                            } else if (e.key === "Escape") {
                              cancelar();
                            }
                          }}
                          className="ml-auto h-8 w-28 text-right tabular"
                        />
                      ) : (
                        <button
                          type="button"
                          onClick={() => iniciar(row, campo)}
                          className="tabular rounded px-2 py-1 hover:bg-muted"
                        >
                          {formatBRL(row[campo])}
                        </button>
                      )}
                    </td>
                  );
                })}
                <td className="px-4 py-2 text-right font-medium tabular">
                  {formatBRL(row.loja + row.agape + row.festa)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
