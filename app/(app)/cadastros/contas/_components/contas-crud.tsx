"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { Money } from "@/components/ui/money";
import {
  criarConta,
  editarConta,
  excluirConta,
} from "@/features/cadastros/actions";
import type { ContaRow } from "@/features/cadastros/queries";
import { parseBRLToCentavos } from "@/lib/money";
import { CadCrud, type CrudConfig } from "../../_components/cad-crud";

const config: CrudConfig<ContaRow> = {
  novoLabel: "Nova conta",
  editarLabel: "Editar conta de movimentação",
  excluirLabel: "Excluir conta de movimentação?",
  fields: [
    { key: "nome", label: "Nome", type: "text" },
    {
      key: "tipo",
      label: "Tipo",
      type: "select",
      options: ["Conta corrente", "Poupança", "Espécie"],
    },
    { key: "saldoAbertura", label: "Saldo de abertura", type: "money" },
  ],
  columns: [
    {
      key: "nome",
      label: "Nome",
      sortValue: (r) => r.nome.toLowerCase(),
      render: (r) => (
        <Link
          href={`/cadastros/contas/${r.id}`}
          className="group inline-flex items-center gap-1 font-medium hover:text-primary hover:underline"
        >
          {r.nome}
          <ChevronRight className="size-3.5 opacity-0 transition group-hover:opacity-60" />
        </Link>
      ),
    },
    { key: "tipo", label: "Tipo" },
    {
      key: "saldoAtual",
      label: "Saldo atual",
      align: "right",
      sortValue: (r) => r.saldoAtual,
      render: (r) => <Money centavos={r.saldoAtual} colorBySign />,
    },
  ],
  searchText: (r) => `${r.nome} ${r.tipo}`,
  footer: (rows) => {
    const total = rows.reduce((s, r) => s + r.saldoAtual, 0);
    return (
      <tr className="border-t bg-muted/40 font-medium">
        <td className="px-4 py-2.5">Total</td>
        <td className="px-4 py-2.5" />
        <td className="px-4 py-2.5 text-right">
          <Money centavos={total} colorBySign />
        </td>
        <td className="px-2" />
      </tr>
    );
  },
  toValues: (r) => ({
    nome: r.nome,
    tipo: r.tipo,
    saldoAbertura: String(r.saldoAbertura),
  }),
  toInput: (v) => ({
    nome: v.nome,
    tipo: v.tipo,
    saldoAbertura: parseBRLToCentavos(v.saldoAbertura) ?? 0,
  }),
  create: (input) => criarConta(input),
  update: (id, input) => editarConta(id, input),
  remove: (id) => excluirConta(id),
};

export function ContasCrud({ data }: { data: ContaRow[] }) {
  return <CadCrud config={config} data={data} />;
}
