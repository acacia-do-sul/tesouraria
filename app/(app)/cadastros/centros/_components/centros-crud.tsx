"use client";

import {
  criarCentro,
  editarCentro,
  excluirCentro,
} from "@/features/cadastros/actions";
import type { CentroRow } from "@/features/cadastros/queries";
import { CadCrud, type CrudConfig } from "../../_components/cad-crud";

const config: CrudConfig<CentroRow> = {
  novoLabel: "Novo centro",
  editarLabel: "Editar centro de custo",
  excluirLabel: "Excluir centro de custo?",
  fields: [
    { key: "nome", label: "Nome", type: "text" },
    { key: "descricao", label: "Descrição", type: "text" },
  ],
  columns: [
    { key: "nome", label: "Nome" },
    {
      key: "descricao",
      label: "Descrição",
      render: (r) => r.descricao ?? "—",
    },
  ],
  searchText: (r) => `${r.nome} ${r.descricao ?? ""}`,
  toValues: (r) => ({ nome: r.nome, descricao: r.descricao ?? "" }),
  toInput: (v) => ({ nome: v.nome, descricao: v.descricao || null }),
  create: (input) => criarCentro(input),
  update: (id, input) => editarCentro(id, input),
  remove: (id) => excluirCentro(id),
};

export function CentrosCrud({ data }: { data: CentroRow[] }) {
  return <CadCrud config={config} data={data} />;
}
