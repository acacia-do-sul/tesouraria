"use client";

import { Plus, Split, X } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Combobox } from "@/components/ui/combobox";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  type Column,
  DataTable,
  type FilterChip,
} from "@/components/ui/data-table";
import { Input } from "@/components/ui/input";
import { KebabMenu } from "@/components/ui/kebab-menu";
import { Label } from "@/components/ui/label";
import { Money } from "@/components/ui/money";
import { StatusChip } from "@/components/ui/status-chip";
import {
  atribuirSimples,
  criarMovimentacao,
  desatribuir,
  editarMovimentacao,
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
import { EditRow } from "./edit-row";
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
  const [editId, setEditId] = useState<number | null>(null);
  const [rateioMov, setRateioMov] = useState<MovimentacaoRow | null>(null);
  const [undoMov, setUndoMov] = useState<MovimentacaoRow | null>(null);

  // Filtros por Plano de Contas, Conta, intervalo de datas e Obreiro (AND entre si
  // e com os chips de tipo / busca do DataTable). "all" = sem filtro.
  const [planoId, setPlanoId] = useState("all");
  const [contaId, setContaId] = useState("all");
  const [de, setDe] = useState("");
  const [ate, setAte] = useState("");
  const [obreiroId, setObreiroId] = useState("all");

  const filtroAtivo =
    planoId !== "all" ||
    contaId !== "all" ||
    de !== "" ||
    ate !== "" ||
    obreiroId !== "all";

  function limparFiltros() {
    setPlanoId("all");
    setContaId("all");
    setDe("");
    setAte("");
    setObreiroId("all");
  }

  const filtradas = useMemo(
    () =>
      movimentacoes.filter((m) => {
        if (planoId !== "all" && m.planoId !== Number(planoId)) return false;
        if (contaId !== "all" && m.contaId !== Number(contaId)) return false;
        if (de && m.data < de) return false;
        if (ate && m.data > ate) return false;
        if (
          obreiroId !== "all" &&
          !m.atribuicoes.some((a) => a.obreiroId === Number(obreiroId))
        )
          return false;
        return true;
      }),
    [movimentacoes, planoId, contaId, de, ate, obreiroId],
  );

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
    <div className="space-y-3 p-6">
      <div className="sticky top-0 z-40 flex flex-wrap items-end gap-3 rounded-xl border bg-card p-3">
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">
            Plano de contas
          </Label>
          <Combobox
            value={planoId}
            onValueChange={setPlanoId}
            className="w-56"
            searchPlaceholder="Buscar plano…"
            emptyText="Nenhum plano."
            options={[
              { value: "all", label: "Todos" },
              ...planos.map((p) => ({ value: String(p.id), label: p.nome })),
            ]}
          />
        </div>
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">Conta</Label>
          <Combobox
            value={contaId}
            onValueChange={setContaId}
            className="w-44"
            searchPlaceholder="Buscar conta…"
            emptyText="Nenhuma conta."
            options={[
              { value: "all", label: "Todas" },
              ...contas.map((c) => ({ value: String(c.id), label: c.nome })),
            ]}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="filtro-de" className="text-xs text-muted-foreground">
            De
          </Label>
          <Input
            id="filtro-de"
            type="date"
            value={de}
            onChange={(e) => setDe(e.target.value)}
            className="h-9 w-40"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="filtro-ate" className="text-xs text-muted-foreground">
            Até
          </Label>
          <Input
            id="filtro-ate"
            type="date"
            value={ate}
            onChange={(e) => setAte(e.target.value)}
            className="h-9 w-40"
          />
        </div>
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">Obreiro</Label>
          <Combobox
            value={obreiroId}
            onValueChange={setObreiroId}
            className="w-56"
            searchPlaceholder="Buscar obreiro…"
            emptyText="Nenhum obreiro."
            options={[
              { value: "all", label: "Todos" },
              ...obreiros.map((o) => ({ value: String(o.id), label: o.nome })),
            ]}
          />
        </div>
        {filtroAtivo ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={limparFiltros}
            className="gap-1"
          >
            <X className="size-4" /> Limpar
          </Button>
        ) : null}
        <span className="ml-auto self-center text-xs text-muted-foreground">
          {filtradas.length} de {movimentacoes.length}
        </span>
      </div>

      <DataTable
        columns={columns}
        data={filtradas}
        stickyTop={84}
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
        editRow={(m) =>
          editId === m.id ? (
            <EditRow
              mov={m}
              contas={contas}
              planos={planos}
              onCancel={() => setEditId(null)}
              onCommit={(input) => editarMovimentacao(m.id, input)}
            />
          ) : null
        }
        toolbar={
          <Button onClick={() => setAdding(true)} className="gap-1.5">
            <Plus className="size-4" /> Novo lançamento
          </Button>
        }
        rowActions={(m) =>
          editId === m.id ? null : (
            <KebabMenu
              actions={[
                { label: "Editar", onSelect: () => setEditId(m.id) },
                ...(m.fornecedor || m.atribuicoes.length > 0
                  ? [
                      {
                        label: "Desfazer atribuição",
                        destructive: true,
                        onSelect: () => setUndoMov(m),
                      },
                    ]
                  : []),
              ]}
            />
          )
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
