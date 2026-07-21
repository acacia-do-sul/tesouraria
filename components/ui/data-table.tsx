"use client";

import { ArrowDown, ArrowUp, ChevronsUpDown, Search } from "lucide-react";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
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

/** Chip de filtro (segmentado). O primeiro chip é o ativo por padrão. */
export type FilterChip<T> = {
  key: string;
  label: string;
  /** Mantém a linha quando retorna true. */
  predicate: (row: T) => boolean;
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
  /** Chips de filtro (ex.: Todas/Entradas/Saídas/Sem obreiro). */
  filters?: FilterChip<T>[];
  /** Habilita paginação por scroll infinito, revelando `pageSize` por lote. */
  pageSize?: number;
  /** Linha fixa renderizada no topo do corpo (ex.: novo lançamento inline). */
  leadingRow?: React.ReactNode;
  /** Se retornar conteúdo, substitui a `<tr>` inteira daquela linha (edição
   * inline). Deve renderizar um `<tr>` com as células alinhadas às colunas. */
  editRow?: (row: T) => React.ReactNode | null;
  /** Rodapé (`<tfoot>`) com as linhas filtradas/ordenadas (todas, não só a
   * página visível) — ex.: uma linha de total. Deve renderizar `<tr>`(s) com as
   * células alinhadas às colunas. */
  footer?: (rows: T[]) => React.ReactNode;
  /** Offset (px) para o sticky da barra/cabeçalho — use quando há uma barra de
   * filtros própria acima da tabela (ela informa a própria altura). */
  stickyTop?: number;
};

type SortState = { key: string; dir: "asc" | "desc" } | null;

/**
 * Tabela global ordenável (por qualquer coluna) + busca por texto.
 * Ticket 05: ordenação + busca. Ticket 08: chips de filtro, scroll infinito
 * (`pageSize`) e linha fixa de topo (`leadingRow`) — todos opcionais e
 * retrocompatíveis (cadastros/obreiros continuam usando sem essas props).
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
  filters,
  pageSize,
  leadingRow,
  editRow,
  footer,
  stickyTop = 0,
}: DataTableProps<T>) {
  const headTop = stickyTop + 52; // barra (busca/chips) ≈ 52px
  const [sort, setSort] = useState<SortState>(null);
  const [query, setQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<string | null>(
    filters?.[0]?.key ?? null,
  );
  const [visibleCount, setVisibleCount] = useState(
    pageSize ?? Number.POSITIVE_INFINITY,
  );
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  const rows = useMemo(() => {
    let out = data;
    if (filters && activeFilter) {
      const chip = filters.find((f) => f.key === activeFilter);
      if (chip) out = out.filter(chip.predicate);
    }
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
  }, [data, columns, sort, query, searchText, filters, activeFilter]);

  // Reinicia a paginação quando o conjunto filtrado/ordenado muda.
  // biome-ignore lint/correctness/useExhaustiveDependencies: reset on view change
  useEffect(() => {
    if (pageSize) setVisibleCount(pageSize);
  }, [pageSize, query, sort, activeFilter]);

  const paginated = pageSize ? rows.slice(0, visibleCount) : rows;
  const hasMore = pageSize ? rows.length > paginated.length : false;

  // Scroll infinito: revela o próximo lote ao aproximar-se do sentinela.
  useEffect(() => {
    if (!hasMore || !pageSize) return;
    const el = sentinelRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisibleCount((c) => c + pageSize);
        }
      },
      { rootMargin: "160px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [hasMore, pageSize]);

  function toggleSort(key: string) {
    setSort((prev) =>
      prev?.key === key
        ? prev.dir === "asc"
          ? { key, dir: "desc" }
          : null
        : { key, dir: "asc" },
    );
  }

  const colCount = columns.length + (rowActions ? 1 : 0);
  const vazio = paginated.length === 0 && !leadingRow;

  return (
    <div className="space-y-3">
      <div
        className="sticky z-30 flex flex-wrap items-center gap-2 bg-background py-1"
        style={{ top: stickyTop }}
      >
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
        {filters && filters.length > 0 ? (
          <div className="flex overflow-hidden rounded-md border">
            {filters.map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => setActiveFilter(f.key)}
                className={cn(
                  "whitespace-nowrap px-3 py-2 text-sm",
                  activeFilter === f.key
                    ? "bg-primary text-primary-foreground"
                    : "hover:bg-muted",
                )}
              >
                {f.label}
              </button>
            ))}
          </div>
        ) : null}
        {toolbar}
      </div>

      <div className="rounded-xl border">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-muted-foreground">
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={cn(
                    "sticky z-20 border-b bg-muted px-4 py-2.5 font-medium",
                    col.align === "right" && "text-right",
                    col.className,
                  )}
                  style={{ top: headTop }}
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
              {rowActions ? (
                <th
                  className="sticky z-20 w-10 border-b bg-muted px-2"
                  style={{ top: headTop }}
                />
              ) : null}
            </tr>
          </thead>
          <tbody>
            {leadingRow}
            {vazio ? (
              <tr>
                <td
                  colSpan={colCount}
                  className="px-4 py-10 text-center text-muted-foreground"
                >
                  {emptyLabel}
                </td>
              </tr>
            ) : (
              paginated.map((row) => {
                const edit = editRow?.(row);
                if (edit) return <Fragment key={getRowKey(row)}>{edit}</Fragment>;
                return (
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
                        : String(
                            (row as Record<string, unknown>)[col.key] ?? "",
                          )}
                    </td>
                  ))}
                    {rowActions ? (
                      <td className="px-2 text-right">{rowActions(row)}</td>
                    ) : null}
                  </tr>
                );
              })
            )}
          </tbody>
          {footer && !vazio ? <tfoot>{footer(rows)}</tfoot> : null}
        </table>
      </div>

      {hasMore ? (
        <>
          <div ref={sentinelRef} className="h-2" />
          <p className="text-center text-xs text-muted-foreground">
            carregando mais… <b>{paginated.length}</b> de {rows.length}
          </p>
        </>
      ) : null}
    </div>
  );
}

function SortIcon({ state }: { state: "asc" | "desc" | null }) {
  if (state === "asc") return <ArrowUp className="size-3.5" />;
  if (state === "desc") return <ArrowDown className="size-3.5" />;
  return <ChevronsUpDown className="size-3.5 opacity-40" />;
}
