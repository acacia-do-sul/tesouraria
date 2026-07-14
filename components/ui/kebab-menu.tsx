"use client";

import { MoreHorizontal } from "lucide-react";
import type * as React from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export type KebabAction = {
  label: string;
  onSelect: () => void;
  destructive?: boolean;
  icon?: React.ReactNode;
};

/**
 * Menu de ações "⋯" (fecha ao clicar fora / Esc — do Radix).
 * Usado nas linhas de tabela (ex.: desfazer atribuição em Movimentações).
 */
export function KebabMenu({
  actions,
  label = "Ações",
}: {
  actions: KebabAction[];
  label?: string;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="size-7 text-muted-foreground"
          aria-label={label}
        >
          <MoreHorizontal className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {actions.map((a) => (
          <DropdownMenuItem
            key={a.label}
            onSelect={a.onSelect}
            variant={a.destructive ? "destructive" : "default"}
          >
            {a.icon}
            {a.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
