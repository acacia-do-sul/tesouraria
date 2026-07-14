"use client";

import { Sparkles } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bars, Donut } from "@/components/ui/charts";
import { Money } from "@/components/ui/money";
import { StatusChip } from "@/components/ui/status-chip";
import type { DashboardData } from "@/features/dashboard/queries";
import { formatCompetenciaLongo } from "@/lib/dates";
import { formatBRL } from "@/lib/money";
import { KpiCard } from "./kpi-card";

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

export function Dashboard({ data }: { data: DashboardData }) {
  const router = useRouter();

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

      {/* Faixa de aviso: gerar competência (ligada ao estado real) */}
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

      {/* Gráficos */}
      <div className="grid gap-4 lg:grid-cols-3">
        <ChartCard title="Obreiros por relacionamento" caption="quadro ativo">
          <div className="flex items-center gap-4">
            <Donut
              data={relSlices}
              formatValue={(n) => `${n}`}
              centerTop={data.obreirosPorRelacionamento.reduce(
                (a, r) => a + r.value,
                0,
              )}
              centerBottom="ativos"
            />
            <Legend
              items={relSlices.map((s) => ({
                label: s.label,
                color: s.color,
                value: String(s.value),
              }))}
            />
          </div>
        </ChartCard>

        <ChartCard title="Saldo do período" caption="entradas × saídas do mês">
          <div className="flex items-center gap-4">
            <Donut
              data={periodoSlices}
              formatValue={formatBRL}
              centerTop={<Money centavos={data.mesNet} colorBySign />}
              centerBottom="resultado"
            />
            <Legend
              items={periodoSlices.map((s) => ({
                label: s.label,
                color: s.color,
                value: formatBRL(s.value),
              }))}
            />
          </div>
        </ChartCard>

        <ChartCard title="Execução de caixa" caption="resultado por mês">
          <Bars data={barras} formatValue={formatBRL} />
        </ChartCard>
      </div>

      {/* Quem está devendo */}
      <div className="rounded-xl border">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <h3 className="text-sm font-semibold">Quem está devendo</h3>
          <span className="text-xs text-muted-foreground">
            maiores saldos negativos
          </span>
        </div>
        {data.quemDeve.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-muted-foreground">
            Ninguém devendo. 🎉
          </p>
        ) : (
          <div className="divide-y">
            {data.quemDeve.map((o) => (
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
    </div>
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
  items: { label: string; color: string; value: string }[];
}) {
  return (
    <ul className="flex-1 space-y-1 text-xs">
      {items.map((it) => (
        <li key={it.label} className="flex items-center gap-2">
          <span
            className="size-2.5 shrink-0 rounded-sm"
            style={{ background: it.color }}
          />
          <span className="flex-1 truncate text-muted-foreground">
            {it.label}
          </span>
          <span className="tabular font-medium">{it.value}</span>
        </li>
      ))}
    </ul>
  );
}
