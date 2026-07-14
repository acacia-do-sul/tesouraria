/**
 * Lógica PURA da geração de competência (spec §4.2, §4.3 · ADR-0001/0003).
 * No espírito de `lib/ledger.ts`: a camada de dados (actions/queries) busca as
 * linhas e as entrega aqui; esta função não toca no banco.
 *
 * Responde às três perguntas que definem a idempotência e o congelamento:
 *  1. QUAIS agendamentos são promovidos (efetivo_em ≤ C e ainda não aplicados)?
 *  2. QUAIS obreiros geram mensalidade (Ativos após promoção, sem mensalidade em C)?
 *  3. QUAL o valor CONGELADO de cada mensalidade (componentes do relacionamento vigente)?
 *
 * Todo valor em centavos inteiros (ADR-0005). Competência = `AAAA-MM` (ADR-0006).
 */

import { compareCompetencia } from "@/lib/dates";

export type RelacionamentoPreco = {
  id: number;
  loja: number;
  agape: number;
  festa: number;
};

export type ObreiroParaGeracao = {
  id: number;
  status: "Ativo" | "Inativo";
  relacionamentoId: number;
};

export type AgendamentoParaGeracao = {
  id: number;
  obreiroId: number;
  tipo: "trocar" | "inativar";
  novoRelacionamentoId: number | null;
  efetivoEm: string; // AAAA-MM
  aplicado: boolean;
};

/** Uma promoção a aplicar no banco durante a geração. */
export type Promocao = {
  agendamentoId: number;
  obreiroId: number;
  tipo: "trocar" | "inativar";
  novoRelacionamentoId: number | null;
};

/** Uma mensalidade a inserir, com os componentes já CONGELADOS. */
export type MensalidadeACriar = {
  obreiroId: number;
  loja: number;
  agape: number;
  festa: number;
  valor: number;
};

export type PlanoGeracao = {
  promocoes: Promocao[];
  mensalidades: MensalidadeACriar[];
  nObreiros: number;
  total: number;
};

/** Componentes congelados a partir do relacionamento vigente. ISENTO → tudo zero. */
export function componentesCongelados(
  rel: RelacionamentoPreco,
): MensalidadeACriar {
  return {
    obreiroId: 0,
    loja: rel.loja,
    agape: rel.agape,
    festa: rel.festa,
    valor: rel.loja + rel.agape + rel.festa,
  };
}

type PlanejarInput = {
  competencia: string;
  obreiros: ObreiroParaGeracao[];
  agendamentos: AgendamentoParaGeracao[];
  relacionamentos: RelacionamentoPreco[];
  /** Obreiros que JÁ possuem mensalidade nesta competência (idempotência por obreiro). */
  obreirosComMensalidade: Set<number>;
};

/**
 * Planeja a geração de uma competência SEM efetivá-la. Determinístico e puro.
 *
 * - Promove agendamentos com `efetivo_em ≤ C` ainda não aplicados: `trocar` muda o
 *   relacionamento vigente; `inativar` marca o obreiro como Inativo (não gera).
 * - Gera 1 mensalidade por obreiro Ativo (após promoção) que ainda não tem mensalidade
 *   em C, com os componentes congelados do relacionamento vigente.
 *
 * A idempotência de nível competência (abortar se C já foi gerada) é decidida por quem
 * chama, contra a tabela `geracoes`; aqui a proteção é por obreiro (`obreirosComMensalidade`).
 */
export function planejarGeracao(input: PlanejarInput): PlanoGeracao {
  const { competencia, obreiros, relacionamentos, obreirosComMensalidade } =
    input;

  const relPorId = new Map(relacionamentos.map((r) => [r.id, r]));

  // Agendamentos que entram: efetivo_em ≤ C e ainda não aplicados. Ordem estável
  // (efetivo_em asc, depois id asc) para que o último agendado prevaleça.
  const entrando = input.agendamentos
    .filter(
      (a) => !a.aplicado && compareCompetencia(a.efetivoEm, competencia) <= 0,
    )
    .sort((a, b) =>
      a.efetivoEm === b.efetivoEm
        ? a.id - b.id
        : compareCompetencia(a.efetivoEm, b.efetivoEm),
    );

  // Estado efetivo de cada obreiro após aplicar as promoções.
  const efetivo = new Map(
    obreiros.map((o) => [
      o.id,
      { status: o.status, relacionamentoId: o.relacionamentoId },
    ]),
  );

  const promocoes: Promocao[] = [];
  for (const ag of entrando) {
    const est = efetivo.get(ag.obreiroId);
    if (!est) continue; // agendamento órfão — ignora
    if (ag.tipo === "inativar") {
      est.status = "Inativo";
    } else if (ag.tipo === "trocar" && ag.novoRelacionamentoId != null) {
      est.relacionamentoId = ag.novoRelacionamentoId;
    } else {
      continue; // trocar sem destino — não aplica
    }
    promocoes.push({
      agendamentoId: ag.id,
      obreiroId: ag.obreiroId,
      tipo: ag.tipo,
      novoRelacionamentoId: ag.novoRelacionamentoId,
    });
  }

  const mensalidades: MensalidadeACriar[] = [];
  let total = 0;
  for (const o of obreiros) {
    const est = efetivo.get(o.id);
    if (est?.status !== "Ativo") continue; // inativos não geram
    if (obreirosComMensalidade.has(o.id)) continue; // idempotência por obreiro
    const rel = relPorId.get(est.relacionamentoId);
    if (!rel) continue; // relacionamento inexistente — não gera
    const comp = componentesCongelados(rel);
    mensalidades.push({ ...comp, obreiroId: o.id });
    total += comp.valor;
  }

  return {
    promocoes,
    mensalidades,
    nObreiros: mensalidades.length,
    total,
  };
}
