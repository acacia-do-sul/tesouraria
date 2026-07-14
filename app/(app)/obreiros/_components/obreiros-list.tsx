"use client";

import { Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { type Column, DataTable } from "@/components/ui/data-table";
import { Money } from "@/components/ui/money";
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

  return (
    <div className="p-6">
      <DataTable
        columns={columns}
        data={data}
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
