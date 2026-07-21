"use client";

import { ChevronLeft, Pencil } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Money } from "@/components/ui/money";
import { StatusChip } from "@/components/ui/status-chip";
import type { ContaExtrato } from "@/features/cadastros/queries";
import type { PlanoOpt } from "@/features/movimentacoes/queries";
import { isoDateToBR } from "@/lib/dates";
import { ContaEditRow } from "./conta-edit-row";

/**
 * Tela de detalhes de uma conta de movimentação: cabeçalho com o saldo atual
 * e o extrato — as movimentações que o compõem, com o saldo corrente acumulado
 * (mais recente primeiro). Cada lançamento é editável inline (mesma action da
 * lista de movimentações); a conta é fixa (a desta tela).
 */
export function ContaDetalhe({
  conta,
  saldoAtual,
  linhas,
  planos,
}: ContaExtrato & { planos: PlanoOpt[] }) {
  const [editId, setEditId] = useState<number | null>(null);

  return (
    <div className="space-y-4 p-6">
      <Link
        href="/cadastros/contas"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="size-4" /> Contas de movimentação
      </Link>

      {/* Cabeçalho */}
      <div className="flex items-center gap-4 rounded-xl border bg-card p-5">
        <div className="flex-1">
          <h2 className="text-xl font-semibold tracking-tight">{conta.nome}</h2>
          <div className="mt-1 flex items-center gap-2 text-sm text-muted-foreground">
            <StatusChip variant="em-dia">{conta.tipo}</StatusChip>
            <span>
              Saldo de abertura: <Money centavos={conta.saldoAbertura} />
            </span>
          </div>
        </div>
        <div className="text-right">
          <div className="text-xs text-muted-foreground">Saldo atual</div>
          <div className="text-2xl font-semibold">
            <Money centavos={saldoAtual} colorBySign />
          </div>
        </div>
      </div>

      {/* Extrato */}
      <div className="rounded-xl border">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <h3 className="text-sm font-semibold">Extrato</h3>
          <span className="text-xs text-muted-foreground">
            {linhas.length} {linhas.length === 1 ? "lançamento" : "lançamentos"}
          </span>
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-muted-foreground">
              <th className="border-b px-4 py-2.5 font-medium">Data</th>
              <th className="border-b px-4 py-2.5 font-medium">Descrição</th>
              <th className="border-b px-4 py-2.5 text-right font-medium">
                Valor
              </th>
              <th className="border-b px-4 py-2.5 text-right font-medium">
                Saldo
              </th>
              <th className="w-10 border-b px-2" />
            </tr>
          </thead>
          <tbody>
            {linhas.length === 0 ? (
              <tr>
                <td
                  colSpan={5}
                  className="px-4 py-8 text-center text-sm text-muted-foreground"
                >
                  Nenhuma movimentação lançada — o saldo vem inteiramente do
                  saldo de abertura abaixo.
                </td>
              </tr>
            ) : (
              linhas.map((l) =>
                editId === l.id ? (
                  <ContaEditRow
                    key={l.id}
                    linha={l}
                    contaId={conta.id}
                    planos={planos}
                    onDone={() => setEditId(null)}
                  />
                ) : (
                  <tr key={l.id} className="group border-b hover:bg-muted/30">
                    <td className="px-4 py-2.5 font-mono whitespace-nowrap text-muted-foreground">
                      {isoDateToBR(l.data)}
                    </td>
                    <td className="px-4 py-2.5">
                      <div>{l.descricao ?? "—"}</div>
                      <div className="text-xs text-muted-foreground">
                        {l.planoNome ?? "—"}
                        {l.centroNome ? ` · ${l.centroNome}` : ""}
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <Money centavos={l.valor} colorBySign />
                    </td>
                    <td className="px-4 py-2.5 text-right tabular text-muted-foreground">
                      <Money centavos={l.saldoCorrente} />
                    </td>
                    <td className="px-2 text-right">
                      <button
                        type="button"
                        onClick={() => setEditId(l.id)}
                        title="Editar lançamento"
                        className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground opacity-0 transition hover:bg-muted hover:text-primary group-hover:opacity-100"
                      >
                        <Pencil className="size-4" />
                      </button>
                    </td>
                  </tr>
                ),
              )
            )}
            {/* Linha-base: de onde o saldo parte (o saldo de abertura). */}
            <tr className="bg-muted/30 text-muted-foreground">
              <td className="px-4 py-2.5" />
              <td className="px-4 py-2.5 text-xs font-medium uppercase tracking-wide">
                Saldo de abertura
              </td>
              <td className="px-4 py-2.5 text-right">—</td>
              <td className="px-4 py-2.5 text-right tabular">
                <Money centavos={conta.saldoAbertura} />
              </td>
              <td className="px-2" />
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
