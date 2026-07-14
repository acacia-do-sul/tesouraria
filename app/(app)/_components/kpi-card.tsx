import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { Sparkline } from "@/components/ui/charts";

/** Card de KPI clicável (drill para a tela de detalhe) com sparkline opcional. */
export function KpiCard({
  label,
  value,
  href,
  footer,
  sparkline,
}: {
  label: string;
  value: React.ReactNode;
  href: string;
  footer?: React.ReactNode;
  sparkline?: number[];
}) {
  return (
    <Link
      href={href}
      className="group block rounded-xl border bg-card p-4 transition hover:border-primary/40 hover:shadow-sm"
    >
      <div className="flex items-center justify-between">
        <span className="text-xs text-muted-foreground">{label}</span>
        <ArrowUpRight className="size-3.5 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
      </div>
      <div className="mt-1.5 text-2xl font-semibold tracking-tight">
        {value}
      </div>
      <div className="mt-1.5 flex h-7 items-end justify-between gap-2">
        <span className="text-xs text-muted-foreground">{footer}</span>
        {sparkline && sparkline.length >= 2 ? (
          <Sparkline data={sparkline} />
        ) : null}
      </div>
    </Link>
  );
}
