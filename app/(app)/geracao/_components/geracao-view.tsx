"use client";

import { Lock, Sparkles, Undo2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { type Column, DataTable } from "@/components/ui/data-table";
import { Input } from "@/components/ui/input";
import { Money } from "@/components/ui/money";
import { StatusChip } from "@/components/ui/status-chip";
import { desfazerGeracao, gerarCompetencia } from "@/features/geracao/actions";
import type {
  DesfazerInfo,
  GeracaoRow,
  GradePrecoRow,
  HistoricoRow,
  MudancaQueEntra,
  PreviaGeracao,
} from "@/features/geracao/queries";
import { formatCompetencia, formatCompetenciaLongo } from "@/lib/dates";
import { formatBRL } from "@/lib/money";
import { PriceGrid } from "./price-grid";

function formatInstante(d: Date | string): string {
  const data = typeof d === "string" ? new Date(d) : d;
  return data.toLocaleDateString("pt-BR");
}

const historicoColumns: Column<HistoricoRow>[] = [
  {
    key: "competencia",
    label: "Competência",
    sortValue: (g) => g.competencia,
    render: (g) => (
      <span className="font-medium">
        {formatCompetenciaLongo(g.competencia)}
      </span>
    ),
  },
  {
    key: "geradaEm",
    label: "Gerada em",
    sortValue: (g) => new Date(g.geradaEm).getTime(),
    render: (g) => (
      <span className="tabular text-muted-foreground">
        {formatInstante(g.geradaEm)}
      </span>
    ),
  },
  { key: "por", label: "Por" },
  {
    key: "nObreiros",
    label: "Obreiros",
    align: "right",
    sortValue: (g) => g.nObreiros,
    render: (g) => <span className="tabular">{g.nObreiros}</span>,
  },
  {
    key: "total",
    label: "Total",
    align: "right",
    sortValue: (g) => g.total,
    render: (g) => <Money centavos={g.total} />,
  },
];

export function GeracaoView({
  competencia,
  gerada,
  grade,
  mudancas,
  previa,
  historico,
  totalObreiros,
  desfazer,
}: {
  competencia: string;
  gerada: GeracaoRow | null;
  grade: GradePrecoRow[];
  mudancas: MudancaQueEntra[];
  previa: PreviaGeracao;
  historico: HistoricoRow[];
  totalObreiros: number;
  desfazer: DesfazerInfo;
}) {
  const router = useRouter();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [desfazerOpen, setDesfazerOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  function mudarCompetencia(valor: string) {
    if (/^\d{4}-(0[1-9]|1[0-2])$/.test(valor)) {
      router.push(`/geracao?comp=${valor}`);
    }
  }

  function gerar() {
    startTransition(async () => {
      const res = await gerarCompetencia({ competencia });
      if (res.error) {
        toast.error(res.error);
      } else {
        toast.success(
          `Competência ${formatCompetencia(competencia)} gerada — ${res.nObreiros} mensalidades.`,
        );
        router.refresh();
      }
    });
  }

  function confirmarDesfazer() {
    startTransition(async () => {
      const res = await desfazerGeracao({ competencia });
      if (res.error) {
        toast.error(res.error);
      } else {
        toast.success(
          `Geração de ${formatCompetencia(competencia)} desfeita — ${res.nMensalidades} mensalidade(s) apagada(s).`,
        );
        router.refresh();
      }
    });
  }

  const desfazerDescricao = gerada
    ? `Apaga as ${gerada.nObreiros} mensalidade(s) de ${formatCompetenciaLongo(competencia)} (${formatBRL(gerada.total)}), devolve as mudanças agendadas aplicadas nesta geração para pendentes e restaura o relacionamento/status anterior dos obreiros afetados. Fica registrado no log.${
        desfazer.nPagamentos > 0
          ? ` Atenção: há ${desfazer.nPagamentos} pagamento(s) com data neste mês — eles NÃO são apagados e continuam no saldo dos obreiros.`
          : ""
      }`
    : "";

  const previaDescricao =
    previa.nMensalidades === 0
      ? totalObreiros === 0
        ? "Não há obreiros cadastrados — nada a gerar."
        : "Todos os obreiros ativos já têm mensalidade nesta competência — gerar de novo não duplica."
      : `Serão geradas ${previa.nMensalidades} mensalidade(s), total ${formatBRL(previa.total)}, para os obreiros ativos.${
          previa.nMudancas > 0
            ? ` ${previa.nMudancas} mudança(s) agendada(s) entram nesta geração.`
            : ""
        } Esta ação é idempotente: se já gerada, não duplica.`;

  return (
    <div className="space-y-6 p-6">
      {/* Seletor de competência + status */}
      <div className="flex flex-wrap items-center gap-4 rounded-xl border bg-card p-4">
        <label
          htmlFor="comp-select"
          className="flex items-center gap-2 text-sm text-muted-foreground"
        >
          Competência
          <Input
            id="comp-select"
            type="month"
            value={competencia}
            onChange={(e) => mudarCompetencia(e.target.value)}
            className="w-40"
          />
        </label>
        {gerada ? (
          <StatusChip variant="credito">
            já gerada em {formatInstante(gerada.geradaEm)}
          </StatusChip>
        ) : (
          <StatusChip variant="aviso">pendente</StatusChip>
        )}
      </div>

      {/* Ação de gerar / estado já gerada */}
      {gerada ? (
        <div className="flex items-center gap-3 rounded-xl border bg-card p-4">
          <StatusChip variant="credito">✓ gerada</StatusChip>
          <div>
            <b className="text-sm">
              Competência {formatCompetenciaLongo(competencia)} já foi gerada.
            </b>
            <p className="text-xs text-muted-foreground">
              {gerada.nObreiros} mensalidades · {formatBRL(gerada.total)} · por{" "}
              {gerada.por} em {formatInstante(gerada.geradaEm)}. Gerar de novo{" "}
              <b>não duplica</b> (idempotente).
            </p>
          </div>
          {/* Sempre visível; bloqueado quando não desfazível. O wrapper recebe o
              hover (botão disabled não dispara eventos de mouse). */}
          <span
            className="ml-auto"
            title={
              desfazer.podeDesfazer
                ? undefined
                : `Não pode ser desfeita: ${desfazer.motivo}`
            }
          >
            <Button
              variant="outline"
              className="gap-2 disabled:pointer-events-none"
              disabled={pending || !desfazer.podeDesfazer}
              aria-disabled={!desfazer.podeDesfazer}
              onClick={() => setDesfazerOpen(true)}
            >
              {desfazer.podeDesfazer ? (
                <Undo2 className="size-4" />
              ) : (
                <Lock className="size-4" />
              )}
              Desfazer geração
            </Button>
          </span>
        </div>
      ) : (
        <div>
          <Button
            onClick={() => setConfirmOpen(true)}
            disabled={pending}
            className="gap-2"
          >
            <Sparkles className="size-4" />
            Gerar competência {formatCompetencia(competencia)}
          </Button>
        </div>
      )}

      {/* Grade de preços editável */}
      <PriceGrid grade={grade} />

      {/* Mudanças que entram nesta geração */}
      {mudancas.length > 0 ? (
        <div className="overflow-hidden rounded-xl border">
          <div className="border-b bg-muted/40 px-4 py-3">
            <h2 className="text-sm font-semibold tracking-tight">
              Mudanças que entram nesta geração
            </h2>
            <p className="text-xs text-muted-foreground">
              Agendamentos com data efetiva ≤ {formatCompetencia(competencia)}.
            </p>
          </div>
          <ul className="divide-y">
            {mudancas.map((m) => (
              <li
                key={m.id}
                className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm"
              >
                <span className="min-w-48">
                  <span className="font-medium">{m.obreiroNome}</span>
                  <span className="block font-mono text-xs text-muted-foreground">
                    PLACET {m.placet}
                  </span>
                </span>
                {m.tipo === "inativar" ? (
                  <span className="flex items-center gap-2">
                    <StatusChip variant="em-dia">inativação</StatusChip>
                    <span className="text-muted-foreground">
                      deixa de gerar mensalidade (dívida preservada)
                    </span>
                  </span>
                ) : (
                  <span className="flex items-center gap-2">
                    <StatusChip variant="aviso">troca</StatusChip>
                    <span className="text-muted-foreground">
                      passa a{" "}
                      <b className="text-foreground">{m.novoRelLabel}</b> ·{" "}
                      {formatBRL(
                        (m.novoLoja ?? 0) +
                          (m.novoAgape ?? 0) +
                          (m.novoFesta ?? 0),
                      )}
                      /mês
                    </span>
                  </span>
                )}
                <span className="ml-auto text-xs text-muted-foreground">
                  efetivo {formatCompetencia(m.efetivoEm)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {/* Histórico de competências */}
      <div className="space-y-3">
        <h2 className="text-sm font-semibold tracking-tight">
          Histórico de competências
        </h2>
        <DataTable
          columns={historicoColumns}
          data={historico}
          getRowKey={(g) => g.id}
          emptyLabel="Nenhuma competência gerada ainda."
        />
      </div>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        destructive
        title={`Gerar competência ${formatCompetenciaLongo(competencia)}?`}
        description={previaDescricao}
        confirmLabel="Gerar competência"
        onConfirm={gerar}
      />

      <ConfirmDialog
        open={desfazerOpen}
        onOpenChange={setDesfazerOpen}
        destructive
        title={`Desfazer a geração de ${formatCompetenciaLongo(competencia)}?`}
        description={desfazerDescricao}
        confirmLabel="Desfazer geração"
        onConfirm={confirmarDesfazer}
      />
    </div>
  );
}
