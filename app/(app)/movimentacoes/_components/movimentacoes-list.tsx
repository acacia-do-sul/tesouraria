"use client";

import { Plus, Split } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  type Column,
  DataTable,
  type FilterChip,
} from "@/components/ui/data-table";
import { KebabMenu } from "@/components/ui/kebab-menu";
import { Money } from "@/components/ui/money";
import { StatusChip } from "@/components/ui/status-chip";
import {
  atribuirSimples,
  criarMovimentacao,
  desatribuir,
  marcarFornecedor,
} from "@/features/movimentacoes/actions";
import type {
  ContaOpt,
  MovimentacaoRow,
  ObreiroAtribuir,
  PlanoOpt,
} from "@/features/movimentacoes/queries";
import { isoDateToBR } from "@/lib/dates";
import { formatBRL } from "@/lib/money";
import { DraftRow } from "./draft-row";
import { RateioModal } from "./rateio-modal";

const PAGE_SIZE = 25;

function primeiroNome(nome: string) {
  return nome.split(" ")[0] ?? nome;
}

function semObreiro(m: MovimentacaoRow) {
  return m.tipo === "Entrada" && m.atribuicoes.length === 0 && !m.fornecedor;
}

export function MovimentacoesList({
  movimentacoes,
  contas,
  planos,
  obreiros,
}: {
  movimentacoes: MovimentacaoRow[];
  contas: ContaOpt[];
  planos: PlanoOpt[];
  obreiros: ObreiroAtribuir[];
}) {
  const [adding, setAdding] = useState(false);
  const [rateioMov, setRateioMov] = useState<MovimentacaoRow | null>(null);
  const [undoMov, setUndoMov] = useState<MovimentacaoRow | null>(null);

  async function onAtribuir(m: MovimentacaoRow, value: string) {
    const res =
      value === "__forn"
        ? await marcarFornecedor(m.id)
        : await atribuirSimples(m.id, Number(value));
    if (res.error) toast.error(res.error);
    else if (value === "__forn") toast.success("Marcado como fornecedor.");
    else toast.success("Entrada atribuída — saldo do obreiro atualizado.");
  }

  async function onUndo() {
    if (!undoMov) return;
    const res = await desatribuir(undoMov.id);
    if (res.error) toast.error(res.error);
    else toast.success("Atribuição desfeita.");
    setUndoMov(null);
  }

  function ObreiroCell(m: MovimentacaoRow) {
    if (m.fornecedor) {
      return <StatusChip variant="em-dia">Fornecedor</StatusChip>;
    }
    if (m.atribuicoes.length > 0) {
      return (
        <div className="flex flex-wrap gap-1">
          {m.atribuicoes.map((a) => (
            <StatusChip key={a.id} variant="credito">
              {primeiroNome(a.obreiroNome)} · {formatBRL(Math.abs(a.valor))}
            </StatusChip>
          ))}
        </div>
      );
    }
    return (
      <div className="flex items-center gap-1">
        <select
          defaultValue=""
          onChange={(e) => {
            if (e.target.value) onAtribuir(m, e.target.value);
          }}
          className="h-8 max-w-52 rounded-md border border-input bg-transparent px-2 text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          aria-label="Atribuir"
        >
          <option value="">Atribuir…</option>
          {obreiros.map((o) => (
            <option key={o.id} value={o.id}>
              {o.nome}
              {o.saldo < 0 ? ` · deve ${formatBRL(o.saldo)}` : ""}
            </option>
          ))}
          <option value="__forn">— Fornecedor</option>
        </select>
        {m.tipo === "Entrada" ? (
          <button
            type="button"
            onClick={() => setRateioMov(m)}
            title="Dividir entre obreiros"
            className="inline-flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-primary"
          >
            <Split className="size-4" />
          </button>
        ) : null}
      </div>
    );
  }

  const columns: Column<MovimentacaoRow>[] = [
    {
      key: "data",
      label: "Data",
      className: "font-mono text-muted-foreground whitespace-nowrap",
      sortValue: (m) => m.data,
      render: (m) => isoDateToBR(m.data),
    },
    {
      key: "descricao",
      label: "Descrição",
      sortValue: (m) => (m.descricao ?? "").toLowerCase(),
      render: (m) => (
        <div>
          <div>{m.descricao ?? "—"}</div>
          <div className="text-xs text-muted-foreground">
            {m.planoNome ?? "—"}
            {m.centroNome ? ` · ${m.centroNome}` : ""}
          </div>
        </div>
      ),
    },
    {
      key: "conta",
      label: "Conta",
      sortValue: (m) => m.contaNome.toLowerCase(),
      render: (m) => m.contaNome,
    },
    {
      key: "valor",
      label: "Valor",
      align: "right",
      sortValue: (m) => m.valor,
      render: (m) => <Money centavos={m.valor} colorBySign />,
    },
    {
      key: "obreiro",
      label: "Obreiro",
      sortValue: (m) =>
        m.atribuicoes.length > 0
          ? m.atribuicoes[0].obreiroNome.toLowerCase()
          : m.fornecedor
            ? "~"
            : "zzzz",
      render: ObreiroCell,
    },
  ];

  const filters: FilterChip<MovimentacaoRow>[] = [
    { key: "todas", label: "Todas", predicate: () => true },
    {
      key: "entradas",
      label: "Entradas",
      predicate: (m) => m.tipo === "Entrada",
    },
    { key: "saidas", label: "Saídas", predicate: (m) => m.tipo === "Saída" },
    { key: "sem", label: "Sem obreiro", predicate: semObreiro },
  ];

  return (
    <div className="p-6">
      <DataTable
        columns={columns}
        data={movimentacoes}
        getRowKey={(m) => m.id}
        searchText={(m) =>
          `${m.descricao ?? ""} ${m.contaNome} ${m.planoNome ?? ""}`
        }
        searchPlaceholder="Buscar descrição, conta, plano…"
        filters={filters}
        pageSize={PAGE_SIZE}
        leadingRow={
          adding ? (
            <DraftRow
              contas={contas}
              planos={planos}
              obreiros={obreiros}
              onCancel={() => setAdding(false)}
              onCommit={(input) => criarMovimentacao(input)}
            />
          ) : null
        }
        toolbar={
          <Button onClick={() => setAdding(true)} className="gap-1.5">
            <Plus className="size-4" /> Novo lançamento
          </Button>
        }
        rowActions={(m) =>
          m.fornecedor || m.atribuicoes.length > 0 ? (
            <KebabMenu
              actions={[
                {
                  label: "Desfazer atribuição",
                  destructive: true,
                  onSelect: () => setUndoMov(m),
                },
              ]}
            />
          ) : null
        }
      />

      <RateioModal
        mov={rateioMov}
        obreiros={obreiros}
        onOpenChange={(o) => !o && setRateioMov(null)}
        onDone={() => setRateioMov(null)}
      />

      <ConfirmDialog
        open={undoMov !== null}
        onOpenChange={(o) => !o && setUndoMov(null)}
        destructive
        title="Desfazer atribuição?"
        description={
          undoMov
            ? `A atribuição de "${undoMov.descricao ?? "—"}" será removida, junto com o pagamento no extrato do obreiro. Você pode refazer depois.`
            : undefined
        }
        confirmLabel="Desfazer atribuição"
        onConfirm={onUndo}
      />
    </div>
  );
}
