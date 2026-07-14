"use client";

import { CalendarClock, ChevronLeft, Minus, Pencil, Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Money } from "@/components/ui/money";
import { StatusChip } from "@/components/ui/status-chip";
import type {
  AgendamentoItem,
  ContaOption,
  EntradaLivre,
  ObreiroFicha,
  RelacionamentoOption,
} from "@/features/obreiros/queries";
import type { LinhaExtrato } from "@/lib/ledger";
import { formatBRL } from "@/lib/money";
import { AdjPanel } from "./adj-panel";
import { AgendamentosList } from "./agendamentos-list";
import { DadosCadastrais } from "./dados-cadastrais";
import { EditarObreiroModal } from "./editar-obreiro-modal";
import { ExtratoList } from "./extrato-list";
import { PayPanel } from "./pay-panel";
import { SchedPanel } from "./sched-panel";

type Panel = "pay" | "adj" | "sched" | null;

function initials(nome: string) {
  return nome
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
}

export function Ficha({
  obreiro,
  saldo,
  extrato,
  agendamentos,
  relacionamentos,
  entradasLivres,
  contas,
}: {
  obreiro: ObreiroFicha;
  saldo: number;
  extrato: LinhaExtrato[];
  agendamentos: AgendamentoItem[];
  relacionamentos: RelacionamentoOption[];
  entradasLivres: EntradaLivre[];
  contas: ContaOption[];
}) {
  const [panel, setPanel] = useState<Panel>(null);
  const [editarOpen, setEditarOpen] = useState(false);
  const fechar = () => setPanel(null);
  const sugestao = Math.abs(Math.min(saldo, 0)) || obreiro.mensalidade;

  const estado =
    saldo < 0 ? (
      <StatusChip variant="deve">deve à Loja</StatusChip>
    ) : saldo > 0 ? (
      <StatusChip variant="credito">crédito</StatusChip>
    ) : (
      <StatusChip variant="em-dia">em dia</StatusChip>
    );

  return (
    <div className="space-y-4 p-6">
      <Link
        href="/obreiros"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="size-4" /> Obreiros
      </Link>

      {/* Cabeçalho */}
      <div className="flex items-center gap-4 rounded-xl border bg-card p-5">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-secondary text-sm font-semibold text-secondary-foreground">
          {initials(obreiro.nome)}
        </span>
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-semibold tracking-tight">
              {obreiro.nome}
            </h2>
            <button
              type="button"
              onClick={() => setEditarOpen(true)}
              className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
              title="Editar nome e PLACET"
            >
              <Pencil className="size-3" /> editar
            </button>
          </div>
          <div className="mt-1 flex items-center gap-2 text-sm text-muted-foreground">
            <span className="font-mono">PLACET {obreiro.placet}</span> ·
            <span>{obreiro.relLabel}</span>
            <StatusChip
              variant={obreiro.status === "Ativo" ? "credito" : "em-dia"}
            >
              {obreiro.status}
            </StatusChip>
          </div>
        </div>
        <div className="text-right">
          <div className="text-xs text-muted-foreground">Saldo (derivado)</div>
          <div className="text-2xl font-semibold">
            <Money centavos={saldo} colorBySign />
          </div>
          <div className="mt-1">{estado}</div>
        </div>
      </div>

      {/* Barra de 2 ações */}
      <div className="flex gap-2">
        <Button
          onClick={() => setPanel(panel === "pay" ? null : "pay")}
          className="gap-1.5"
        >
          <Plus className="size-4" /> Registrar pagamento
        </Button>
        <Button
          variant="outline"
          onClick={() => setPanel(panel === "adj" ? null : "adj")}
          className="gap-1.5"
        >
          <Minus className="size-4" /> Ajuste
        </Button>
      </div>

      {panel === "pay" ? (
        <PayPanel
          obreiroId={obreiro.id}
          sugestaoCentavos={sugestao}
          entradasLivres={entradasLivres}
          contas={contas}
          onClose={fechar}
        />
      ) : null}
      {panel === "adj" ? (
        <AdjPanel obreiroId={obreiro.id} onClose={fechar} />
      ) : null}
      {panel === "sched" ? (
        <SchedPanel
          obreiroId={obreiro.id}
          relacionamentoAtualId={obreiro.relacionamentoId}
          relacionamentos={relacionamentos}
          onClose={fechar}
        />
      ) : null}

      {/* Grid de 2 colunas */}
      <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
        <ExtratoList extrato={extrato} />
        <div className="flex flex-col gap-4">
          <DadosCadastrais
            id={obreiro.id}
            grau={obreiro.grau}
            status={obreiro.status}
            contato={obreiro.contato}
            nascimento={obreiro.nascimento}
            ingresso={obreiro.ingresso}
          />
          <div className="rounded-xl border">
            <div className="border-b px-4 py-3">
              <h3 className="text-sm font-semibold">
                Relacionamento &amp; cobrança
              </h3>
            </div>
            <div className="space-y-2 px-4 py-3 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Vigente</span>
                <span>{obreiro.relLabel}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Mensalidade</span>
                <span className="tabular">
                  {formatBRL(obreiro.mensalidade)}
                  <span className="text-muted-foreground"> /mês</span>
                </span>
              </div>
              <Button
                variant="outline"
                size="sm"
                className="mt-2 w-full gap-1.5"
                onClick={() => setPanel("sched")}
              >
                <CalendarClock className="size-4" /> Agendar troca / inativação
              </Button>
              <p className="text-center text-xs text-muted-foreground">
                Trocar relacionamento é <b>agendamento</b>, não edição.
              </p>
            </div>
          </div>
          <AgendamentosList
            obreiroId={obreiro.id}
            agendamentos={agendamentos}
          />
        </div>
      </div>

      <EditarObreiroModal
        open={editarOpen}
        onOpenChange={setEditarOpen}
        id={obreiro.id}
        nome={obreiro.nome}
        placet={obreiro.placet}
      />
    </div>
  );
}
