"use client";

import { Check, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Combobox } from "@/components/ui/combobox";
import { MaskedInput } from "@/components/ui/masked-input";
import type { MovResult } from "@/features/movimentacoes/actions";
import type {
  ContaOpt,
  ObreiroAtribuir,
  PlanoOpt,
} from "@/features/movimentacoes/queries";
import { brDateToISO, isoDateToBR } from "@/lib/dates";
import { parseBRLToCentavos } from "@/lib/money";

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

function hojeBR() {
  return isoDateToBR(new Date().toISOString().slice(0, 10));
}

/**
 * Linha editável de novo lançamento (ticket 08). Enter grava e reabre a próxima
 * linha (foco na Data); Esc ou clique-fora fecha. Criar e atribuir são
 * desacoplados: o obreiro só é atribuído se escolhido aqui.
 */
export function DraftRow({
  contas,
  planos,
  obreiros,
  onCommit,
  onCancel,
}: {
  contas: ContaOpt[];
  planos: PlanoOpt[];
  obreiros: ObreiroAtribuir[];
  onCommit: (input: {
    data: string;
    descricao: string;
    contaId: number;
    planoId: number | null;
    tipo: "Entrada" | "Saída";
    valor: number;
    obreiroId: number | null;
    fornecedor: boolean;
  }) => Promise<MovResult>;
  onCancel: () => void;
}) {
  const rowRef = useRef<HTMLTableRowElement | null>(null);
  const dataRef = useRef<HTMLInputElement | null>(null);
  const [data, setData] = useState(hojeBR());
  const [descricao, setDescricao] = useState("");
  const [planoId, setPlanoId] = useState<string>(
    planos[0] ? String(planos[0].id) : "",
  );
  const [contaId, setContaId] = useState<string>(
    contas[0] ? String(contas[0].id) : "",
  );
  const [tipo, setTipo] = useState<"Entrada" | "Saída">("Entrada");
  const [valor, setValor] = useState("");
  const [obreiroSel, setObreiroSel] = useState(""); // "" | "<id>" | "__forn"
  const [pending, setPending] = useState(false);

  // Foco inicial na Data.
  useEffect(() => {
    dataRef.current?.focus();
  }, []);

  // Clique-fora fecha o inline.
  useEffect(() => {
    function onDown(e: MouseEvent) {
      if (noPopover(e.target)) return;
      if (rowRef.current && !rowRef.current.contains(e.target as Node)) {
        onCancel();
      }
    }
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [onCancel]);

  function reset() {
    setDescricao("");
    setValor("");
    setObreiroSel("");
    setTipo("Entrada");
    dataRef.current?.focus();
  }

  async function commit() {
    if (pending) return;
    const iso = brDateToISO(data);
    if (!iso) {
      toast.error("Data inválida.");
      dataRef.current?.focus();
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
    const res = await onCommit({
      data: iso,
      descricao: descricao.trim(),
      contaId: Number(contaId),
      planoId: planoId ? Number(planoId) : null,
      tipo,
      valor: centavos,
      obreiroId:
        obreiroSel && obreiroSel !== "__forn" ? Number(obreiroSel) : null,
      fornecedor: obreiroSel === "__forn",
    });
    setPending(false);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    toast.success("Lançamento gravado — próxima linha.");
    reset();
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (noPopover(e.target)) return;
    if (e.key === "Enter") {
      e.preventDefault();
      commit();
    } else if (e.key === "Escape") {
      e.preventDefault();
      onCancel();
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
          ref={dataRef}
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
            options={planos.map((p) => ({
              value: String(p.id),
              label: p.nome,
            }))}
          />
        </div>
      </td>
      <td className="px-4 py-2">
        <Combobox
          value={contaId}
          onValueChange={setContaId}
          className="w-40"
          searchPlaceholder="Buscar conta…"
          emptyText="Nenhuma conta."
          options={contas.map((c) => ({ value: String(c.id), label: c.nome }))}
        />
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
      <td className="px-4 py-2">
        <Combobox
          value={obreiroSel}
          onValueChange={setObreiroSel}
          className="w-44"
          placeholder="Atribuir depois…"
          searchPlaceholder="Buscar obreiro…"
          emptyText="Nenhum obreiro."
          options={[
            { value: "", label: "Atribuir depois…" },
            ...obreiros.map((o) => ({ value: String(o.id), label: o.nome })),
            { value: "__forn", label: "— Fornecedor" },
          ]}
        />
      </td>
      <td className="px-2 py-2 text-right whitespace-nowrap">
        <button
          type="button"
          onClick={commit}
          disabled={pending}
          title="Gravar (Enter)"
          className="mr-1 inline-flex size-7 items-center justify-center rounded-md bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
        >
          <Check className="size-4" />
        </button>
        <button
          type="button"
          onClick={onCancel}
          title="Fechar (Esc)"
          className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted"
        >
          <X className="size-4" />
        </button>
      </td>
    </tr>
  );
}
