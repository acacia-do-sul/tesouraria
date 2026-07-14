"use client";

import { Plus, X } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { type Column, DataTable } from "@/components/ui/data-table";
import { Label } from "@/components/ui/label";
import { Money } from "@/components/ui/money";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { StatusChip } from "@/components/ui/status-chip";
import type {
  ObreiroListItem,
  RelacionamentoOption,
} from "@/features/obreiros/queries";
import { NovoObreiroModal } from "./novo-obreiro-modal";

function initials(nome: string) {
  return nome
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
}

function estado(saldo: number) {
  if (saldo < 0) return <StatusChip variant="deve">deve</StatusChip>;
  if (saldo > 0) return <StatusChip variant="credito">crédito</StatusChip>;
  return <StatusChip variant="em-dia">em dia</StatusChip>;
}

const columns: Column<ObreiroListItem>[] = [
  {
    key: "nome",
    label: "Obreiro",
    sortValue: (o) => o.nome,
    render: (o) => (
      <Link href={`/obreiros/${o.id}`} className="flex items-center gap-3">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-medium text-secondary-foreground">
          {initials(o.nome)}
        </span>
        <span>
          <span className="font-medium hover:underline">{o.nome}</span>
          <span className="block font-mono text-xs text-muted-foreground">
            PLACET {o.placet}
          </span>
        </span>
      </Link>
    ),
  },
  { key: "relLabel", label: "Relacionamento" },
  {
    key: "saldo",
    label: "Saldo",
    align: "right",
    sortValue: (o) => o.saldo,
    render: (o) => (
      <span className="inline-flex items-center gap-2">
        <Money centavos={o.saldo} colorBySign />
        {estado(o.saldo)}
      </span>
    ),
  },
];

export function ObreirosList({
  data,
  relacionamentos,
}: {
  data: ObreiroListItem[];
  relacionamentos: RelacionamentoOption[];
}) {
  const [novoOpen, setNovoOpen] = useState(false);

  // Filtros por Relacionamento, Estado (sinal do saldo) e Status — todos
  // compondo em AND entre si e com a busca/ordenação do DataTable.
  // "all" = sem filtro.
  const [rel, setRel] = useState("all");
  const [estadoFiltro, setEstadoFiltro] = useState("all");
  const [status, setStatus] = useState("all");

  const filtroAtivo =
    rel !== "all" || estadoFiltro !== "all" || status !== "all";

  function limparFiltros() {
    setRel("all");
    setEstadoFiltro("all");
    setStatus("all");
  }

  const filtrados = useMemo(
    () =>
      data.filter((o) => {
        if (rel !== "all" && o.relLabel !== rel) return false;
        if (status !== "all" && o.status !== status) return false;
        if (estadoFiltro === "deve" && o.saldo >= 0) return false;
        if (estadoFiltro === "credito" && o.saldo <= 0) return false;
        if (estadoFiltro === "em-dia" && o.saldo !== 0) return false;
        return true;
      }),
    [data, rel, estadoFiltro, status],
  );

  return (
    <div className="space-y-3 p-6">
      <div className="sticky top-0 z-40 flex flex-wrap items-end gap-3 rounded-xl border bg-card p-3">
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">
            Relacionamento
          </Label>
          <Select value={rel} onValueChange={setRel}>
            <SelectTrigger className="h-9 w-56">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos</SelectItem>
              {relacionamentos.map((r) => (
                <SelectItem key={r.id} value={r.label}>
                  {r.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">Estado</Label>
          <Select value={estadoFiltro} onValueChange={setEstadoFiltro}>
            <SelectTrigger className="h-9 w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos</SelectItem>
              <SelectItem value="deve">Deve</SelectItem>
              <SelectItem value="credito">Crédito</SelectItem>
              <SelectItem value="em-dia">Em dia</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">Status</Label>
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger className="h-9 w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos</SelectItem>
              <SelectItem value="Ativo">Ativo</SelectItem>
              <SelectItem value="Inativo">Inativo</SelectItem>
            </SelectContent>
          </Select>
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
          {filtrados.length} de {data.length}
        </span>
      </div>

      <DataTable
        columns={columns}
        data={filtrados}
        stickyTop={84}
        getRowKey={(o) => o.id}
        searchText={(o) => `${o.nome} ${o.placet} ${o.relLabel}`}
        searchPlaceholder="Buscar por nome ou PLACET…"
        toolbar={
          <button
            type="button"
            onClick={() => setNovoOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            <Plus className="size-4" />
            Novo obreiro
          </button>
        }
      />
      <NovoObreiroModal
        open={novoOpen}
        onOpenChange={setNovoOpen}
        relacionamentos={relacionamentos}
      />
    </div>
  );
}
