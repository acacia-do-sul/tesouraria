"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  type Column,
  DataTable,
  type FilterChip,
} from "@/components/ui/data-table";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { StatusChip, type StatusChipProps } from "@/components/ui/status-chip";
import type { AuditoriaRow } from "@/features/auditoria/queries";

/** Grupo (filtro) e rótulo de cada ação registrada. */
const ACOES: Record<
  string,
  { label: string; grupo: string; variant: StatusChipProps["variant"] }
> = {
  "geracao.gerar": { label: "Geração", grupo: "geracao", variant: "credito" },
  "geracao.desfazer": {
    label: "Desfazer geração",
    grupo: "geracao",
    variant: "deve",
  },
  "geracao.corrigir": {
    label: "Correção de geração",
    grupo: "geracao",
    variant: "aviso",
  },
  "preco.alterar": { label: "Preço", grupo: "preco", variant: "aviso" },
  "obreiro.criar": { label: "Novo obreiro", grupo: "obreiro", variant: "info" },
  "obreiro.editar": { label: "Obreiro", grupo: "obreiro", variant: "info" },
  "agendamento.criar": {
    label: "Agendamento",
    grupo: "obreiro",
    variant: "info",
  },
  "agendamento.cancelar": {
    label: "Agendamento cancelado",
    grupo: "obreiro",
    variant: "em-dia",
  },
  "import.gravar": { label: "Importação", grupo: "import", variant: "em-dia" },
  "import.desfazer": {
    label: "Desfazer importação",
    grupo: "import",
    variant: "deve",
  },
};

function infoAcao(acao: string) {
  if (ACOES[acao]) return ACOES[acao];
  // plano.* / centro.* / conta.*
  const [ent, op] = acao.split(".");
  const nomes: Record<string, string> = {
    plano: "Plano de contas",
    centro: "Centro de custo",
    conta: "Conta",
  };
  const ops: Record<string, string> = {
    criar: "novo",
    editar: "editado",
    excluir: "excluído",
  };
  return {
    label: `${nomes[ent] ?? ent} ${ops[op] ?? op}`,
    grupo: "cadastro",
    variant: (op === "excluir"
      ? "deve"
      : "em-dia") as StatusChipProps["variant"],
  };
}

const fmtInstante = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeStyle: "medium",
  timeZone: "America/Sao_Paulo",
});

function formatInstante(d: Date | string): string {
  return fmtInstante.format(typeof d === "string" ? new Date(d) : d);
}

