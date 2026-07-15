"use client";

import { RotateCcw, Upload, X } from "lucide-react";
import { type FormEvent, useMemo, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { gerarPreviaImport } from "@/features/dados/actions";
import { isoDateToBR } from "@/lib/dates";
import type { Previa, PreviaCad, PreviaMov } from "@/lib/import-previa";
import { formatBRL } from "@/lib/money";
import { cn } from "@/lib/utils";

type Aba = "mov" | "cad";

const STATUS_MOV: Record<PreviaMov["status"], { txt: string; cls: string }> = {
  novo: { txt: "Novo", cls: "bg-emerald-50 text-emerald-700" },
  novo_cad: { txt: "Novo + cadastro", cls: "bg-teal-50 text-teal-700" },
  pular: { txt: "Pular · duplicado", cls: "bg-muted text-muted-foreground" },
  filtrado: { txt: "Filtrado", cls: "bg-muted text-muted-foreground" },
};

export function ImportPanel() {
  const [previa, setPrevia] = useState<Previa | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [arquivo, setArquivo] = useState<string | null>(null);
  const [aba, setAba] = useState<Aba>("mov");
  const [excluidos, setExcluidos] = useState<Set<string>>(new Set());
  const [pending, startTransition] = useTransition();

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const file = fd.get("arquivo");
    setArquivo(file instanceof File ? file.name : null);
    startTransition(async () => {
      const res = await gerarPreviaImport(fd);
      if (res.ok) {
        setPrevia(res.previa);
        setErro(null);
        setExcluidos(new Set());
        setAba("mov");
      } else {
        setPrevia(null);
        setErro(res.erro);
      }
    });
  }

  function toggle(id: string) {
    setExcluidos((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  function reset() {
    setPrevia(null);
    setErro(null);
    setArquivo(null);
    setExcluidos(new Set());
  }

  // contadores respeitando as remoções do usuário (✕)
  const contadores = useMemo(() => {
    if (!previa) return null;
    const movAtivo = (m: PreviaMov, i: number) =>
      (m.status === "novo" || m.status === "novo_cad") &&
      !excluidos.has(`mov-${i}`);
    const cadAtivo = (c: PreviaCad, i: number) =>
      c.status === "criar" && !excluidos.has(`cad-${i}`);
    const novos = previa.movimentacoes.filter(movAtivo);
    return {
      novos: novos.length,
      atribuidas: novos.filter((m) => m.atribuicao != null).length,
      cadastros: previa.cadastros.filter(cadAtivo).length,
      duplicadas: previa.movimentacoes.filter((m) => m.status === "pular")
        .length,
      filtrados: previa.movimentacoes.filter((m) => m.status === "filtrado")
        .length,
      avisos:
        previa.movimentacoes.filter(
          (m, i) => m.aviso != null && !excluidos.has(`mov-${i}`),
        ).length + previa.cadastros.filter((c) => c.aviso != null).length,
    };
  }, [previa, excluidos]);

  const nMov = contadores?.novos ?? 0;
  const nCad = contadores?.cadastros ?? 0;

  return (
    <section className="overflow-hidden rounded-xl border bg-card shadow-sm">
      <div className="flex items-center gap-3 border-b p-4">
        <div className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Upload className="size-5" />
        </div>
        <div className="min-w-0">
          <h3 className="text-sm font-semibold">Importar planilha</h3>
          <p className="text-xs text-muted-foreground">
            Ponte de transição · prévia antes de gravar
          </p>
        </div>
        {previa ? (
          <span className="ml-auto rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-700">
            prévia — nada gravado
          </span>
        ) : null}
      </div>

      {!previa ? (
        <form onSubmit={onSubmit} className="space-y-3 p-4 text-sm">
          <p className="text-muted-foreground">
            Sobe a planilha de controle (
            <span className="font-mono">.xlsx</span>
            ). Leio a aba <b>Movimentação Financeira</b> + as abas de cadastro,
            comparo com o banco e mostro o que aconteceria — o snapshot de
            saldos é ignorado.
          </p>
          <input
            type="file"
            name="arquivo"
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            required
            className="block w-full text-sm text-muted-foreground file:mr-3 file:rounded-md file:border file:border-input file:bg-background file:px-3 file:py-1.5 file:text-sm file:font-medium hover:file:bg-accent"
          />
          {erro ? <p className="text-sm text-destructive">{erro}</p> : null}
          <Button type="submit" disabled={pending}>
            <Upload className="size-4" />
            {pending ? "Lendo planilha…" : "Ler planilha & gerar prévia"}
          </Button>
        </form>
      ) : (
        <div className="space-y-4 p-4">
          <div className="flex items-center gap-3 text-sm">
            <span className="truncate font-medium">📄 {arquivo}</span>
            <button
              type="button"
              onClick={reset}
              className="ml-auto inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
            >
              <RotateCcw className="size-3.5" /> Trocar arquivo
            </button>
          </div>

          {contadores ? <Contadores c={contadores} /> : null}

          <div className="flex gap-1 border-b">
            <TabBtn on={aba === "mov"} onClick={() => setAba("mov")}>
              Movimentações{" "}
              <span className="text-muted-foreground">({nMov})</span>
            </TabBtn>
            <TabBtn on={aba === "cad"} onClick={() => setAba("cad")}>
              Cadastros a criar{" "}
              <span className="text-muted-foreground">({nCad})</span>
            </TabBtn>
          </div>

          {aba === "mov" ? (
            <TabelaMov
              linhas={previa.movimentacoes}
              excluidos={excluidos}
              toggle={toggle}
            />
          ) : (
            <TabelaCad
              linhas={previa.cadastros}
              excluidos={excluidos}
              toggle={toggle}
            />
          )}

          <div className="flex flex-wrap items-center gap-3 border-t pt-4">
            <Button type="button" disabled title="Gravação chega no ticket 09">
              Confirmar importação · {nMov} lançamento(s) + {nCad} cadastro(s)
            </Button>
            <span className="text-xs text-muted-foreground">
              Prévia apenas — a gravação do lote (reversível) chega no próximo
              passo. Nada é gravado agora.
            </span>
          </div>
        </div>
      )}
    </section>
  );
}

function Contadores({
  c,
}: {
  c: {
    novos: number;
    atribuidas: number;
    cadastros: number;
    duplicadas: number;
    filtrados: number;
    avisos: number;
  };
}) {
  const tiles: [number, string, string][] = [
    [c.novos, "lançamentos a importar", "text-emerald-700"],
    [c.cadastros, "cadastros a criar", "text-emerald-700"],
    [c.atribuidas, "atribuídas", "text-emerald-700"],
    [c.duplicadas, "duplicadas · puladas", "text-muted-foreground"],
    [c.avisos, "avisos", "text-amber-700"],
    [c.filtrados, "marcadores filtrados", "text-muted-foreground"],
  ];
  return (
    <div className="flex flex-wrap gap-2">
      {tiles.map(([n, label, cls]) => (
        <div
          key={label}
          className="flex items-center gap-2 rounded-lg border px-3 py-2"
        >
          <b className={cn("text-base tabular-nums", cls)}>{n}</b>
          <span className="text-xs text-muted-foreground">{label}</span>
        </div>
      ))}
    </div>
  );
}

function TabBtn({
  on,
  onClick,
  children,
}: {
  on: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "-mb-px border-b-2 px-3 py-2 text-xs font-semibold",
        on
          ? "border-primary text-foreground"
          : "border-transparent text-muted-foreground hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}

function TabelaMov({
  linhas,
  excluidos,
  toggle,
}: {
  linhas: PreviaMov[];
  excluidos: Set<string>;
  toggle: (id: string) => void;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b text-left text-[11px] uppercase tracking-wide text-muted-foreground">
            <th className="py-2 pr-3 font-medium">Data</th>
            <th className="py-2 pr-3 font-medium">Descrição</th>
            <th className="py-2 pr-3 text-right font-medium">Valor</th>
            <th className="py-2 pr-3 font-medium">Veredito</th>
            <th className="py-2 pr-3 font-medium">Atribuição</th>
            <th className="py-2 font-medium" />
          </tr>
        </thead>
        <tbody>
          {linhas.map((m, i) => {
            const id = `mov-${i}`;
            const removivel = m.status === "novo" || m.status === "novo_cad";
            const fora = removivel && excluidos.has(id);
            const s = STATUS_MOV[m.status];
            return (
              <tr
                key={id}
                className={cn(
                  "border-b align-top",
                  (fora || m.status === "pular" || m.status === "filtrado") &&
                    "text-muted-foreground",
                )}
              >
                <td className="py-2 pr-3 font-mono text-xs whitespace-nowrap">
                  {m.data?.includes("-") ? isoDateToBR(m.data) : m.data}
                </td>
                <td className="py-2 pr-3">
                  <div className={cn(fora && "line-through")}>
                    {m.descricao ?? "—"}
                  </div>
                  {m.aviso ? (
                    <div className="mt-0.5 text-xs text-amber-700">
                      ⚠︎ {m.aviso}
                    </div>
                  ) : null}
                  {fora ? (
                    <div className="mt-0.5 text-xs text-destructive">
                      removido — não entra no lote
                    </div>
                  ) : null}
                </td>
                <td className="py-2 pr-3 text-right font-mono text-xs whitespace-nowrap">
                  {m.status === "filtrado" ? "—" : formatBRL(m.valor)}
                </td>
                <td className="py-2 pr-3">
                  <span
                    className={cn(
                      "inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold",
                      s.cls,
                    )}
                  >
                    {s.txt}
                  </span>
                </td>
                <td className="py-2 pr-3 text-xs">
                  {m.atribuicao ? (
                    <span className="rounded-full bg-blue-50 px-2 py-0.5 font-medium text-blue-700">
                      {m.atribuicao}
                    </span>
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  )}
                </td>
                <td className="py-2 text-right">
                  {removivel ? (
                    fora ? (
                      <button
                        type="button"
                        onClick={() => toggle(id)}
                        className="text-xs font-medium text-primary hover:underline"
                      >
                        incluir
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => toggle(id)}
                        title="remover do lote"
                        className="inline-grid size-6 place-items-center rounded-md border text-muted-foreground hover:border-destructive hover:text-destructive"
                      >
                        <X className="size-3.5" />
                      </button>
                    )
                  ) : null}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function TabelaCad({
  linhas,
  excluidos,
  toggle,
}: {
  linhas: PreviaCad[];
  excluidos: Set<string>;
  toggle: (id: string) => void;
}) {
  if (linhas.length === 0) {
    return (
      <p className="py-6 text-center text-sm text-muted-foreground">
        Nenhum cadastro novo — a planilha só referencia o que já existe.
      </p>
    );
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b text-left text-[11px] uppercase tracking-wide text-muted-foreground">
            <th className="py-2 pr-3 font-medium">Tipo</th>
            <th className="py-2 pr-3 font-medium">Chave</th>
            <th className="py-2 pr-3 font-medium">O que cria</th>
            <th className="py-2 pr-3 font-medium">Veredito</th>
            <th className="py-2 font-medium" />
          </tr>
        </thead>
        <tbody>
          {linhas.map((c, i) => {
            const id = `cad-${i}`;
            const removivel = c.status === "criar";
            const fora = removivel && excluidos.has(id);
            return (
              <tr key={id} className="border-b align-top">
                <td className="py-2 pr-3 font-medium whitespace-nowrap">
                  {c.tipo}
                </td>
                <td className="py-2 pr-3 font-mono text-xs whitespace-nowrap">
                  {c.chave}
                </td>
                <td className="py-2 pr-3">
                  <div
                    className={cn(fora && "text-muted-foreground line-through")}
                  >
                    {c.cria}
                  </div>
                  {c.aviso ? (
                    <div className="mt-0.5 text-xs text-amber-700">
                      ⚠︎ {c.aviso}
                    </div>
                  ) : null}
                </td>
                <td className="py-2 pr-3">
                  <span
                    className={cn(
                      "inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold",
                      c.status === "criar"
                        ? "bg-teal-50 text-teal-700"
                        : "bg-amber-50 text-amber-700",
                    )}
                  >
                    {c.status === "criar" ? "Criar" : "App vence"}
                  </span>
                </td>
                <td className="py-2 text-right">
                  {removivel ? (
                    fora ? (
                      <button
                        type="button"
                        onClick={() => toggle(id)}
                        className="text-xs font-medium text-primary hover:underline"
                      >
                        incluir
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => toggle(id)}
                        title="remover do lote"
                        className="inline-grid size-6 place-items-center rounded-md border text-muted-foreground hover:border-destructive hover:text-destructive"
                      >
                        <X className="size-3.5" />
                      </button>
                    )
                  ) : null}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
