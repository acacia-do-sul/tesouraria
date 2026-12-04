"use client";

import {
  ArrowRight,
  CheckCircle2,
  FileText,
  TriangleAlert,
  Upload,
} from "lucide-react";
import { useRouter } from "next/navigation";
import {
  type FormEvent,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import { Button } from "@/components/ui/button";
import { Combobox, type ComboboxOption } from "@/components/ui/combobox";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Money } from "@/components/ui/money";
import { StatusChip } from "@/components/ui/status-chip";
import { desfazerImport } from "@/features/dados/actions";
import type { LoteHistorico } from "@/features/dados/lotes";
import {
  type GravarExtratoResult,
  gravarExtrato,
  type PreviaExtrato,
  previaExtrato,
} from "@/features/extrato/actions";
import { isoDateToBR } from "@/lib/dates";
import type { LinhaPrevia } from "@/lib/extrato/previa";
import { formatBRL } from "@/lib/money";
import { cn } from "@/lib/utils";
import { Historico } from "./import-panel";

type Escolha = {
  incluir: boolean;
  obreiroId: number | null;
  planoId: number | null;
  centroId: number | null;
};

const BANCO: Record<PreviaExtrato["banco"], string> = {
  sicoob: "Sicoob",
  bb: "Banco do Brasil",
};

const NENHUM = "";
const opt = (xs: { id: number; label: string }[]): ComboboxOption[] => [
  { value: NENHUM, label: "—" },
  ...xs.map((x) => ({ value: String(x.id), label: x.label })),
];
const idDe = (v: string) => (v === NENHUM ? null : Number(v));

/**
 * Import de extrato bancário em PDF (spec import-extrato): enviar → revisar a
 * prévia (o que é novo, o que já existe, sugestões de obreiro/plano/centro) →
 * gravar num lote reversível. Reimportar o mesmo extrato não duplica nada.
 */
