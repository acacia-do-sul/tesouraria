"use client";

import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Lock,
  Undo2,
  Upload,
  X,
} from "lucide-react";
import {
  type FormEvent,
  Fragment,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  confirmarImport,
  desfazerImport,
  gerarPreviaImport,
} from "@/features/dados/actions";
import type { LoteHistorico } from "@/features/dados/lotes";
import { isoDateToBR } from "@/lib/dates";
import type { Previa, PreviaCad, PreviaMov } from "@/lib/import-previa";
import { formatBRL } from "@/lib/money";
import { cn } from "@/lib/utils";

type Aba = "mov" | "cad";

type Sucesso = {
  loteId: number;
  nLancamentos: number;
  nCadastros: number;
  nAtribuicoes: number;
};

const STATUS_MOV: Record<PreviaMov["status"], { txt: string; cls: string }> = {
  novo: { txt: "Novo", cls: "bg-emerald-50 text-emerald-700" },
  novo_cad: { txt: "Novo + cadastro", cls: "bg-teal-50 text-teal-700" },
  pular: { txt: "Pular · duplicado", cls: "bg-muted text-muted-foreground" },
  filtrado: { txt: "Filtrado", cls: "bg-muted text-muted-foreground" },
};

/** Explicação curta do veredito (coluna "por quê" do protótipo). */
function motivoMov(status: PreviaMov["status"]): string {
  switch (status) {
    case "novo":
      return "inédita (impressão digital nova)";
    case "novo_cad":
      return "inédita + cadastro criar-se-faltar";
    case "pular":
      return "já existe (impressão digital coincide)";
    case "filtrado":
      return "linha-marcador — filtrada, como no seed";
  }
}

/** De onde o cadastro veio (coluna "origem" do protótipo). */
function origemCad(tipo: PreviaCad["tipo"]): string {
  switch (tipo) {
    case "Obreiro":
      return "aba Cadastro de Obreiros";
    case "Plano de contas":
      return "aba Plano de Contas";
    case "Conta":
      return "aba de contas";
    case "Centro de custo":
      return "aba CentroDeCusto";
  }
}

