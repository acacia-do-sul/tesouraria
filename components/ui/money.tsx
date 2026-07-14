import { cn } from "@/lib/utils";
import { formatBRL } from "@/lib/money";

type MoneyProps = {
  /** Valor em centavos inteiros (ADR-0005). */
  centavos: number;
  /** Colore por sinal: negativo = deve (vermelho), positivo = crédito (verde). */
  colorBySign?: boolean;
  className?: string;
};

/** Exibe um valor monetário (centavos) como `R$ X,00`, com números tabulares. */
export function Money({ centavos, colorBySign = false, className }: MoneyProps) {
  const color = colorBySign
    ? centavos < 0
      ? "text-deve"
      : centavos > 0
        ? "text-ok"
        : "text-muted-foreground"
    : undefined;
  return (
    <span className={cn("tabular tracking-tight", color, className)}>
      {formatBRL(centavos)}
    </span>
  );
}
