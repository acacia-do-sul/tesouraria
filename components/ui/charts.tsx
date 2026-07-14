"use client";

import { type ReactNode, useRef, useState } from "react";
import { cn } from "@/lib/utils";

const CHART_COLORS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
  "#8459b3",
  "#667085",
];

/** Tooltip flutuante compartilhado pelos gráficos (segue o cursor). */
function useTooltip() {
  const ref = useRef<HTMLDivElement>(null);
  const [tip, setTip] = useState<{ x: number; y: number; node: ReactNode } | null>(
    null,
  );
  const move = (node: ReactNode) => (e: React.MouseEvent) => {
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    setTip({ x: e.clientX - r.left, y: e.clientY - r.top, node });
  };
  const hide = () => setTip(null);
  return { ref, tip, move, hide };
}

function Tooltip({ x, y, children }: { x: number; y: number; children: ReactNode }) {
  return (
    <div
      className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-[calc(100%+8px)] whitespace-nowrap rounded-md border bg-popover px-2 py-1 text-xs shadow-md"
      style={{ left: x, top: y }}
    >
      {children}
    </div>
  );
}

export type Slice = { label: string; value: number; color?: string };

/** Donut com total contido no centro, tooltip por fatia e clique opcional. */
export function Donut({
  data,
  size = 148,
  thickness = 16,
  formatValue = (n) => String(n),
  centerTop,
  centerBottom,
  onSliceClick,
  className,
}: {
  data: Slice[];
  size?: number;
  thickness?: number;
  formatValue?: (n: number) => string;
  centerTop?: ReactNode;
  centerBottom?: ReactNode;
  onSliceClick?: (index: number) => void;
  className?: string;
}) {
  const { ref, tip, move, hide } = useTooltip();
  const total = data.reduce((a, d) => a + d.value, 0);
  const denom = total || 1;
  const r = (size - thickness) / 2;
  const c = 2 * Math.PI * r;
  const innerBox = size - thickness * 2 - 10;
  let offset = 0;

  return (
    <div
      ref={ref}
      className={cn("relative inline-block", className)}
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img">
        <g transform={`translate(${size / 2},${size / 2}) rotate(-90)`}>
          {data.map((d, i) => {
            const frac = d.value / denom;
            const dash = frac * c;
            const color = d.color ?? CHART_COLORS[i % CHART_COLORS.length];
            const seg = (
              <circle
                key={d.label}
                r={r}
                fill="none"
                stroke={color}
                strokeWidth={thickness}
                strokeDasharray={`${dash} ${c - dash}`}
                strokeDashoffset={-offset}
                className={cn(
                  "transition-[stroke-width] hover:[stroke-width:var(--hw)]",
                  onSliceClick && "cursor-pointer",
                )}
                style={{ "--hw": `${thickness + 4}px` } as React.CSSProperties}
                onMouseMove={move(
                  <span>
                    <b>{d.label}</b> · {formatValue(d.value)} ·{" "}
                    {Math.round(frac * 100)}%
                  </span>,
                )}
                onMouseLeave={hide}
                onClick={() => onSliceClick?.(i)}
              />
            );
            offset += dash;
            return seg;
          })}
        </g>
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span
          className="truncate text-center font-semibold tabular leading-none"
          style={{ maxWidth: innerBox, fontSize: 15 }}
        >
          {centerTop ?? formatValue(total)}
        </span>
        {centerBottom ? (
          <span className="mt-0.5 text-[10px] text-muted-foreground">
            {centerBottom}
          </span>
        ) : null}
      </div>
      {tip ? (
        <Tooltip x={tip.x} y={tip.y}>
          {tip.node}
        </Tooltip>
      ) : null}
    </div>
  );
}

export type Bar = { label: string; value: number };

/**
 * Barras verticais com **escala uniforme** (viewBox único). Tem **eixo Y** à
 * esquerda (ticks em formato compacto + linhas de grade horizontais), rótulo
 * do mês no eixo X, valor **compacto** no topo de cada barra (o completo vai
 * no tooltip; some quando não cabe), clique opcional e destaque no hover.
 * Suporta negativos e reserva margem para que nada estoure o viewBox/card.
 *
 * `formatLabel` (default: `formatValue`) formata tanto os ticks do eixo Y
 * quanto os rótulos no topo das barras. `axisWidth` reserva a margem esquerda
 * para os rótulos do eixo — todas as props novas são opcionais.
 */