function formatValor(v: unknown): string {
  if (v === null || v === undefined || v === "") return "—";
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

const GRUPOS: { key: string; label: string }[] = [
  { key: "todos", label: "Todos" },
  { key: "geracao", label: "Gerações" },
  { key: "preco", label: "Preços" },
  { key: "obreiro", label: "Obreiros" },
  { key: "cadastro", label: "Cadastros" },
  { key: "import", label: "Importações" },
];

const filtros: FilterChip<AuditoriaRow>[] = GRUPOS.map((g) => ({
  key: g.key,
  label: g.label,
  predicate:
    g.key === "todos" ? () => true : (r) => infoAcao(r.acao).grupo === g.key,
}));

const columns: Column<AuditoriaRow>[] = [
  {
    key: "em",
    label: "Data / hora",
    sortValue: (r) => new Date(r.em).getTime(),
    render: (r) => (
      <span className="tabular whitespace-nowrap">{formatInstante(r.em)}</span>
    ),
  },
  {
    key: "acao",
    label: "Ação",
    sortValue: (r) => infoAcao(r.acao).label,
    render: (r) => {
      const a = infoAcao(r.acao);
      return <StatusChip variant={a.variant}>{a.label}</StatusChip>;
    },
  },
  { key: "resumo", label: "O que mudou", sortable: false },
  {
    key: "por",
    label: "Por",
    render: (r) => <span className="text-muted-foreground">{r.por}</span>,
  },
];

export function LogsView({
  eventos,
  de,
  ate,
}: {
  eventos: AuditoriaRow[];
  de: string;
  ate: string;
}) {
  const router = useRouter();
  const [aberto, setAberto] = useState<AuditoriaRow | null>(null);

  function mudarPeriodo(novoDe: string, novoAte: string) {
    if (novoDe && novoAte) router.push(`/logs?de=${novoDe}&ate=${novoAte}`);
  }

  return (
    <div className="space-y-4 p-6">
      <div className="flex flex-wrap items-center gap-4 rounded-xl border bg-card p-4 text-sm">
        <label
          htmlFor="log-de"
          className="flex items-center gap-2 text-muted-foreground"
        >
          De
          <Input
            id="log-de"
            type="date"
            value={de}
            max={ate}
            onChange={(e) => mudarPeriodo(e.target.value, ate)}
            className="w-40"
          />
        </label>
        <label
          htmlFor="log-ate"
          className="flex items-center gap-2 text-muted-foreground"
        >
          Até
          <Input
            id="log-ate"
            type="date"
            value={ate}
            min={de}
            onChange={(e) => mudarPeriodo(de, e.target.value)}
            className="w-40"
          />
        </label>
        <span className="text-xs text-muted-foreground">
          {eventos.length} evento(s) no período. Lançamentos financeiros não
          entram no log.
        </span>
      </div>

      <DataTable
        columns={columns}
        data={eventos}
        getRowKey={(r) => r.id}
        filters={filtros}
        searchText={(r) => `${r.resumo} ${r.por} ${infoAcao(r.acao).label}`}
        searchPlaceholder="Buscar no log…"
        pageSize={100}
        emptyLabel="Nenhuma alteração registrada no período."
        rowActions={(r) =>
          r.detalhes ? (
            <Button variant="ghost" size="sm" onClick={() => setAberto(r)}>
              Detalhes
            </Button>
          ) : null
        }
      />

      <Modal
        open={aberto !== null}
        onOpenChange={(o) => !o && setAberto(null)}
        title={aberto ? infoAcao(aberto.acao).label : ""}
        description={
          aberto
            ? `${formatInstante(aberto.em)} · ${aberto.por} — ${aberto.resumo}`
            : undefined
        }
        className="sm:max-w-2xl"
      >
        {aberto?.detalhes ? <Detalhes detalhes={aberto.detalhes} /> : null}
      </Modal>
    </div>
  );
}

/** Antes → depois campo a campo; outros detalhes como JSON legível. */
function Detalhes({
  detalhes,
}: {
  detalhes: NonNullable<AuditoriaRow["detalhes"]>;
}) {
  const { antes, depois, ...resto } = detalhes;
  const campos = Array.from(
    new Set([...Object.keys(antes ?? {}), ...Object.keys(depois ?? {})]),
  );
  const temResto = Object.keys(resto).length > 0;

  return (
    <div className="-mr-2 max-h-[65vh] space-y-4 overflow-y-auto pr-2 text-sm">
      {campos.length > 0 ? (
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b text-left text-xs text-muted-foreground">
              <th className="py-1.5 pr-3 font-medium">Campo</th>
              {antes ? (
                <th className="py-1.5 pr-3 font-medium">Antes</th>
              ) : null}
              {depois ? <th className="py-1.5 font-medium">Depois</th> : null}
            </tr>
          </thead>
          <tbody>
            {campos.map((c) => (
              <tr key={c} className="border-b last:border-0">
                <td className="py-1.5 pr-3 font-mono text-xs">{c}</td>
                {antes ? (
                  <td className="py-1.5 pr-3 align-top text-muted-foreground">
                    <Valor v={antes[c]} />
                  </td>
                ) : null}
                {depois ? (
                  <td className="py-1.5 align-top font-medium">
                    <Valor v={depois[c]} />
                  </td>
                ) : null}
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
      {temResto ? (
        <pre className="overflow-x-auto rounded-lg bg-muted p-3 text-xs">
          {JSON.stringify(resto, null, 2)}
        </pre>
      ) : null}
      <p className="text-xs text-muted-foreground">
        Valores em dinheiro aparecem em centavos (ex.: 4100 = R$ 41,00).
      </p>
    </div>
  );
}

/** Valor de uma célula: objetos/listas em bloco formatado e quebrável. */
function Valor({ v }: { v: unknown }) {
  if (v !== null && typeof v === "object") {
    return (
      <pre className="whitespace-pre-wrap break-all rounded-md bg-muted p-2 font-mono text-xs font-normal">
        {JSON.stringify(v, null, 2)}
      </pre>
    );
  }
  return <>{formatValor(v)}</>;
}
