"use client";

import { Check, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Combobox } from "@/components/ui/combobox";
import { MaskedInput } from "@/components/ui/masked-input";
import type { LinhaContaExtrato } from "@/features/cadastros/queries";
import { editarMovimentacao } from "@/features/movimentacoes/actions";
import type { PlanoOpt } from "@/features/movimentacoes/queries";
import { brDateToISO, isoDateToBR } from "@/lib/dates";
import { formatCentavosParaInput, parseBRLToCentavos } from "@/lib/money";

const selectCls =
  "h-9 rounded-md border border-input bg-transparent px-2 text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50";

/** O conteúdo do `Combobox` é portalizado para fora da linha; cliques/teclas que
 * nascem dentro dele não devem cancelar nem gravar a linha (a escolha entra só ao
 * clicar numa opção, via onValueChange). */
function noPopover(target: EventTarget | null) {
  return !!(target as HTMLElement | null)?.closest?.(
    '[data-slot="popover-content"]',
  );
}

/**
 * Edição inline de um lançamento dentro do extrato de uma conta. Espelha a
 * `EditRow` da lista de movimentações (Enter grava, Esc / clique-fora cancela),
 * mas alinhada às colunas desta tabela — a conta é fixa (a desta tela). Grava
 * via `editarMovimentacao`; a revalidação atualiza saldo atual e saldos correntes.
 */
export function ContaEditRow({
  linha,
  contaId,
  planos,
  onDone,
}: {
  linha: LinhaContaExtrato;
  contaId: number;
  planos: PlanoOpt[];
  onDone: () => void;
}) {
  const rowRef = useRef<HTMLTableRowElement | null>(null);
  const descRef = useRef<HTMLInputElement | null>(null);
  const [data, setData] = useState(isoDateToBR(linha.data));
  const [descricao, setDescricao] = useState(linha.descricao ?? "");
  const [planoId, setPlanoId] = useState<string>(
    linha.planoId != null ? String(linha.planoId) : "",
  );
  const [tipo, setTipo] = useState<"Entrada" | "Saída">(
    linha.tipo === "Saída" ? "Saída" : "Entrada",
  );
  const [valor, setValor] = useState(
    formatCentavosParaInput(Math.abs(linha.valor)),
  );
  const [pending, setPending] = useState(false);

  useEffect(() => {
    descRef.current?.focus();
    descRef.current?.select();
  }, []);

  useEffect(() => {
    function onDown(e: MouseEvent) {
      if (noPopover(e.target)) return;
      if (rowRef.current && !rowRef.current.contains(e.target as Node)) {
        onDone();
      }
    }
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [onDone]);

  async function commit() {
    if (pending) return;
    const iso = brDateToISO(data);
    if (!iso) {
      toast.error("Data inválida.");
      return;
    }
    if (!descricao.trim()) {
      toast.error("Informe a descrição.");
      return;
    }
    const centavos = parseBRLToCentavos(valor);
    if (!centavos || centavos <= 0) {
      toast.error("Informe o valor.");
      return;
    }
    setPending(true);
    const res = await editarMovimentacao(linha.id, {
      data: iso,
      descricao: descricao.trim(),
      contaId,
      planoId: planoId ? Number(planoId) : null,
      tipo,
      valor: centavos,
    });
    setPending(false);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    toast.success("Lançamento atualizado.");
    onDone();
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (noPopover(e.target)) return;
    if (e.key === "Enter") {
      e.preventDefault();
      commit();
    } else if (e.key === "Escape") {
      e.preventDefault();
      onDone();
    }
  }

  return (
    <tr
      ref={rowRef}
      onKeyDown={onKeyDown}
      className="border-b bg-primary/5 align-middle"
    >
      <td className="px-4 py-2">
        <MaskedInput
          mask="date"
          value={data}
          onValueChange={setData}
          placeholder="dd/mm/aaaa"
          className="w-28"
        />
      </td>
      <td className="px-4 py-2">
        <div className="flex gap-1.5">
          <input
            ref={descRef}
            value={descricao}
            onChange={(e) => setDescricao(e.target.value)}
            placeholder="Descrição"
            className="h-9 min-w-0 flex-1 rounded-md border border-input bg-transparent px-2 text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          />
          <Combobox
            value={planoId}
            onValueChange={setPlanoId}
            className="w-36"
            searchPlaceholder="Buscar plano…"
            emptyText="Nenhum plano."
            options={[
              { value: "", label: "— sem plano" },
              ...planos.map((p) => ({ value: String(p.id), label: p.nome })),
            ]}
          />
        </div>
      </td>
      <td className="px-4 py-2">
        <div className="flex justify-end gap-1.5">
          <select
            value={tipo}
            onChange={(e) => setTipo(e.target.value as "Entrada" | "Saída")}
            className={selectCls}
            aria-label="Tipo"
          >
            <option value="Entrada">＋ entrada</option>
            <option value="Saída">− saída</option>
          </select>
          <MaskedInput
            mask="currency"
            value={valor}
            onValueChange={setValor}
            placeholder="0,00"
            className="w-28 text-right"
          />
        </div>
      </td>
      <td className="px-4 py-2 text-right text-muted-foreground">—</td>
      <td className="px-2 py-2 text-right whitespace-nowrap">
        <button
          type="button"
          onClick={commit}
          disabled={pending}
          title="Salvar (Enter)"
          className="mr-1 inline-flex size-7 items-center justify-center rounded-md bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
        >
          <Check className="size-4" />
        </button>
        <button
          type="button"
          onClick={onDone}
          title="Cancelar (Esc)"
          className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted"
        >
          <X className="size-4" />
        </button>
      </td>
    </tr>
  );
}