export function ImportPanel({ lotes }: { lotes: LoteHistorico[] }) {
  const [previa, setPrevia] = useState<Previa | null>(null);
  const [passo, setPasso] = useState<1 | 2 | 3>(1);
  const [erro, setErro] = useState<string | null>(null);
  const [arquivo, setArquivo] = useState<string | null>(null);
  const [aba, setAba] = useState<Aba>("mov");
  const [excluidos, setExcluidos] = useState<Set<string>>(new Set());
  const [pending, startTransition] = useTransition();
  // guardo o File em si (não só o nome) para reenviar na confirmação.
  const fileRef = useRef<File | null>(null);
  const [sucesso, setSucesso] = useState<Sucesso | null>(null);
  const [gravando, startGravar] = useTransition();
  const [alvoDesfazer, setAlvoDesfazer] = useState<LoteHistorico | null>(null);
  const [avisoDesfazer, setAvisoDesfazer] = useState<string | null>(null);
  const [desfazendo, startDesfazer] = useTransition();

  function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0] ?? null;
    fileRef.current = f;
    setArquivo(f?.name ?? null);
    setErro(null);
  }

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const file = fileRef.current;
    if (!file) {
      setErro("Escolha um arquivo .xlsx da planilha de controle.");
      return;
    }
    const fd = new FormData();
    fd.set("arquivo", file);
    startTransition(async () => {
      const res = await gerarPreviaImport(fd);
      if (res.ok) {
        setPrevia(res.previa);
        setErro(null);
        setExcluidos(new Set());
        setAba("mov");
        setPasso(2);
      } else {
        setPrevia(null);
        setErro(res.erro);
      }
    });
  }

  function gravar() {
    const file = fileRef.current;
    if (!file) {
      setErro("Arquivo perdido — recarregue e envie a planilha de novo.");
      return;
    }
    const fd = new FormData();
    fd.set("arquivo", file);
    fd.set("excluidos", JSON.stringify([...excluidos]));
    startGravar(async () => {
      const res = await confirmarImport(fd);
      if (res.ok) {
        setSucesso(res.resultado);
        setPrevia(null);
        setErro(null);
      } else {
        setErro(res.erro);
      }
    });
  }

  function desfazer(loteId: number) {
    setAvisoDesfazer(null);
    startDesfazer(async () => {
      const res = await desfazerImport(loteId);
      if (res.ok) {
        if (sucesso?.loteId === loteId) reset();
      } else {
        setAvisoDesfazer(res.erro);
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
    setPasso(1);
    setErro(null);
    setArquivo(null);
    setExcluidos(new Set());
    setSucesso(null);
    fileRef.current = null;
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
    <div className="space-y-5">
      <StepBar passo={passo} done={sucesso != null} />

      {sucesso ? (
        <SucessoPanel
          s={sucesso}
          onNova={reset}
          onDesfazer={() => desfazer(sucesso.loteId)}
          desfazendo={desfazendo}
        />
      ) : passo === 1 ? (
        <>
          <section className="overflow-hidden rounded-xl border bg-card shadow-sm">
            <form onSubmit={onSubmit} className="space-y-4 p-4">
              <label className="flex cursor-pointer flex-col items-center gap-1 rounded-xl border border-dashed border-primary/40 bg-primary/5 p-6 text-center transition hover:bg-primary/10">
                <input
                  type="file"
                  name="arquivo"
                  accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                  onChange={onPick}
                  className="sr-only"
                />
                <Upload className="size-7 text-primary" />
                <span className="text-sm font-semibold text-foreground">
                  Clique para escolher a planilha de controle (.xlsx)
                </span>
                <span className="text-xs text-muted-foreground">
                  Leio a aba <b>Movimentação Financeira</b> + as abas de
                  cadastro. O snapshot de saldos é ignorado.
                </span>
                {arquivo ? (
                  <span className="mt-2 inline-flex items-center gap-2 rounded-md border bg-card px-3 py-1.5 text-xs font-semibold">
                    📄 {arquivo}
                  </span>
                ) : null}
              </label>
              {erro ? <p className="text-sm text-destructive">{erro}</p> : null}
              <div className="flex justify-end">
                <Button type="submit" disabled={pending || !arquivo}>
                  {pending ? "Lendo planilha…" : "Ler planilha & gerar prévia"}
                  <ArrowRight className="size-4" />
                </Button>
              </div>
            </form>
          </section>
          <Historico
            lotes={lotes}
            aviso={avisoDesfazer}
            desfazendo={desfazendo}
            onPedirDesfazer={setAlvoDesfazer}
          />
        </>
      ) : passo === 2 ? (
        <section className="overflow-hidden rounded-xl border bg-card shadow-sm">
          <div className="flex items-center gap-3 border-b p-4">
            <div className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Upload className="size-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-semibold">Prévia do lote</h3>
              <p className="truncate text-xs text-muted-foreground">
                {arquivo} · remova linhas com ✕
              </p>
            </div>
            <span className="ml-auto rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-700">
              nada gravado ainda
            </span>
          </div>

          <div className="space-y-4 p-4">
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
                linhas={previa?.movimentacoes ?? []}
                excluidos={excluidos}
                toggle={toggle}
              />
            ) : (
              <TabelaCad
                linhas={previa?.cadastros ?? []}
                excluidos={excluidos}
                toggle={toggle}
              />
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 border-t bg-muted/30 p-4">
            <Button variant="ghost" onClick={reset}>
              <ArrowLeft className="size-4" /> Trocar arquivo
            </Button>
            <Button
              className="ml-auto"
              onClick={() => setPasso(3)}
              disabled={nMov + nCad === 0}
            >
              Confirmar importação · {nMov} lançamento(s) + {nCad} cadastro(s)
              <ArrowRight className="size-4" />
            </Button>
          </div>
        </section>
      ) : (
        <section className="overflow-hidden rounded-xl border bg-card shadow-sm">
          <div className="flex items-center gap-3 border-b p-4">
            <div className="flex size-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="size-5" />
            </div>
            <div>
              <h3 className="text-sm font-semibold">Pronto para gravar</h3>
              <p className="text-xs text-muted-foreground">
                Revise o que vai para o banco. Só ao clicar em Gravar o lote é
                criado.
              </p>
            </div>
          </div>

          <div className="space-y-3 p-4">
            <div className="flex flex-wrap gap-2">
              <Tile n={nMov} label="lançamentos" forte />
              <Tile n={nCad} label="cadastros criados" forte />
              <Tile n={contadores?.atribuidas ?? 0} label="atribuições" forte />
              <Tile
                n={contadores?.duplicadas ?? 0}
                label="duplicadas ignoradas"
                mudo
              />
              <Tile
                n={contadores?.filtrados ?? 0}
                label="marcadores filtrados"
                mudo
              />
            </div>

            <div className="flex items-start gap-2 rounded-lg bg-blue-50 p-3 text-sm text-blue-900 dark:bg-blue-950/40 dark:text-blue-200">
              <span aria-hidden>ℹ︎</span>
              <span>
                Vira um <b>lote reversível</b> — dá pra <b>Desfazer</b> depois,
                enquanto nada dele for mexido.
              </span>
            </div>
            {contadores && contadores.avisos > 0 ? (
              <div className="flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                <span aria-hidden>⚠︎</span>
                <span>
                  {contadores.avisos} aviso(s) no lote (pagador não resolvido,
                  divergência). Entram como marcado na prévia.
                </span>
              </div>
            ) : null}
            {erro ? <p className="text-sm text-destructive">⚠︎ {erro}</p> : null}
          </div>

          <div className="flex flex-wrap items-center gap-3 border-t bg-muted/30 p-4">
            <Button variant="ghost" onClick={() => setPasso(2)}>
              <ArrowLeft className="size-4" /> Voltar à prévia
            </Button>
            <Button className="ml-auto" onClick={gravar} disabled={gravando}>
              {gravando
                ? "Gravando…"
                : `Gravar lote · ${nMov + nCad} registro(s)`}
            </Button>
          </div>
        </section>
      )}

      <ConfirmDialog
        open={alvoDesfazer != null}
        onOpenChange={(o) => {
          if (!o) setAlvoDesfazer(null);
        }}
        title={`Desfazer lote #${alvoDesfazer?.id}?`}
        description={
          alvoDesfazer
            ? `Apaga os ${alvoDesfazer.nLancamentos} lançamento(s) e ${alvoDesfazer.nCadastros} cadastro(s) que este lote criou. O lote fica marcado como revertido no histórico.`
            : ""
        }
        destructive
        confirmLabel="Desfazer lote"
        onConfirm={() => {
          if (alvoDesfazer) desfazer(alvoDesfazer.id);
        }}
      />
    </div>
  );
}

function StepBar({ passo, done }: { passo: 1 | 2 | 3; done: boolean }) {
  const steps: [number, string][] = [
    [1, "Selecionar arquivo"],
    [2, "Revisar prévia"],
    [3, "Confirmar & gravar"],
  ];
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      {steps.map(([n, label], idx) => {
        const estado = done || passo > n ? "done" : passo === n ? "on" : "todo";
        return (
          <Fragment key={n}>
            <div className="flex items-center gap-2 font-semibold">
              <span
                className={cn(
                  "grid size-6 place-items-center rounded-full border text-xs",
                  estado === "done" &&
                    "border-emerald-200 bg-emerald-50 text-emerald-600",
                  estado === "on" &&
                    "border-primary bg-primary text-primary-foreground",
                  estado === "todo" &&
                    "border-input bg-muted text-muted-foreground",
                )}
              >
                {estado === "done" ? "✓" : n}
              </span>
              <span
                className={cn(
                  estado === "todo"
                    ? "text-muted-foreground"
                    : "text-foreground",
                )}
              >
                {label}
              </span>
            </div>
            {idx < steps.length - 1 ? (
              <div className="h-px w-6 bg-border sm:w-8" />
            ) : null}
          </Fragment>
        );
      })}
    </div>
  );
}

function Tile({
  n,
  label,
  forte,
  mudo,
}: {
  n: number;
  label: string;
  forte?: boolean;
  mudo?: boolean;
}) {
  return (
    <div className="flex items-center gap-2 rounded-lg border px-3 py-2">
      <b
        className={cn(
          "text-base tabular-nums",
          forte && "text-emerald-700",
          mudo && "text-muted-foreground",
        )}
      >
        {n}
      </b>
      <span className="text-xs text-muted-foreground">{label}</span>
    </div>
  );
}

function SucessoPanel({
  s,
  onNova,
  onDesfazer,
  desfazendo,
}: {
  s: Sucesso;
  onNova: () => void;
  onDesfazer: () => void;
  desfazendo: boolean;
}) {
  return (
    <section className="overflow-hidden rounded-xl border bg-card shadow-sm">
      <div className="space-y-4 p-6 text-center">
        <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
          <CheckCircle2 className="size-7" />
        </div>
        <div>
          <h3 className="text-base font-semibold">
            Lote #{s.loteId} importado
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">
            {s.nLancamentos} lançamento(s), {s.nCadastros} cadastro(s) e{" "}
            {s.nAtribuicoes} atribuição(ões) gravados. Já aparecem em
            Movimentações e na ficha dos obreiros.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          <Button asChild>
            <a href="/movimentacoes">
              Ir para Movimentações
              <ArrowRight className="size-4" />
            </a>
          </Button>
          <Button variant="outline" onClick={onNova}>
            <Upload className="size-4" />
            Importar outra
          </Button>
          <Button
            variant="ghost"
            onClick={onDesfazer}
            disabled={desfazendo}
            className="text-destructive hover:text-destructive"
          >
            <Undo2 className="size-4" />
            {desfazendo ? "Desfazendo…" : "Desfazer este lote"}
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          Este lote consta em “Importações anteriores” e pode ser revertido
          enquanto nada dele for mexido.
        </p>
      </div>
    </section>
  );
}

export function Historico({
  lotes,
  aviso,
  desfazendo,
  onPedirDesfazer,
}: {
  lotes: LoteHistorico[];
  aviso: string | null;
  desfazendo: boolean;
  onPedirDesfazer: (l: LoteHistorico) => void;
}) {
  return (
    <section className="overflow-hidden rounded-xl border bg-card shadow-sm">
      <div className="flex items-center gap-3 border-b p-4">
        <div className="flex size-9 items-center justify-center rounded-lg bg-muted text-muted-foreground">
          <Undo2 className="size-5" />
        </div>
        <div>
          <h3 className="text-sm font-semibold">Importações anteriores</h3>
          <p className="text-xs text-muted-foreground">
            Cada lote pode ser revertido inteiro — se nada nele foi mexido
            depois
          </p>
        </div>
      </div>

      {lotes.length === 0 ? (
        <p className="p-6 text-center text-sm text-muted-foreground">
          Nenhuma importação gravada ainda.
        </p>
      ) : (
        <>
          {aviso ? (
            <p className="flex items-center gap-1.5 border-b bg-amber-50 px-4 py-2 text-xs text-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
              <Lock className="size-3.5" /> {aviso}
            </p>
          ) : null}
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-[11px] uppercase tracking-wide text-muted-foreground">
                  <th className="py-2 pl-4 pr-3 font-medium">Lote</th>
                  <th className="py-2 pr-3 font-medium">Quando</th>
                  <th className="py-2 pr-3 font-medium">Arquivo</th>
                  <th className="py-2 pr-3 text-right font-medium">Lanç.</th>
                  <th className="py-2 pr-3 text-right font-medium">Cad.</th>
                  <th className="py-2 pr-4 font-medium" />
                </tr>
              </thead>
              <tbody>
                {lotes.map((l) => (
                  <tr
                    key={l.id}
                    className={cn(
                      "border-b align-middle last:border-0",
                      l.revertido && "text-muted-foreground",
                    )}
                  >
                    <td className="py-2 pl-4 pr-3 font-mono text-xs whitespace-nowrap">
                      #{l.id}
                    </td>
                    <td className="py-2 pr-3 whitespace-nowrap">
                      {isoDateToBR(l.criadoEm)}
                    </td>
                    <td className="py-2 pr-3">
                      <span
                        className="block max-w-[14rem] truncate"
                        title={l.arquivo}
                      >
                        {l.arquivo}
                      </span>
                    </td>
                    <td className="py-2 pr-3 text-right tabular-nums">
                      {l.nLancamentos}
                    </td>
                    <td className="py-2 pr-3 text-right tabular-nums">
                      {l.nCadastros || "—"}
                    </td>
                    <td className="py-2 pr-4 text-right whitespace-nowrap">
                      {l.revertido ? (
                        <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
                          revertido
                        </span>
                      ) : l.trava ? (
                        <span
                          title={l.trava}
                          className="inline-flex cursor-help items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700"
                        >
                          <Lock className="size-3" /> travado
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onPedirDesfazer(l)}
                          disabled={desfazendo}
                          className="inline-flex items-center gap-1 text-xs font-medium text-destructive hover:underline disabled:opacity-50"
                        >
                          <Undo2 className="size-3.5" /> Desfazer lote
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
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
            <th className="py-2 pr-3 font-medium">Plano</th>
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
                  <div className="mt-0.5 text-xs text-muted-foreground">
                    {motivoMov(m.status)}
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
                <td className="py-2 pr-3 text-xs text-muted-foreground">
                  {m.plano ?? "—"}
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
            <th className="py-2 pr-3 font-medium">Origem</th>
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
                  {fora ? (
                    <div className="mt-0.5 text-xs text-destructive">
                      removido — não será criado
                    </div>
                  ) : null}
                </td>
                <td className="py-2 pr-3 text-xs text-muted-foreground">
                  {c.status === "criar"
                    ? `novo na ${origemCad(c.tipo)}`
                    : "já existe no app"}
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
