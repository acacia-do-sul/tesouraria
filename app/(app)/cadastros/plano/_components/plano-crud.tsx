"use client";

import { StatusChip } from "@/components/ui/status-chip";
import {
  criarPlano,
  editarPlano,
  excluirPlano,
} from "@/features/cadastros/actions";
import type { PlanoRow } from "@/features/cadastros/queries";
import { CadCrud, type CrudConfig } from "../../_components/cad-crud";

const config: CrudConfig<PlanoRow> = {
  novoLabel: "Nova conta",
  editarLabel: "Editar conta do plano",
  excluirLabel: "Excluir conta do plano?",
  fields: [
    { key: "cod", label: "Código", type: "text", placeholder: "ex.: 1.1.01" },
    { key: "nome", label: "Nome", type: "text" },
    {
      key: "tipo",
      label: "Tipo",
      type: "select",
      options: ["Receita", "Despesa", "Transferência"],
    },
  ],
  columns: [
    {
      key: "cod",
      label: "Código",
      className: "font-mono",
      sortValue: (r) => r.cod,
    },
    { key: "nome", label: "Nome" },
    {
      key: "tipo",
      label: "Tipo",
      render: (r) => (
        <StatusChip
          variant={
            r.tipo === "Receita"
              ? "credito"
              : r.tipo === "Despesa"
                ? "deve"
                : "info"
          }
        >
          {r.tipo}
        </StatusChip>
      ),
    },
  ],
  searchText: (r) => `${r.cod} ${r.nome} ${r.tipo}`,
  toValues: (r) => ({ cod: r.cod, nome: r.nome, tipo: r.tipo }),
  toInput: (v) => ({ cod: v.cod, nome: v.nome, tipo: v.tipo }),
  create: (input) => criarPlano(input),
  update: (id, input) => editarPlano(id, input),
  remove: (id) => excluirPlano(id),
};

export function PlanoCrud({ data }: { data: PlanoRow[] }) {
  return <CadCrud config={config} data={data} />;
}
