/**
 * Cálculo do saldo derivado e do extrato/razão (ADR-0002, spec §4.1).
 * Funções PURAS: a camada de dados (db/queries/saldo) busca as linhas e as
 * entrega aqui. Todo valor em centavos inteiros (ADR-0005).
 *
 * Saldo = Σ pagamentos + Σ ajustes − Σ mensalidades.
 * Negativo = deve à Loja; positivo = crédito. Corrente único (não casa competência).
 */

export type TipoLancamento = "mensalidade" | "pagamento" | "ajuste";

/** Uma fonte do razão. `valor` sempre em centavos. Para mensalidades e pagamentos
 * é positivo; para ajustes é sinalizado. */
export type Lancamento = {
  data: string; // AAAA-MM-DD (mensalidade usa o 1º dia da competência)
  valor: number;
  descricao?: string;
};

export type FontesLedger = {
  mensalidades: Lancamento[];
  pagamentos: Lancamento[];
  ajustes: Lancamento[];
};

const soma = (xs: Lancamento[]) => xs.reduce((acc, x) => acc + x.valor, 0);

export type OpcoesSaldo = {
  /**
   * Apura o saldo só com lançamentos até esta data (ISO `AAAA-MM-DD`, inclusive)
   * — a **Data de Apuração** (CONTEXT.md). Como a mensalidade usa o 1º dia da
   * competência, `data ≤ D` equivale a "competência ≤ mês de D". Sem valor =
   * saldo ao vivo (soma tudo). Não muda o corrente único (ADR-0002/0003): é só o
   * ponto no tempo em que se lê o corrente.
   */
  ateData?: string;
};

/** Saldo derivado (centavos). Negativo = deve. */
export function calcularSaldo(
  f: FontesLedger,
  opcoes: OpcoesSaldo = {},
): number {
  const { ateData } = opcoes;
  const ate = (xs: Lancamento[]) =>
    ateData ? xs.filter((x) => x.data <= ateData) : xs;
  return (
    soma(ate(f.pagamentos)) + soma(ate(f.ajustes)) - soma(ate(f.mensalidades))
  );
}

export type LinhaExtrato = {
  tipo: TipoLancamento;
  data: string;
  /** Efeito no saldo (centavos, sinalizado): mensalidade −, pagamento +, ajuste ±. */
  delta: number;
  /** Saldo acumulado após esta linha. */
  saldoCorrente: number;
  descricao?: string;
};

// Desempate estável quando a data coincide: mensalidade gera a dívida antes de
// o pagamento abatê-la, e o ajuste vem por último.
const ORDEM_TIPO: Record<TipoLancamento, number> = {
  mensalidade: 0,
  pagamento: 1,
  ajuste: 2,
};

/**
 * Monta o extrato ordenado por data com saldo corrente (running balance).
 * O saldo final da última linha é igual a `calcularSaldo`.
 */
export function montarExtrato(f: FontesLedger): LinhaExtrato[] {
  const bruto: Omit<LinhaExtrato, "saldoCorrente">[] = [
    ...f.mensalidades.map((m) => ({
      tipo: "mensalidade" as const,
      data: m.data,
      delta: -m.valor,
      descricao: m.descricao,
    })),
    ...f.pagamentos.map((p) => ({
      tipo: "pagamento" as const,
      data: p.data,
      delta: p.valor,
      descricao: p.descricao,
    })),
    ...f.ajustes.map((a) => ({
      tipo: "ajuste" as const,
      data: a.data,
      delta: a.valor,
      descricao: a.descricao,
    })),
  ];

  bruto.sort((a, b) => {
    if (a.data !== b.data) return a.data < b.data ? -1 : 1;
    return ORDEM_TIPO[a.tipo] - ORDEM_TIPO[b.tipo];
  });

  let saldo = 0;
  return bruto.map((linha) => {
    saldo += linha.delta;
    return { ...linha, saldoCorrente: saldo };
  });
}
