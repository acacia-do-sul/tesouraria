import { createHash } from "node:crypto";
import { casarObreiro, semelhanca } from "./nomes";
import type { ExtratoLido, LancamentoExtrato } from "./tipos";

/** Normalização CONGELADA do texto da chave (ver `chavesDoExtrato`). */
function textoDaChave(s: string): string {
  return s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/**
 * Montagem PURA da prévia do import de extrato: decide, para cada linha, se é
 * nova, já importada (mesma chave) ou já lançada à mão — e sugere obreiro,
 * plano e centro. Não toca no banco: a camada de dados entrega o `Contexto`.
 */

export type StatusLinha = "nova" | "ja_importada" | "ja_lancada";

export type LinhaPrevia = {
  chave: string;
  data: string;
  valor: number;
  historico: string;
  contraparte: string | null;
  memo: string | null;
  /** Descrição que o lançamento terá no sistema. */
  descricao: string;
  status: StatusLinha;
  /** Descrição do lançamento já existente com que esta linha casou. */
  duplicataDe: string | null;
  /** Vai ser gravada? (padrão: só as novas) */
  incluir: boolean;
  obreiroId: number | null;
  planoId: number | null;
  centroId: number | null;
  fornecedor: boolean;
  /** De onde veio a sugestão de plano/centro (para exibir). */
  sugestao: "obreiro" | "historico" | null;
};

export type MovExistente = {
  id: number;
  data: string;
  valor: number;
  descricao: string | null;
  extratoChave: string | null;
};

export type Contexto = {
  /** Chaves de extrato já gravadas (entre as desta prévia). */
  chavesExistentes: Set<string>;
  /** Lançamentos da mesma conta no período do extrato. */
  movsDaConta: MovExistente[];
  obreiros: { id: number; nome: string; status: string }[];
  /** Lançamentos classificados, mais recentes primeiro. */
  historico: {
    descricao: string | null;
    valor: number;
    planoId: number;
    centroId: number | null;
    fornecedor: boolean;
  }[];
  /** Plano/centro mais usados em pagamentos de obreiros. */
  pagamento: { planoId: number | null; centroId: number | null };
};

/**
 * Chave estável de uma linha: conta do extrato + data + valor + contraparte +
 * documento + nº da ocorrência (duas linhas idênticas no mesmo dia são 2 chaves).
 * Extratos sobrepostos geram a mesma chave para a mesma linha.
 *
 * ATENÇÃO: a chave fica gravada no banco. Mudar como ela é calculada faz as
 * linhas já importadas deixarem de ser reconhecidas como "já importadas" (a
 * checagem de "já lançado" por data+valor ainda segura, mas não mude à toa).
 * Por isso o texto usa uma normalização própria, separada da de comparação.
 */
export function chavesDoExtrato(e: ExtratoLido): string[] {
  const vistas = new Map<string, number>();
  return e.lancamentos.map((l) => {
    const base = [
      e.contaExtrato,
      l.data,
      l.valor,
      textoDaChave(l.contraparte ?? l.historico),
      l.documento ?? "",
    ].join("|");
    const n = (vistas.get(base) ?? 0) + 1;
    vistas.set(base, n);
    return createHash("sha256")
      .update(`${base}|${n}`)
      .digest("hex")
      .slice(0, 40);
  });
}

/** Descrição do lançamento: quem pagou/recebeu (ou o histórico) + a mensagem. */
export function descricaoDe(l: LancamentoExtrato): string {
  const base = (l.contraparte ?? l.historico).trim().toUpperCase();
  return (l.memo ? `${base} — ${l.memo}` : base).slice(0, 240);
}

export function montarPreviaExtrato(
  e: ExtratoLido,
  ctx: Contexto,
): LinhaPrevia[] {
  const chaves = chavesDoExtrato(e);
  const chavesDesteExtrato = new Set(chaves);
  // Candidatos a "já lançado": lançamentos da conta que não vieram DESTE extrato.
  const usados = new Set<number>();
  const candidatos = ctx.movsDaConta.filter(
    (m) => !m.extratoChave || !chavesDesteExtrato.has(m.extratoChave),
  );

  return e.lancamentos.map((l, i): LinhaPrevia => {
    const chave = chaves[i];
    const descricao = descricaoDe(l);
    const linha: LinhaPrevia = {
      chave,
      data: l.data,
      valor: l.valor,
      historico: l.historico,
      contraparte: l.contraparte,
      memo: l.memo,
      descricao,
      status: "nova",
      duplicataDe: null,
      incluir: true,
      obreiroId: null,
      planoId: null,
      centroId: null,
      fornecedor: false,
      sugestao: null,
    };

    if (ctx.chavesExistentes.has(chave)) {
      return { ...linha, status: "ja_importada", incluir: false };
    }

    // Lançado à mão: mesma data e valor, 1-para-1, desempate pelo nome.
    const mesmos = candidatos.filter(
      (m) => !usados.has(m.id) && m.data === l.data && m.valor === l.valor,
    );
    if (mesmos.length > 0) {
      const dup = mesmos.reduce((a, b) =>
        semelhanca(b.descricao, descricao) > semelhanca(a.descricao, descricao)
          ? b
          : a,
      );
      usados.add(dup.id);
      linha.status = "ja_lancada";
      linha.duplicataDe = dup.descricao ?? "(sem descrição)";
      linha.incluir = false;
    }

    // Sugestões (valem também se o usuário decidir incluir uma "já lançada").
    if (l.valor > 0) {
      const ativos = ctx.obreiros.filter((o) => o.status === "Ativo");
      const ob =
        casarObreiro(l.contraparte, ativos) ??
        casarObreiro(l.contraparte, ctx.obreiros);
      if (ob) {
        linha.obreiroId = ob.id;
        linha.planoId = ctx.pagamento.planoId;
        linha.centroId = ctx.pagamento.centroId;
        linha.sugestao = "obreiro";
        return linha;
      }
    }
    let melhor: Contexto["historico"][number] | null = null;
    let melhorScore = 0;
    for (const h of ctx.historico) {
      if (h.valor > 0 !== l.valor > 0) continue; // entrada com entrada
      const s = semelhanca(h.descricao, descricao);
      if (s > melhorScore) {
        melhor = h;
        melhorScore = s;
      }
    }
    if (melhor && melhorScore >= 0.6) {
      linha.planoId = melhor.planoId;
      linha.centroId = melhor.centroId;
      linha.fornecedor = melhor.fornecedor;
      linha.sugestao = "historico";
    }
    return linha;
  });
}
