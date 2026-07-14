"use client";

import * as React from "react";
import { Input } from "@/components/ui/input";

function maskDate(raw: string): string {
  const d = raw.replace(/\D/g, "").slice(0, 8);
  const parts = [d.slice(0, 2), d.slice(2, 4), d.slice(4, 8)].filter(Boolean);
  return parts.join("/");
}

function maskCurrency(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits === "") return "";
  const centavos = Number(digits);
  return (centavos / 100).toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

const MASKS = { date: maskDate, currency: maskCurrency } as const;

type MaskedInputProps = Omit<
  React.ComponentProps<typeof Input>,
  "value" | "onChange"
> & {
  mask: keyof typeof MASKS;
  value?: string;
  onValueChange?: (value: string) => void;
};

/**
 * Input com máscara na entrada (ADR-0006 / ticket 07).
 * - `date`: `dd/mm/aaaa`. - `currency`: `1.234,56` (a partir de centavos digitados).
 * Guarda/entrega sempre a string mascarada; a conversão para ISO/centavos é
 * responsabilidade da borda (lib/dates, lib/money).
 */
export function MaskedInput({
  mask,
  value,
  onValueChange,
  inputMode,
  ...props
}: MaskedInputProps) {
  const apply = MASKS[mask];
  return (
    <Input
      inputMode={inputMode ?? "numeric"}
      value={value === undefined ? undefined : apply(value)}
      onChange={(e) => onValueChange?.(apply(e.target.value))}
      {...props}
    />
  );
}
