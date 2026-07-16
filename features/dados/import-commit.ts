import "server-only";
import * as XLSX from "xlsx";
import { db } from "@/db/client";
import {
  atribuicoes,
  centrosDeCusto,
  contas,
  lotesImportacao,
  movimentacoes,
  obreiros,
  planoDeContas,
  relacionamentos,
} from "@/db/schema";
import {
  montarPrevia,
  type PreviaCad,
  type PreviaMov,
} from "@/lib/import-previa";
import {
  centroNomePorPlanoCod,
  normalizarTexto,
  parseCadastros,
  parseMovimentacoes,
} from "@/lib/planilha";
import { snapshotBanco } from "./import-preview";

/**
 * Gravação do lote (ticket 09). Re-lê a planilha, remonta a MESMA prévia do
 * ticket 08 contra o estado atual do banco (preview obrigatório — ADR-0007),
 * aplica as remoções ✕ do usuário e grava TUDO numa transação única, sob um
 * `lote_importacao`. Ordem: cadastros faltantes → lançamentos → atribuições.
 * Falha em qualquer passo = rollback total. Só cria atribuição para lançamento
 * que este lote inseriu (um escritor efetivo por registro).
 */

export type ResultadoGravacao = {
  loteId: number;
  nLancamentos: number;
  nCadastros: number;
  nAtribuicoes: number;
};

/** Contas novas herdam o tipo por heurística de nome, como no seed (sem abertura). */
function inferirTipoConta(nome: string): string {
  return nome.toLowerCase().includes("caixa") ? "Caixa" : "Banco";
}

