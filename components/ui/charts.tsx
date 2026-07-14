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

/** Donut com total no centro e tooltip por fatia no hover. */
export function Donut({
  data,
  size = 140,
  thickness = 18,
  formatValue = (n) => String(n),
  centerTop,
  centerBottom,
  className,
}: {
  data: Slice[];
  size?: number;
  thickness?: number;
  formatValue?: (n: number) => string;
  centerTop?: ReactNode;
  centerBottom?: ReactNode;
  className?: string;
}) {
  const { ref, tip, move, hide } = useTooltip();
  const total = data.reduce((a, d) => a + d.value, 0);
  const denom = total || 1;
  const r = (size - thickness) / 2;
  const c = 2 * Math.PI * r;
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
                className="cursor-pointer transition-[stroke-width] hover:[stroke-width:var(--hw)]"
                style={{ "--hw": `${thickness + 4}px` } as React.CSSProperties}
                onMouseMove={move(
                  <span>
                    <b>{d.label}</b> · {formatValue(d.value)} ·{" "}
                    {Math.round(frac * 100)}%
                  </span>,
                )}
                onMouseLeave={hide}
              />
            );
            offset += dash;
            return seg;
          })}
        </g>
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-lg font-semibold tabular leading-none">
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
 * Barras verticais com **escala uniforme** (viewBox único), rótulo do mês
 * embaixo, valor no topo de cada barra e tooltip no hover. Suporta negativos.
 */
export function Bars({
  data,
  width = 320,
  height = 168,
  formatValue = (n) => String(n),
  className,
}: {
  data: Bar[];
  width?: number;
  height?: number;
  formatValue?: (n: number) => string;
  className?: string;
}) {
  const { ref, tip, move, hide } = useTooltip();
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(...data.map((d) => Math.abs(d.value)), 1) * 1.2;
  const n = data.length || 1;
  const slot = width / n;
  const bw = Math.min(slot * 0.5, 46);

  const padTop = 16;
  const padBottom = 20;
  const hasNeg = data.some((d) => d.value < 0);
  const zeroY = hasNeg ? padTop + (height - padTop - padBottom) * 0.6 : height - padBottom;
  const scale = (hasNeg ? Math.max(zeroY - padTop, height - padBottom - zeroY) : height - padBottom - padTop) / max;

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
        <line
          x1={0}
          y1={zeroY}
          x2={width}
          y2={zeroY}
          stroke="var(--border)"
          strokeWidth={1}
        />
        {data.map((d, i) => {
          const h = Math.abs(d.value) * scale;
          const x = i * slot + (slot - bw) / 2;
          const y = d.value >= 0 ? zeroY - h : zeroY;
          const cx = i * slot + slot / 2;
          return (
            <g
              key={d.label}
              onMouseMove={move(
                <span>
                  <b>{d.label}</b> · {formatValue(d.value)}
                </span>,
              )}
              onMouseEnter={() => setHover(i)}
            >
              {/* área de hover cobrindo o slot inteiro */}
              <rect x={i * slot} y={padTop} width={slot} height={height - padTop} fill="transparent" />
              <rect
                x={x}
                y={y}
                width={bw}
                height={h}
                rx={3}
                fill={d.value >= 0 ? "var(--chart-1)" : "var(--deve)"}
                opacity={hover === null || hover === i ? 1 : 0.45}
              />
              {/* valor no topo (ou abaixo, se negativo) */}
              <text
                x={cx}
                y={d.value >= 0 ? y - 4 : y + h + 11}
                textAnchor="middle"
                className="fill-muted-foreground"
                style={{ fontSize: 9 }}
              >
                {formatValue(d.value)}
              </text>
              {/* rótulo do mês */}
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
