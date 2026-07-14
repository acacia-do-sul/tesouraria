import { cn } from "@/lib/utils";

const CHART_COLORS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
];

export type Slice = { label: string; value: number; color?: string };

/** Donut (anel fino) — proporção de categorias. */
export function Donut({
  data,
  size = 132,
  thickness = 16,
  className,
}: {
  data: Slice[];
  size?: number;
  thickness?: number;
  className?: string;
}) {
  const total = data.reduce((a, d) => a + d.value, 0) || 1;
  const r = (size - thickness) / 2;
  const c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      className={cn("block", className)}
      role="img"
    >
      <g transform={`translate(${size / 2},${size / 2}) rotate(-90)`}>
        {data.map((d, i) => {
          const frac = d.value / total;
          const dash = frac * c;
          const seg = (
            <circle
              key={d.label}
              r={r}
              fill="none"
              stroke={d.color ?? CHART_COLORS[i % CHART_COLORS.length]}
              strokeWidth={thickness}
              strokeDasharray={`${dash} ${c - dash}`}
              strokeDashoffset={-offset}
            />
          );
          offset += dash;
          return seg;
        })}
      </g>
    </svg>
  );
}

export type Bar = { label: string; value: number };

/**
 * Barras verticais com **escala uniforme** (viewBox único, sem
 * preserveAspectRatio="none" — o bug do protótipo). Suporta valores negativos.
 */
export function Bars({
  data,
  width = 320,
  height = 140,
  className,
}: {
  data: Bar[];
  width?: number;
  height?: number;
  className?: string;
}) {
  const max = Math.max(...data.map((d) => Math.abs(d.value)), 1) * 1.15;
  const n = data.length || 1;
  const slot = width / n;
  const bw = slot * 0.5;
  const hasNeg = data.some((d) => d.value < 0);
  const zeroY = hasNeg ? height * 0.6 : height;
  const scale = (hasNeg ? Math.max(zeroY, height - zeroY) : height) / max;
  return (
    <svg
      width="100%"
      viewBox={`0 0 ${width} ${height}`}
      className={cn("block", className)}
      role="img"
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
        return (
          <rect
            key={d.label}
            x={x}
            y={y}
            width={bw}
            height={h}
            rx={3}
            fill={d.value >= 0 ? "var(--chart-1)" : "var(--deve)"}
          />
        );
      })}
    </svg>
  );
}

/** Sparkline — tendência compacta (KPIs do dashboard). */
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