export async function gravarLote(
  buffer: Buffer,
  excluidos: Set<string>,
  por: string,
  arquivo: string,
): Promise<ResultadoGravacao> {
  const wb = XLSX.read(buffer, { type: "buffer" });
  const movs = parseMovimentacoes(wb);
  const cad = parseCadastros(wb);
  const snap = await snapshotBanco();
  const previa = montarPrevia(movs, cad, snap);

  // Aplica as remoções ✕: só entra o que estava marcado como novo/criar e não
  // foi excluído. O índice casa com o `mov-${i}`/`cad-${i}` da prévia (08).
  const movsNovas = previa.movimentacoes.filter(
    (m: PreviaMov, i) =>
      (m.status === "novo" || m.status === "novo_cad") &&
      !excluidos.has(`mov-${i}`),
  );
  const cadsCriar = previa.cadastros.filter(
    (c: PreviaCad, i) => c.status === "criar" && !excluidos.has(`cad-${i}`),
  );

  if (movsNovas.length === 0 && cadsCriar.length === 0) {
    throw new Error("Nada a gravar — todas as linhas foram removidas.");
  }

  // Cadastros faltantes por tipo (a partir da fonte estruturada da prévia).
  const novosCentros: string[] = [];
  const novasContas: string[] = [];
  const novosPlanos: { cod: string; nome: string; tipo: string }[] = [];
  const novosObreiros: {
    placet: number;
    nome: string;
    codRelacionamento: number;
  }[] = [];
  for (const c of cadsCriar) {
    const f = c.fonte;
    if (f.kind === "centro") novosCentros.push(f.nome);
    else if (f.kind === "conta") novasContas.push(f.nome);
    else if (f.kind === "plano")
      novosPlanos.push({ cod: f.cod, nome: f.nome, tipo: f.tipo });
    else novosObreiros.push(f);
  }

  // Obreiros que existirão após a gravação (banco + criados neste lote) — decide
  // quais atribuições dá pra criar e quantas o lote registra.
  const placetsExistentes = new Set<number>(snap.obreiros.map((o) => o.placet));
  for (const o of novosObreiros) placetsExistentes.add(o.placet);
  const nAtribuicoes = movsNovas.filter(
    (m) => m.pagadorPlacet != null && placetsExistentes.has(m.pagadorPlacet),
  ).length;

  // Competência-rótulo do lote = mês mais recente tocado (derivado da data, não
  // da coluna de competência da planilha, para não depender do formato dela).
  const competencia =
    movsNovas
      .map((m) => m.data)
      .filter((d): d is string => d != null)
      .map((d) => d.slice(0, 7))
      .sort()
      .at(-1) ?? null;

  const centroPorPlanoCod = centroNomePorPlanoCod(wb);

  return db.transaction(async (tx) => {
    const [lote] = await tx
      .insert(lotesImportacao)
      .values({
        por,
        arquivo,
        competencia,
        nLancamentos: movsNovas.length,
        nCadastros: cadsCriar.length,
        nAtribuicoes,
      })
      .returning({ id: lotesImportacao.id });
    const loteId = lote.id;

    // 1. Cadastros faltantes ------------------------------------------------
    if (novosCentros.length) {
      await tx
        .insert(centrosDeCusto)
        .values(novosCentros.map((nome) => ({ nome, loteId })));
    }
    if (novasContas.length) {
      await tx.insert(contas).values(
        novasContas.map((nome) => ({
          nome,
          tipo: inferirTipoConta(nome),
          saldoAbertura: 0,
          loteId,
        })),
      );
    }
    if (novosPlanos.length) {
      await tx.insert(planoDeContas).values(
        novosPlanos.map((p) => ({
          cod: p.cod,
          nome: p.nome,
          tipo: p.tipo as "Receita" | "Despesa",
          loteId,
        })),
      );
    }
    if (novosObreiros.length) {
      const relRows = await tx
        .select({ cod: relacionamentos.cod, id: relacionamentos.id })
        .from(relacionamentos);
      const relIdPorCod = new Map(relRows.map((r) => [r.cod, r.id]));
      await tx.insert(obreiros).values(
        novosObreiros.map((o) => {
          const relacionamentoId = relIdPorCod.get(o.codRelacionamento);
          if (relacionamentoId == null) {
            throw new Error(
              `Relacionamento cod ${o.codRelacionamento} não existe (obreiro PLACET ${o.placet}).`,
            );
          }
          return {
            placet: o.placet,
            nome: o.nome,
            relacionamentoId,
            loteId,
          };
        }),
      );
    }

    // Mapas (existentes + recém-criados) para resolver os FKs dos lançamentos.
    const [centroRows, contaRows, planoRows, obreiroRows] = await Promise.all([
      tx
        .select({ id: centrosDeCusto.id, nome: centrosDeCusto.nome })
        .from(centrosDeCusto),
      tx.select({ id: contas.id, nome: contas.nome }).from(contas),
      tx
        .select({ id: planoDeContas.id, cod: planoDeContas.cod })
        .from(planoDeContas),
      tx.select({ id: obreiros.id, placet: obreiros.placet }).from(obreiros),
    ]);
    const centroIdPorNome = new Map(
      centroRows.map((c) => [normalizarTexto(c.nome), c.id]),
    );
    const contaIdPorNome = new Map(
      contaRows.map((c) => [normalizarTexto(c.nome), c.id]),
    );
    const planoIdPorCod = new Map(planoRows.map((p) => [p.cod, p.id]));
    const obreiroIdPorPlacet = new Map(
      obreiroRows.map((o) => [o.placet, o.id]),
    );

    // 2. Lançamentos --------------------------------------------------------
    const movInseridas = movsNovas.length
      ? await tx
          .insert(movimentacoes)
          .values(
            movsNovas.map((m) => {
              if (m.data == null) {
                throw new Error(
                  "Lançamento novo sem data — planilha inválida.",
                );
              }
              const contaId = contaIdPorNome.get(normalizarTexto(m.conta));
              if (contaId == null) {
                throw new Error(`Conta “${m.conta}” não encontrada.`);
              }
              const planoId =
                m.planoCod != null
                  ? (planoIdPorCod.get(m.planoCod) ?? null)
                  : null;
              const centroNome =
                m.planoCod != null
                  ? centroPorPlanoCod.get(m.planoCod)
                  : undefined;
              const centroId =
                centroNome != null
                  ? (centroIdPorNome.get(normalizarTexto(centroNome)) ?? null)
                  : null;
              return {
                data: m.data,
                contaId,
                planoId,
                centroId,
                descricao: m.descricao,
                tipo: m.tipo as "Entrada" | "Saída",
                valor: m.valor,
                fornecedor: false,
                loteId,
              };
            }),
          )
          .returning({ id: movimentacoes.id })
      : [];

    // 3. Atribuições (só das linhas novas com pagador resolvido) -------------
    // O RETURNING de um único INSERT preserva a ordem do VALUES no Postgres, então
    // `movInseridas[i]` corresponde a `movsNovas[i]`.
    const atrValues: {
      movimentacaoId: number;
      obreiroId: number;
      valor: number;
      data: string;
      loteId: number;
    }[] = [];
    movsNovas.forEach((m, i) => {
      if (m.pagadorPlacet == null || m.data == null) return;
      const obreiroId = obreiroIdPorPlacet.get(m.pagadorPlacet);
      if (obreiroId == null) return; // obreiro não criado (cadastro removido)
      atrValues.push({
        movimentacaoId: movInseridas[i].id,
        obreiroId,
        valor: Math.abs(m.valor),
        data: m.data,
        loteId,
      });
    });
    if (atrValues.length) await tx.insert(atribuicoes).values(atrValues);

    return {
      loteId,
      nLancamentos: movsNovas.length,
      nCadastros: cadsCriar.length,
      nAtribuicoes: atrValues.length,
    };
  });
}
