"use client";

import { Sparkles } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Bars, Donut } from "@/components/ui/charts";
import { Modal } from "@/components/ui/modal";
import { Money } from "@/components/ui/money";
import { StatusChip } from "@/components/ui/status-chip";
import type { DashboardData, MovLite } from "@/features/dashboard/queries";
import { formatCompetenciaLongo, isoDateToBR } from "@/lib/dates";
import { formatBRL, formatBRLCompact } from "@/lib/money";
import { KpiCard } from "./kpi-card";

type ObreiroItem = DashboardData["obreiros"][number];

const CHART_COLORS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
  "#8459b3",
  "#667085",
];

function mesCurto(mes: string) {
  return `${mes.slice(5, 7)}/${mes.slice(2, 4)}`;
}

type DetailModal =
  | { kind: "movs"; title: string; rows: MovLite[] }
  | { kind: "obreiros"; title: string; rows: ObreiroItem[] }
  | null;

export function Dashboard({ data }: { data: DashboardData }) {
  const router = useRouter();
  const [modal, setModal] = useState<DetailModal>(null);

  const devedores = [...data.obreiros]
    .filter((o) => o.saldo < 0)
    .sort((a, b) => a.saldo - b.saldo);
  const quemDeve = devedores.slice(0, 8);

  const relSlices = data.obreirosPorRelacionamento.map((r, i) => ({
    label: r.label,
    value: r.value,
    color: CHART_COLORS[i % CHART_COLORS.length],
  }));
  const periodoSlices = [
    { label: "Entradas", value: data.entradas, color: "var(--ok)" },
    { label: "Saídas", value: data.saidas, color: "var(--deve)" },
  ];
  const barras = data.execCaixa.map((m) => ({
    label: mesCurto(m.mes),
    value: m.net,
  }));

  const mesDe = (iso: string) => iso.slice(0, 7);

  function abrirRelacionamento(i: number) {
    const label = relSlices[i]?.label;
    if (!label) return;
    setModal({
      kind: "obreiros",
      title: `Obreiros — ${label}`,
      rows: data.obreiros.filter(
        (o) => o.status === "Ativo" && o.relLabel === label,
      ),
    });
  }

  function abrirPeriodo(i: number) {
    const tipo = i === 0 ? "Entrada" : "Saída";
    setModal({
      kind: "movs",
      title: `${i === 0 ? "Entradas" : "Saídas"} — ${formatCompetenciaLongo(data.competencia)}`,
      rows: data.movimentacoes.filter(
        (m) => mesDe(m.data) === data.competencia && m.tipo === tipo,
      ),
    });
  }

  function abrirMes(i: number) {
    const mes = data.execCaixa[i]?.mes;
    if (!mes) return;
    setModal({
      kind: "movs",
      title: `Movimentações — ${formatCompetenciaLongo(mes)}`,
      rows: data.movimentacoes.filter((m) => mesDe(m.data) === mes),
    });
  }

  return (
    <div className="space-y-4 p-6">
      {/* Filtro de mês (contextual, só o Dashboard) */}
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold tracking-tight">
          Visão da Loja — {formatCompetenciaLongo(data.competencia)}
        </h1>
        <input
          type="month"
          value={data.competencia}
          onChange={(e) =>
            e.target.value && router.push(`/?mes=${e.target.value}`)
          }
          className="h-9 rounded-md border border-input bg-transparent px-3 text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        />
      </div>

      {/* Faixa de aviso: gerar competência */}
      {!data.jaGerada ? (
        <div className="flex items-center gap-3 rounded-xl border border-aviso/30 bg-aviso-soft px-4 py-3">
          <Sparkles className="size-4 text-aviso" />
          <span className="flex-1 text-sm">
            A competência <b>{formatCompetenciaLongo(data.competencia)}</b>{" "}
            ainda não foi gerada.
          </span>
          <Link
            href={`/geracao?comp=${data.competencia}`}
            className="rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            Gerar competência
          </Link>
        </div>
      ) : null}

      {/* KPIs clicáveis */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="A receber"
          href="/obreiros"
          value={<Money centavos={data.aReceber} />}
          footer="soma das dívidas dos obreiros"
        />
        <KpiCard
          label="Inadimplentes"
          href="/obreiros"
          value={data.inadimplentes}
          footer="obreiros com saldo negativo"
        />
        <KpiCard
          label="Saldo consolidado"
          href="/cadastros/contas"
          value={<Money centavos={data.saldoConsolidado} />}
          footer="abertura + movimentações ao vivo"
        />
        <KpiCard
          label="Entradas − Saídas do mês"
          href="/movimentacoes"
          value={<Money centavos={data.mesNet} colorBySign />}
          sparkline={data.mesNetSeries}
          footer={
            data.deltaMes === null ? (
              "no mês selecionado"
            ) : (
              <span className={data.deltaMes >= 0 ? "text-ok" : "text-deve"}>
                {data.deltaMes >= 0 ? "▲" : "▼"}{" "}
                {formatBRL(Math.abs(data.deltaMes))} vs. mês anterior
              </span>
            )
          }
        />
      </div>

      {/* Gráficos (clique abre o detalhe) */}
      <div className="grid gap-4 lg:grid-cols-3">
        <ChartCard
          title="Obreiros por relacionamento"
          caption="quadro ativo · clique para ver"
        >
          <div className="flex items-center gap-4">
            <Donut
              data={relSlices}
              formatValue={(n) => `${n}`}
              centerTop={relSlices.reduce((a, s) => a + s.value, 0)}
              centerBottom="ativos"
              onSliceClick={abrirRelacionamento}
            />
            <Legend
              items={relSlices.map((s, i) => ({
                label: s.label,
                color: s.color,
                value: String(s.value),
                onClick: () => abrirRelacionamento(i),
              }))}
            />
          </div>
        </ChartCard>

        <ChartCard
          title="Saldo do período"
          caption="entradas × saídas do mês · clique para ver"
        >
          <div className="flex items-center gap-4">
            <Donut
              data={periodoSlices}
              formatValue={formatBRL}
              centerTop={<Money centavos={data.mesNet} colorBySign />}
              centerBottom="resultado"
              onSliceClick={abrirPeriodo}
            />
            <Legend
              items={periodoSlices.map((s, i) => ({
                label: s.label,
                color: s.color,
                value: formatBRL(s.value),
                onClick: () => abrirPeriodo(i),
              }))}
            />
          </div>
        </ChartCard>

        <ChartCard
          title="Execução de caixa"
          caption="resultado por mês · clique para ver"
        >
          <Bars
            data={barras}
            formatValue={formatBRL}
            formatLabel={formatBRLCompact}
            onBarClick={abrirMes}
          />
        </ChartCard>
      </div>

      {/* Quem está devendo */}
      <div className="rounded-xl border">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <h3 className="text-sm font-semibold">Quem está devendo</h3>
          {devedores.length > 0 ? (
            <button
              type="button"
              onClick={() =>
                setModal({
                  kind: "obreiros",
                  title: `Quem está devendo (${devedores.length})`,
                  rows: devedores,
                })
              }
              className="text-xs font-medium text-primary hover:underline"
            >
              Ver todos ({devedores.length})
            </button>
          ) : null}
        </div>
        {quemDeve.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-muted-foreground">
            Ninguém devendo. 🎉
          </p>
        ) : (
          <div className="divide-y">
            {quemDeve.map((o) => (
              <Link
                key={o.id}
                href={`/obreiros/${o.id}`}
                className="flex items-center justify-between px-4 py-2.5 text-sm hover:bg-muted/40"
              >
                <span>
                  {o.nome}
                  <span className="ml-2 font-mono text-xs text-muted-foreground">
                    PLACET {o.placet}
                  </span>
                </span>
                <span className="flex items-center gap-2">
                  <Money centavos={o.saldo} colorBySign />
                  <StatusChip variant="deve">deve</StatusChip>
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>

      <DetailModalView modal={modal} onClose={() => setModal(null)} />
    </div>
  );
}

function DetailModalView({
  modal,
  onClose,
}: {
  modal: DetailModal;
  onClose: () => void;
}) {
  if (!modal) return null;

  return (
    <Modal
      open={true}
      onOpenChange={(o) => !o && onClose()}
      title={modal.title}
      className="max-w-2xl"
    >
      <div className="max-h-[60vh] overflow-auto rounded-lg border">
        {modal.kind === "movs" ? (
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-muted/60 text-left text-xs text-muted-foreground">
              <tr>
                <th className="px-3 py-2 font-medium">Data</th>
                <th className="px-3 py-2 font-medium">Descrição</th>
                <th className="px-3 py-2 font-medium">Conta</th>
                <th className="px-3 py-2 text-right font-medium">Valor</th>
              </tr>
            </thead>
            <tbody>
              {modal.rows.length === 0 ? (
                <EmptyRow cols={4} />
              ) : (
                modal.rows.map((m) => (
                  <tr key={m.id} className="border-t">
                    <td className="whitespace-nowrap px-3 py-2 font-mono text-xs text-muted-foreground">
                      {isoDateToBR(m.data)}
                    </td>
                    <td className="px-3 py-2">{m.descricao ?? "—"}</td>
                    <td className="px-3 py-2 text-muted-foreground">
                      {m.contaNome}
                    </td>
                    <td className="px-3 py-2 text-right">
                      <Money centavos={m.valor} colorBySign />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        ) : (
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-muted/60 text-left text-xs text-muted-foreground">
              <tr>
                <th className="px-3 py-2 font-medium">Obreiro</th>
                <th className="px-3 py-2 font-medium">Relacionamento</th>
                <th className="px-3 py-2 text-right font-medium">Saldo</th>
              </tr>
            </thead>
            <tbody>
              {modal.rows.length === 0 ? (
                <EmptyRow cols={3} />
              ) : (
                modal.rows.map((o) => (
                  <tr key={o.id} className="border-t hover:bg-muted/30">
                    <td className="px-3 py-2">
                      <Link
                        href={`/obreiros/${o.id}`}
                        className="font-medium hover:underline"
                      >
                        {o.nome}
                      </Link>
                      <span className="ml-2 font-mono text-xs text-muted-foreground">
                        {o.placet}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-muted-foreground">
                      {o.relLabel}
                    </td>
                    <td className="px-3 py-2 text-right">
                      <Money centavos={o.saldo} colorBySign />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}
      </div>
    </Modal>
  );
}

function EmptyRow({ cols }: { cols: number }) {
  return (
    <tr>
      <td
        colSpan={cols}
        className="px-3 py-8 text-center text-muted-foreground"
      >
        Nada aqui.
      </td>
    </tr>
  );
}

function ChartCard({
  title,
  caption,
  children,
}: {
  title: string;
  caption: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border bg-card p-4">
      <div className="mb-3">
        <h3 className="text-sm font-semibold">{title}</h3>
        <span className="text-xs text-muted-foreground">{caption}</span>
      </div>
      {children}
    </div>
  );
}

function Legend({
  items,
}: {
  items: {
    label: string;
    color: string;
    value: string;
    onClick?: () => void;
  }[];
}) {
  return (
    <ul className="flex-1 space-y-1 text-xs">
      {items.map((it) => (
        <li key={it.label}>
          <button
            type="button"
            onClick={it.onClick}
            className="flex w-full items-center gap-2 rounded px-1 py-0.5 text-left hover:bg-muted"
          >
            <span
              className="size-2.5 shrink-0 rounded-sm"
              style={{ background: it.color }}
            />
            <span className="flex-1 truncate text-muted-foreground">
              {it.label}
            </span>
            <span className="tabular font-medium">{it.value}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