export function ExtratoPanel({ lotes }: { lotes: LoteHistorico[] }) {
  const router = useRouter();
  const fileRef = useRef<File | null>(null);
  const [arquivo, setArquivo] = useState<string | null>(null);
  const [previa, setPrevia] = useState<PreviaExtrato | null>(null);
  const [contaId, setContaId] = useState<number | null>(null);
  const [escolhas, setEscolhas] = useState<Record<string, Escolha>>({});
  const [erro, setErro] = useState<string | null>(null);
  const [sucesso, setSucesso] = useState<Extract<
    GravarExtratoResult,
    { ok: true }
  > | null>(null);
  const [confirmar, setConfirmar] = useState(false);
  const [lendo, startLer] = useTransition();
  const [gravando, startGravar] = useTransition();
  const [alvoDesfazer, setAlvoDesfazer] = useState<LoteHistorico | null>(null);
  const [avisoDesfazer, setAvisoDesfazer] = useState<string | null>(null);
  const [desfazendo, startDesfazer] = useTransition();

  function ler(conta: number | null) {
    const file = fileRef.current;
    if (!file) {
      setErro("Escolha o PDF do extrato.");
      return;
    }
    const fd = new FormData();
    fd.set("arquivo", file);
    if (conta != null) fd.set("contaId", String(conta));
    startLer(async () => {
      const res = await previaExtrato(fd);
      if (!res.ok) {
        setErro(res.erro);
        setPrevia(null);
        return;
      }
      setErro(null);
      setPrevia(res.previa);
      setContaId(res.previa.contaId);
      setEscolhas(
        Object.fromEntries(
          res.previa.linhas.map((l) => [
            l.chave,
            {
              incluir: l.incluir,
              obreiroId: l.obreiroId,
              planoId: l.planoId,
              centroId: l.centroId,
            },
          ]),
        ),
      );
    });
  }

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSucesso(null);
    ler(null);
  }

  function escolher(chave: string, mudanca: Partial<Escolha>) {
    setEscolhas((prev) => ({
      ...prev,
      [chave]: { ...prev[chave], ...mudanca },
    }));
  }

  function gravar() {
    const file = fileRef.current;
    if (!file || !previa) return;
    const fd = new FormData();
    fd.set("arquivo", file);
    if (contaId != null) fd.set("contaId", String(contaId));
    fd.set("escolhas", JSON.stringify(escolhas));
    startGravar(async () => {
      const res = await gravarExtrato(fd);
      if (res.ok) {
        setSucesso(res);
        setPrevia(null);
        setErro(null);
        router.refresh();
      } else {
        setErro(res.erro);
      }
    });
  }

  function recomecar() {
    fileRef.current = null;
    setArquivo(null);
    setPrevia(null);
    setSucesso(null);
    setErro(null);
  }

  function desfazer(loteId: number) {
    setAvisoDesfazer(null);
    startDesfazer(async () => {
      const res = await desfazerImport(loteId);
      if (res.ok) {
        if (sucesso?.loteId === loteId) recomecar();
        router.refresh();
      } else {
        setAvisoDesfazer(res.erro);
      }
    });
  }

  const resumo = useMemo(() => {
    if (!previa) return null;
    const sel = previa.linhas.filter(
      (l) => l.status !== "ja_importada" && escolhas[l.chave]?.incluir,
    );
    return {
      novas: previa.linhas.filter((l) => l.status === "nova").length,
      jaImportadas: previa.linhas.filter((l) => l.status === "ja_importada")
        .length,
      jaLancadas: previa.linhas.filter((l) => l.status === "ja_lancada").length,
      selecionadas: sel.length,
      atribuidas: sel.filter(
        (l) => l.valor > 0 && escolhas[l.chave]?.obreiroId != null,
      ).length,
      total: sel.reduce((s, l) => s + l.valor, 0),
    };
  }, [previa, escolhas]);

  const bloqueio = previa
    ? previa.conferencia.ok === false
      ? `A soma dos lançamentos não bate com o saldo do extrato (diferença ${formatBRL(previa.conferencia.diferenca)}). Algo não foi lido direito — não dá para gravar.`
      : contaId == null
        ? "Escolha a conta do sistema para este extrato."
        : resumo?.selecionadas === 0
          ? "Nenhuma linha selecionada para gravar."
          : null
    : null;

  return (
    <div className="space-y-5">
      {sucesso ? (
        <section className="space-y-4 rounded-xl border bg-card p-6 text-center shadow-sm">
          <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
            <CheckCircle2 className="size-7" />
          </div>
          <div>
            <h3 className="text-base font-semibold">
              Extrato importado · lote #{sucesso.loteId}
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              {sucesso.nLancamentos} lançamento(s) gravado(s),{" "}
              {sucesso.nAtribuicoes} pagamento(s) atribuído(s) a obreiros,{" "}
              {sucesso.nPuladas} linha(s) pulada(s).
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-3">
            <Button asChild>
              <a href="/movimentacoes">
                Ir para Movimentações <ArrowRight className="size-4" />
              </a>
            </Button>
            <Button variant="outline" onClick={recomecar}>
              <Upload className="size-4" /> Importar outro extrato
            </Button>
          </div>
        </section>
      ) : (
        <section className="rounded-xl border bg-card p-5 shadow-sm">
          <form
            onSubmit={onSubmit}
            className="flex flex-wrap items-center gap-3"
          >
            <div className="flex size-9 items-center justify-center rounded-lg bg-muted text-muted-foreground">
              <FileText className="size-5" />
            </div>
            <div className="mr-auto">
              <h3 className="text-sm font-semibold">Extrato bancário (PDF)</h3>
              <p className="text-xs text-muted-foreground">
                Sicoob e Banco do Brasil. Importar o mesmo extrato de novo não
                duplica nada.
              </p>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border px-3 py-1.5 text-sm hover:bg-muted">
              <Upload className="size-4" />
              <span className="max-w-[14rem] truncate">
                {arquivo ?? "Escolher PDF"}
              </span>
              <input
                type="file"
                accept="application/pdf,.pdf"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0] ?? null;
                  fileRef.current = f;
                  setArquivo(f?.name ?? null);
                  setPrevia(null);
                  setErro(null);
                }}
              />
            </label>
            <Button type="submit" disabled={!arquivo || lendo}>
              {lendo ? "Lendo…" : "Ler extrato"}
            </Button>
          </form>
          {erro && !previa ? (
            <p className="mt-3 text-sm text-destructive">⚠︎ {erro}</p>
          ) : null}
        </section>
      )}

      {previa && resumo ? (
        <section className="overflow-hidden rounded-xl border bg-card shadow-sm">
          <div className="flex flex-wrap items-start gap-x-6 gap-y-3 border-b p-4 text-sm">
            <div>
              <div className="font-semibold">
                {BANCO[previa.banco]} · {previa.contaExtrato}
              </div>
              <div className="text-xs text-muted-foreground">
                {isoDateToBR(previa.periodo.de)} a{" "}
                {isoDateToBR(previa.periodo.ate)} · {previa.arquivo}
              </div>
            </div>
            <div className="text-xs">
              <div className="text-muted-foreground">
                Saldo anterior → final
              </div>
              <div className="tabular">
                {previa.saldoAnterior != null
                  ? formatBRL(previa.saldoAnterior)
                  : "—"}{" "}
                →{" "}
                {previa.saldoFinal != null ? formatBRL(previa.saldoFinal) : "—"}
              </div>
            </div>
            <div className="self-center">
              {previa.conferencia.ok === true ? (
                <StatusChip variant="credito">✓ saldos conferem</StatusChip>
              ) : previa.conferencia.ok === false ? (
                <StatusChip variant="deve">✗ saldos não conferem</StatusChip>
              ) : (
                <StatusChip variant="aviso">
                  sem saldos para conferir
                </StatusChip>
              )}
            </div>
            <div className="ml-auto min-w-56">
              <div className="mb-1 text-xs text-muted-foreground">
                Conta no sistema
                {previa.contaMemorizada ? " (memorizada)" : ""}
              </div>
              {previa.contaMemorizada ? (
                <div className="font-medium">
                  {previa.opcoes.contas.find((c) => c.id === contaId)?.nome}
                </div>
              ) : (
                <Combobox
                  options={previa.opcoes.contas
                    .filter((c) => !c.extratoConta)
                    .map((c) => ({ value: String(c.id), label: c.nome }))}
                  value={contaId != null ? String(contaId) : ""}
                  onValueChange={(v) => {
                    const id = v ? Number(v) : null;
                    setContaId(id);
                    ler(id); // reavalia "já lançado" contra a conta escolhida
                  }}
                  placeholder="Escolha a conta…"
                  className="w-full"
                />
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-2 border-b px-4 py-3">
            <Contador n={resumo.novas} label="novas" cls="text-emerald-700" />
            <Contador
              n={resumo.jaLancadas}
              label="já lançadas à mão"
              cls="text-amber-700"
            />
            <Contador
              n={resumo.jaImportadas}
              label="já importadas"
              cls="text-muted-foreground"
            />
            <Contador
              n={resumo.atribuidas}
              label="pagamentos de obreiro"
              cls="text-emerald-700"
            />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-[11px] uppercase tracking-wide text-muted-foreground">
                  <th className="py-2 pl-4 pr-2 font-medium" />
                  <th className="py-2 pr-3 font-medium">Data</th>
                  <th className="py-2 pr-3 font-medium">Descrição</th>
                  <th className="py-2 pr-3 text-right font-medium">Valor</th>
                  <th className="py-2 pr-3 font-medium">Obreiro</th>
                  <th className="py-2 pr-3 font-medium">Plano de contas</th>
                  <th className="py-2 pr-4 font-medium">Centro de custo</th>
                </tr>
              </thead>
              <tbody>
                {previa.linhas.map((l) => (
                  <LinhaTabela
                    key={l.chave}
                    l={l}
                    e={escolhas[l.chave]}
                    previa={previa}
                    onEscolha={(m) => escolher(l.chave, m)}
                  />
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center gap-3 border-t bg-muted/30 p-4">
            {bloqueio ? (
              <p className="flex items-center gap-1.5 text-sm text-amber-700">
                <TriangleAlert className="size-4" /> {bloqueio}
              </p>
            ) : (
              <p className="text-sm text-muted-foreground">
                {resumo.selecionadas} lançamento(s) · saldo{" "}
                <Money centavos={resumo.total} colorBySign />
              </p>
            )}
            {erro ? <p className="text-sm text-destructive">⚠︎ {erro}</p> : null}
            <Button variant="ghost" className="ml-auto" onClick={recomecar}>
              Cancelar
            </Button>
            <Button
              onClick={() => setConfirmar(true)}
              disabled={bloqueio != null || gravando || lendo}
            >
              {gravando
                ? "Gravando…"
                : `Gravar ${resumo.selecionadas} lançamento(s)`}
            </Button>
          </div>
        </section>
      ) : null}

      <Historico
        lotes={lotes}
        aviso={avisoDesfazer}
        desfazendo={desfazendo}
        onPedirDesfazer={setAlvoDesfazer}
      />

      <ConfirmDialog
        open={confirmar}
        onOpenChange={setConfirmar}
        title="Gravar o extrato?"
        description={
          resumo
            ? `Grava ${resumo.selecionadas} lançamento(s) e ${resumo.atribuidas} pagamento(s) de obreiro num lote. Dá para desfazer o lote inteiro depois, enquanto nada dele for mexido.`
            : ""
        }
        confirmLabel="Gravar"
        onConfirm={gravar}
      />
      <ConfirmDialog
        open={alvoDesfazer != null}
        onOpenChange={(o) => {
          if (!o) setAlvoDesfazer(null);
        }}
        destructive
        title={`Desfazer lote #${alvoDesfazer?.id}?`}
        description={
          alvoDesfazer
            ? `Apaga os ${alvoDesfazer.nLancamentos} lançamento(s) e as atribuições a obreiros que este lote criou. Depois o mesmo extrato pode ser importado de novo.`
            : ""
        }
        confirmLabel="Desfazer lote"
        onConfirm={() => {
          if (alvoDesfazer) desfazer(alvoDesfazer.id);
        }}
      />
    </div>
  );
}

function Contador({
  n,
  label,
  cls,
}: {
  n: number;
  label: string;
  cls: string;
}) {
  return (
    <div className="flex items-center gap-2 rounded-lg border px-3 py-1.5">
      <b className={cn("text-base tabular-nums", cls)}>{n}</b>
      <span className="text-xs text-muted-foreground">{label}</span>
    </div>
  );
}

function LinhaTabela({
  l,
  e,
  previa,
  onEscolha,
}: {
  l: LinhaPrevia;
  e: Escolha | undefined;
  previa: PreviaExtrato;
  onEscolha: (m: Partial<Escolha>) => void;
}) {
  const importada = l.status === "ja_importada";
  const ativa = !importada && (e?.incluir ?? false);
  return (
    <tr
      className={cn(
        "border-b align-top last:border-0",
        !ativa && "text-muted-foreground",
      )}
    >
      <td className="py-2 pl-4 pr-2">
        <input
          type="checkbox"
          aria-label="Incluir esta linha"
          checked={ativa}
          disabled={importada}
          onChange={(ev) => onEscolha({ incluir: ev.target.checked })}
          className="mt-1 size-4 accent-primary"
        />
      </td>
      <td className="py-2 pr-3 whitespace-nowrap tabular">
        {isoDateToBR(l.data)}
      </td>
      <td className="max-w-[22rem] py-2 pr-3">
        <div className="font-medium">{l.descricao}</div>
        <div className="text-xs text-muted-foreground">{l.historico}</div>
        {importada ? (
          <StatusChip variant="em-dia" className="mt-1">
            já importado
          </StatusChip>
        ) : l.status === "ja_lancada" ? (
          <span title={`Já existe: ${l.duplicataDe}`}>
            <StatusChip variant="aviso" className="mt-1">
              já lançado: {l.duplicataDe}
            </StatusChip>
          </span>
        ) : (
          <StatusChip variant="credito" className="mt-1">
            novo
          </StatusChip>
        )}
      </td>
      <td className="py-2 pr-3 text-right whitespace-nowrap">
        <Money centavos={l.valor} colorBySign />
      </td>
      <td className="py-2 pr-3">
        {l.valor > 0 ? (
          <Combobox
            options={opt(previa.opcoes.obreiros)}
            value={e?.obreiroId != null ? String(e.obreiroId) : NENHUM}
            onValueChange={(v) => onEscolha({ obreiroId: idDe(v) })}
            placeholder="—"
            disabled={!ativa}
            className="w-56"
          />
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        )}
      </td>
      <td className="py-2 pr-3">
        <Combobox
          options={opt(previa.opcoes.planos)}
          value={e?.planoId != null ? String(e.planoId) : NENHUM}
          onValueChange={(v) => onEscolha({ planoId: idDe(v) })}
          placeholder="—"
          disabled={!ativa}
          className="w-56"
        />
      </td>
      <td className="py-2 pr-4">
        <Combobox
          options={opt(previa.opcoes.centros)}
          value={e?.centroId != null ? String(e.centroId) : NENHUM}
          onValueChange={(v) => onEscolha({ centroId: idDe(v) })}
          placeholder="—"
          disabled={!ativa}
          className="w-44"
        />
      </td>
    </tr>
  );
}
