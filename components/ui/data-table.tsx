"use client";

import { ArrowDown, ArrowUp, ChevronsUpDown, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export type Column<T> = {
  key: string;
  label: string;
  /** Conteúdo da célula (default: String(row[key])). */
  render?: (row: T) => React.ReactNode;
  /** Valor usado na ordenação (default: row[key]). */
  sortValue?: (row: T) => string | number;
  sortable?: boolean;
  align?: "left" | "right";
  className?: string;
};

type DataTableProps<T> = {
  columns: Column<T>[];
  data: T[];
  getRowKey: (row: T) => string | number;
  /** Texto pesquisável de uma linha (habilita a busca se presente). */
  searchText?: (row: T) => string;
  searchPlaceholder?: string;
  /** Ações por linha (ex.: menu ⋯). */
  rowActions?: (row: T) => React.ReactNode;
  /** Conteúdo à direita da barra de busca (ex.: botão Novo). */
  toolbar?: React.ReactNode;
  emptyLabel?: string;
};

type SortState = { key: string; dir: "asc" | "desc" } | null;

/**
 * Tabela global ordenável (por qualquer coluna) + busca por texto.
 * Base do ticket 05; chips e scroll infinito entram no ticket 08.
 */
export function DataTable<T>({
  columns,
  data,
  getRowKey,
  searchText,
  searchPlaceholder = "Buscar…",
  rowActions,
  toolbar,
  emptyLabel = "Nada por aqui ainda.",
}: DataTableProps<T>) {
  const [sort, setSort] = useState<SortState>(null);
  const [query, setQuery] = useState("");

  const rows = useMemo(() => {
    let out = data;
    if (searchText && query.trim()) {
      const q = query.trim().toLowerCase();
      out = out.filter((r) => searchText(r).toLowerCase().includes(q));
    }
    if (sort) {
      const col = columns.find((c) => c.key === sort.key);
      if (col) {
        const val = (r: T) =>
          col.sortValue?.(r) ?? (r as Record<string, unknown>)[col.key];
        out = [...out].sort((a, b) => {
          const va = val(a) as string | number;
          const vb = val(b) as string | number;
          const cmp =
            typeof va === "number" && typeof vb === "number"
              ? va - vb
              : String(va).localeCompare(String(vb), "pt-BR");
          return sort.dir === "asc" ? cmp : -cmp;
        });
      }
    }
    return out;
  }, [data, columns, sort, query, searchText]);

  function toggleSort(key: string) {
    setSort((prev) =>
      prev?.key === key
        ? prev.dir === "asc"
          ? { key, dir: "desc" }
          : null
        : { key, dir: "asc" },
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        {searchText ? (
          <div className="relative max-w-xs flex-1">
            <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={searchPlaceholder}
              className="pl-8"
            />
          </div>
        ) : (
          <div className="flex-1" />
        )}
        {toolbar}
      </div>

      <div className="overflow-x-auto rounded-xl border">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={cn(
                    "px-4 py-2.5 font-medium",
                    col.align === "right" && "text-right",
                    col.className,
                  )}
                >
                  {col.sortable !== false ? (
                    <button
                      type="button"
                      onClick={() => toggleSort(col.key)}
                      className={cn(
                        "inline-flex items-center gap-1 hover:text-foreground",
                        col.align === "right" && "flex-row-reverse",
                      )}
                    >
                      {col.label}
                      <SortIcon
                        state={sort?.key === col.key ? sort.dir : null}
                      />
                    </button>
                  ) : (
                    col.label
                  )}
                </th>
              ))}
              {rowActions ? <th className="w-10 px-2" /> : null}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length + (rowActions ? 1 : 0)}
                  className="px-4 py-10 text-center text-muted-foreground"
                >
                  {emptyLabel}
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr
                  key={getRowKey(row)}
                  className="border-b last:border-0 hover:bg-muted/30"
                >
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={cn(
                        "px-4 py-2.5",
                        col.align === "right" && "text-right",
                        col.className,
                      )}
                    >
                      {col.render
                        ? col.render(row)
                        : String((row as Record<string, unknown>)[col.key] ?? "")}
                    </td>
                  ))}
                  {rowActions ? (
                    <td className="px-2 text-right">{rowActions(row)}</td>
                  ) : null}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function SortIcon({ state }: { state: "asc" | "desc" | null }) {
  if (state === "asc") return <ArrowUp className="size-3.5" />;
  if (state === "desc") return <ArrowDown className="size-3.5" />;
  return <ChevronsUpDown className="size-3.5 opacity-40" />;
}
