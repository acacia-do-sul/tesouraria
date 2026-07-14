import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const statusChipVariants = cva(
  "inline-flex items-center gap-1 rounded-[7px] px-2 py-0.5 text-xs font-medium ring-1 ring-inset",
  {
    variants: {
      variant: {
        deve: "bg-deve-soft text-deve ring-deve/20",
        credito: "bg-ok-soft text-ok ring-ok/20",
        "em-dia": "bg-muted text-muted-foreground ring-border",
        entrada: "bg-ok-soft text-ok ring-ok/20",
        saida: "bg-deve-soft text-deve ring-deve/20",
        aviso: "bg-aviso-soft text-aviso ring-aviso/20",
        info: "bg-info-soft text-info ring-info/20",
      },
    },
    defaultVariants: { variant: "em-dia" },
  },
);

export type StatusChipProps = React.ComponentProps<"span"> &
  VariantProps<typeof statusChipVariants>;

/**
 * Rótulo semântico financeiro (deve / crédito / em dia / entrada / saída…).
 * Consome os tokens do eixo semântico, separado do acento (ticket 07).
 */
export function StatusChip({ className, variant, ...props }: StatusChipProps) {
  return (
    <span className={cn(statusChipVariants({ variant }), className)} {...props} />
  );
}