export function Bars({
  data,
  width = 360,
  height = 184,
  formatValue = (n) => String(n),
  formatLabel,
  axisWidth = 52,
  onBarClick,
  className,
}: {
  data: Bar[];
  width?: number;
  height?: number;
  formatValue?: (n: number) => string;
  formatLabel?: (n: number) => string;
  axisWidth?: number;
  onBarClick?: (index: number) => void;
  className?: string;
}) {
  const { ref, tip, move, hide } = useTooltip();
  const [hover, setHover] = useState<number | null>(null);
  const rotulo = formatLabel ?? formatValue;

  // Margens: eixo Y à esquerda, folga à direita, rótulos de valor no topo,
  // faixa de rótulos de mês (eixo X) embaixo.
  const padLeft = axisWidth;
  const padRight = 10;
  const padTop = 18;
  const xAxisH = 20;
  const plotLeft = padLeft;
  const plotRight = width - padRight;
  const plotTop = padTop;
  const plotBottom = height - xAxisH;
  const plotW = plotRight - plotLeft;
  const plotH = plotBottom - plotTop;

  const n = data.length || 1;
  const slot = plotW / n;
  const bw = Math.min(slot * 0.5, 46);

  // Domínio simétrico proporcional: reserva `headroom` acima/abaixo para os
  // rótulos e mantém uma escala única para positivos e negativos.
  const headroom = 1.14;
  const posMax = Math.max(0, ...data.map((d) => d.value));
  const negMax = Math.max(0, ...data.map((d) => -d.value));
  const domainPos = posMax * headroom;
  const domainNeg = negMax * headroom;
  const domainTotal = domainPos + domainNeg || 1;
  const scale = plotH / domainTotal;
  const zeroY = plotTop + domainPos * scale;

  // Ticks do eixo Y (0, metade e máximo de cada lado presente), alinhados às
  // linhas de grade. Derivados da geometria para casar exatamente com o plot.
  const posSpan = (zeroY - plotTop) / scale; // valor no topo do plot
  const negSpan = (plotBottom - zeroY) / scale; // magnitude no fundo do plot
  const ticks: { v: number; y: number }[] = [];
  for (const f of [1, 0.5]) {
    if (posSpan > 0) ticks.push({ v: posSpan * f, y: zeroY - posSpan * f * scale });
  }
  ticks.push({ v: 0, y: zeroY });
  for (const f of [0.5, 1]) {
    if (negSpan > 0) ticks.push({ v: -negSpan * f, y: zeroY + negSpan * f * scale });
  }

  return (
    <div ref={ref} className={cn("relative", className)}>
      <svg
        width="100%"
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        onMouseLeave={() => {
          hide();
          setHover(null);
        }}
      >
        {/* Grade horizontal + rótulos do eixo Y */}
        {ticks.map((t) => (
          <g key={`y${t.v}`}>
            <line
              x1={plotLeft}
              y1={t.y}
              x2={plotRight}
              y2={t.y}
              stroke="var(--border)"
              strokeWidth={1}
              opacity={t.v === 0 ? 1 : 0.4}
            />
            <text
              x={plotLeft - 6}
              y={t.y + 3}
              textAnchor="end"
              className="fill-muted-foreground"
              style={{ fontSize: 9 }}
            >
              {rotulo(t.v)}
            </text>
          </g>
        ))}
        {data.map((d, i) => {
          const h = Math.abs(d.value) * scale;
          const x = plotLeft + i * slot + (slot - bw) / 2;
          const y = d.value >= 0 ? zeroY - h : zeroY;
          const cx = plotLeft + i * slot + slot / 2;
          // Rótulo de valor: acima (positivo) / abaixo (negativo) da barra,
          // mas só quando cabe na área do plot — senão fica só no tooltip.
          const labelY = d.value >= 0 ? y - 4 : y + h + 11;
          const labelFits =
            d.value >= 0 ? labelY >= plotTop + 2 : labelY <= plotBottom - 1;
          return (
            <g
              key={d.label}
              className={onBarClick ? "cursor-pointer" : undefined}
              onMouseMove={move(
                <span>
                  <b>{d.label}</b> · {formatValue(d.value)}
                </span>,
              )}
              onMouseEnter={() => setHover(i)}
              onClick={() => onBarClick?.(i)}
            >
              <rect
                x={plotLeft + i * slot}
                y={plotTop}
                width={slot}
                height={plotBottom - plotTop}
                fill="transparent"
              />
              <rect
                x={x}
                y={y}
                width={bw}
                height={h}
                rx={3}
                fill={d.value >= 0 ? "var(--chart-1)" : "var(--deve)"}
                opacity={hover === null || hover === i ? 1 : 0.45}
              />
              {labelFits ? (
                <text
                  x={cx}
                  y={labelY}
                  textAnchor="middle"
                  className="fill-muted-foreground"
                  style={{ fontSize: 9 }}
                >
                  {rotulo(d.value)}
                </text>
              ) : null}
              <text
                x={cx}
                y={height - 6}
                textAnchor="middle"
                className="fill-muted-foreground"
                style={{ fontSize: 10 }}
              >
                {d.label}
              </text>
            </g>
          );
        })}
      </svg>
      {tip ? (
        <Tooltip x={tip.x} y={tip.y}>
          {tip.node}
        </Tooltip>
      ) : null}
    </div>
  );
}

/** Sparkline — tendência compacta (KPIs). */
export function Sparkline({
  data,
  width = 96,
  height = 28,
  className,
}: {
  data: number[];
  width?: number;
  height?: number;
  className?: string;
}) {
  if (data.length < 2) return null;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const step = width / (data.length - 1);
  const points = data
    .map((v, i) => `${i * step},${height - ((v - min) / range) * height}`)
    .join(" ");
  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className={cn("block", className)}
      role="img"
      preserveAspectRatio="none"
    >
      <polyline
        points={points}
        fill="none"
        stroke="var(--primary)"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
