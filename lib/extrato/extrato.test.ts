import { describe, expect, it } from "vitest";
import { conferir, lerExtrato } from "./ler";
import { casarObreiro, semelhanca } from "./nomes";
import { type Contexto, chavesDoExtrato, montarPreviaExtrato } from "./previa";
import type { ExtratoLido, TextoPdf } from "./tipos";

/** Monta pedaços de texto a partir de linhas [x, texto][] de cima para baixo. */
function pagina(
  n: number,
  linhas: [number, ...[number, string][]][],
): TextoPdf[] {
  return linhas.flatMap(([y, ...cols]) =>
    cols.map(([x, texto]) => ({ pagina: n, x, y, texto })),
  );
}

// ---- Sicoob ---------------------------------------------------------------
const sicoob: TextoPdf[] = [
  ...pagina(1, [
    [800, [276, "SICOOB"]],
    [745, [98, "02/01/2027"], [222, "EXTRATO CONTA CORRENTE"]],
    [730, [98, "COOP.:"], [139, "1111-1 / SICOOB TESTE"]],
    [716, [98, "CONTA:"], [143, "12.345-6 / LOJA TESTE"]],
    [701, [98, "PERÍODO:"], [156, "30/12/2026 - 02/01/2027"]],
    [677, [211, "HISTÓRICO DE MOVIMENTAÇÃO"]],
    [663, [98, "DATA"], [140, "HISTÓRICO"], [460, "VALOR"]],
    [649, [98, "29/12"], [140, "SALDO ANTERIOR"], [446, "1.000,00C"]],
    [634, [98, "29/12"], [140, "SALDO BLOQ.ANTERIOR"], [469, "0,00*"]],
    [620, [98, "30/12"], [140, "PIX RECEB.OUTRA IF"], [456, "317,00C"]],
    [605, [140, "Pix recebido"]],
    [591, [140, "Fulano T Beltrano Silva"]],
    [577, [140, "***.111.222-**"]],
    [562, [140, "DOC.: Pix"]],
    [548, [98, "30/12"], [140, "TAR.MANUT.CTA ATIVA"], [455, "15,90D"]],
    [533, [140, "DOC.: 69"]],
    [519, [98, "30/12"], [140, "SALDO DO DIA"], [446, "1.301,10C"]],
    [505, [98, "02/01"], [140, "TRANSF.RECEB-PIX SI"], [456, "139,00C"]],
    [490, [140, "REM.: CICLANO DE SOUZA"]],
    [476, [140, "Transferência Pix"]],
    [461, [140, "Ciclano de Souza"]],
  ]),
  // o lançamento continua na página 2
  ...pagina(2, [
    [800, [140, "***.333.444-**"]],
    [786, [140, "Comprovante ref ao mes dezembr"]],
    [771, [140, "o"]],
    [757, [140, "DOC.: 29671226"]],
    [743, [98, "02/01"], [140, "PIX EMIT.OUTRA IF"], [455, "1.200,00D"]],
    [728, [140, "Pix enviado"]],
    [714, [140, "Empresa de Limpeza LTDA"]],
    [700, [140, "20.414.066 0001-35"]],
    [685, [140, "DOC.: Pix"]],
    [671, [98, "02/01"], [140, "SALDO DO DIA"], [446, "240,10C"]],
    [640, [211, "RESUMO"]],
    [620, [98, "(+) SALDO EM CONTA:"], [446, "240,10C"]],
  ]),
];

describe("lerExtrato — Sicoob", () => {
  const e = lerExtrato(sicoob);

  it("lê conta, período e saldos", () => {
    expect(e.banco).toBe("sicoob");
    expect(e.contaExtrato).toBe("SICOOB 1111-1/12.345-6");
    expect(e.periodo).toEqual({ de: "2026-12-30", ate: "2027-01-02" });
    expect(e.saldoAnterior).toBe(100000);
    expect(e.saldoFinal).toBe(24010);
  });

  it("monta os lançamentos, com ano certo na virada e continuação entre páginas", () => {
    expect(e.lancamentos).toEqual([
      {
        data: "2026-12-30",
        valor: 31700,
        historico: "PIX RECEB.OUTRA IF",
        contraparte: "Fulano T Beltrano Silva",
        documento: null,
        memo: null,
      },
      {
        data: "2026-12-30",
        valor: -1590,
        historico: "TAR.MANUT.CTA ATIVA",
        contraparte: null,
        documento: "69",
        memo: null,
      },
      {
        data: "2027-01-02",
        valor: 13900,
        historico: "TRANSF.RECEB-PIX SI",
        contraparte: "Ciclano de Souza",
        documento: "29671226",
        memo: "Comprovante ref ao mes dezembro",
      },
      {
        data: "2027-01-02",
        valor: -120000,
        historico: "PIX EMIT.OUTRA IF",
        contraparte: "Empresa de Limpeza LTDA",
        documento: null,
        memo: null,
      },
    ]);
  });

  it("confere saldo anterior + lançamentos = saldo final", () => {
    expect(conferir(e)).toEqual({ ok: true, diferenca: 0 });
    const faltando = { ...e, lancamentos: e.lancamentos.slice(1) };
    expect(conferir(faltando)).toEqual({ ok: false, diferenca: 31700 });
  });
});

// ---- Banco do Brasil --------------------------------------------------------
const bb: TextoPdf[] = pagina(1, [
  [803, [25, "Extrato de Conta Corrente"]],
  [
    767,
    [20, "Período: 01 a 03/12/2026"],
    [220, "Agência: 32-9"],
    [293, "Conta: 99999-9"],
  ],
  [740, [30, "Lançamentos"]],
  [
    726,
    [30, "Dia"],
    [99, "Lote"],
    [148, "Documento"],
    [265, "Histórico"],
    [550, "Valor"],
  ],
  [711, [30, "18/11/2026"], [265, "Saldo Anterior"], [521, "6.955,17 (+)"]],
  [696, [265, "Pagamento Fatura de Água"]],
  [691, [30, "25/11/2026"], [99, "13013"], [148, "43580"], [532, "149,16 (-)"]],
  [685, [265, "CIA DE SANEAMEN MG-COPASA"]],
  [
    671,
    [30, "25/11/2026"],
    [99, "103"],
    [265, "Saldo do dia"],
    [521, "6.806,01 (+)"],
  ],
  [656, [265, "Pix - Recebido"]],
  [
    651,
    [30, "03/12/2026"],
    [99, "103"],
    [148, "30606426006502"],
    [529, "139,00"],
    [560, "(+)"],
  ],
  [645, [265, "03/12 06:06 00035250399649 FULANO BEL"]],
  [631, [30, "03/12/2026"], [265, "S A L D O"], [521, "6.945,01 (+)"]],
  [609, [30, "Informações Adicionais"]],
  [469, [30, "Lançamentos Futuros"]],
  [
    439,
    [30, "10/12/2026"],
    [100, "Pagamento de Telefone"],
    [527, "173,31 (-)"],
  ],
]);

describe("lerExtrato — Banco do Brasil", () => {
  const e = lerExtrato(bb);

  it("lê conta, período, saldos e ignora lançamentos futuros", () => {
    expect(e.contaExtrato).toBe("BB 32-9/99999-9");
    expect(e.periodo).toEqual({ de: "2026-12-01", ate: "2026-12-03" });
    expect(e.saldoAnterior).toBe(695517);
    expect(e.saldoFinal).toBe(694501);
    expect(conferir(e).ok).toBe(true);
  });

  it("junta o histórico de cima e de baixo da linha do valor", () => {
    expect(e.lancamentos).toEqual([
      {
        data: "2026-11-25",
        valor: -14916,
        historico: "Pagamento Fatura de Água",
        contraparte: "CIA DE SANEAMEN MG-COPASA",
        documento: "43580",
        memo: null,
      },
      {
        data: "2026-12-03",
        valor: 13900,
        historico: "Pix - Recebido",
        contraparte: "FULANO BEL",
        documento: "30606426006502",
        memo: null,
      },
    ]);
  });
});

it("recusa formato desconhecido", () => {
  expect(() =>
    lerExtrato(pagina(1, [[800, [10, "Fatura do cartão"]]])),
  ).toThrow(/não reconhecido/);
});

// ---- Nomes ------------------------------------------------------------------
describe("casarObreiro", () => {
  const obreiros = [
    { id: 1, nome: "Fulano Tadeu Beltrano Silva" },
    { id: 2, nome: "Luiz Agápito Maritan" },
    { id: 3, nome: "Luiz Henrique Maritan" },
    { id: 4, nome: "Rogério Batista de Azevedo" },
    { id: 5, nome: "Pedro Mezes Souza" },
  ];
  it("aceita abreviação, falta de acento e nome cortado", () => {
    expect(casarObreiro("Fulano T Beltrano Silva", obreiros)?.id).toBe(1);
    expect(casarObreiro("Luiz Agapito Maritan", obreiros)?.id).toBe(2);
    expect(casarObreiro("ROGERIO BAT", obreiros)?.id).toBe(4);
    expect(casarObreiro("Pedro Menezes Souza", obreiros)?.id).toBe(5);
  });
  it("não sugere com pouca semelhança ou empate", () => {
    expect(casarObreiro("Maria Reis Almeida", obreiros)).toBeNull();
    expect(casarObreiro("Luiz Maritan", obreiros)).toBeNull(); // 2 e 3 empatam
  });
});

it("semelhanca expande abreviações do banco", () => {
  expect(semelhanca("TAR.MANUT.CTA ATIVA", "TARIFA MANUT CONTA")).toBe(1);
  expect(semelhanca("CIA DE SANEAMEN MG-COPASA", "COPASA")).toBe(1);
  expect(semelhanca("JOSE BENEDITO", "JOSE CARLOS SOUZA")).toBe(0.5);
  expect(semelhanca("MG", "MG SERVICOS")).toBe(0);
});

// ---- Prévia -----------------------------------------------------------------
describe("montarPreviaExtrato", () => {
  const extrato: ExtratoLido = {
    banco: "sicoob",
    contaExtrato: "SICOOB 1/2",
    periodo: { de: "2026-12-01", ate: "2026-12-03" },
    saldoAnterior: null,
    saldoFinal: null,
    lancamentos: [
      {
        data: "2026-12-01",
        valor: 31700,
        historico: "PIX",
        contraparte: "Fulano T Beltrano Silva",
        documento: null,
        memo: null,
      },
      {
        data: "2026-12-01",
        valor: -1590,
        historico: "TAR.MANUT.CTA ATIVA",
        contraparte: null,
        documento: "69",
        memo: null,
      },
      {
        data: "2026-12-02",
        valor: 13900,
        historico: "PIX",
        contraparte: "Ciclano Souza",
        documento: null,
        memo: null,
      },
      {
        data: "2026-12-02",
        valor: 13900,
        historico: "PIX",
        contraparte: "Ciclano Souza",
        documento: null,
        memo: null,
      },
      {
        data: "2026-12-03",
        valor: 76000,
        historico: "PIX",
        contraparte: "Maria Reis",
        documento: null,
        memo: "conserto",
      },
    ],
  };
  const chaves = chavesDoExtrato(extrato);
  const base: Contexto = {
    chavesExistentes: new Set(),
    movsDaConta: [],
    obreiros: [
      { id: 1, nome: "Fulano Tadeu Beltrano Silva", status: "Ativo" },
      { id: 2, nome: "Ciclano de Souza", status: "Ativo" },
    ],
    historico: [
      {
        descricao: "TARIFA MANUT CONTA",
        valor: -1590,
        planoId: 30,
        centroId: 3,
        fornecedor: false,
      },
    ],
    pagamento: { planoId: 10, centroId: 1 },
  };

  it("chave é estável e diferencia linhas idênticas no mesmo dia", () => {
    expect(chavesDoExtrato(extrato)).toEqual(chaves);
    expect(new Set(chaves).size).toBe(5);
    // extrato sobreposto (outro período) gera a mesma chave para a mesma linha
    const outro = { ...extrato, lancamentos: extrato.lancamentos.slice(2) };
    expect(chavesDoExtrato(outro)).toEqual(chaves.slice(2));
  });

  it("sugere obreiro, plano de pagamento e classificação pelo histórico", () => {
    const p = montarPreviaExtrato(extrato, base);
    expect(p.map((l) => l.status)).toEqual([
      "nova",
      "nova",
      "nova",
      "nova",
      "nova",
    ]);
    expect(p[0]).toMatchObject({
      obreiroId: 1,
      planoId: 10,
      centroId: 1,
      sugestao: "obreiro",
    });
    expect(p[1]).toMatchObject({
      obreiroId: null,
      planoId: 30,
      centroId: 3,
      sugestao: "historico",
    });
    expect(p[2].obreiroId).toBe(2);
    expect(p[4]).toMatchObject({
      obreiroId: null,
      planoId: null,
      descricao: "MARIA REIS — conserto",
    });
  });

  it("reimportar marca tudo como já importado (nada é incluído)", () => {
    const p = montarPreviaExtrato(extrato, {
      ...base,
      chavesExistentes: new Set(chaves),
    });
    expect(p.every((l) => l.status === "ja_importada" && !l.incluir)).toBe(
      true,
    );
  });

  it("casa lançamento feito à mão 1-para-1 (mesma data e valor)", () => {
    const p = montarPreviaExtrato(extrato, {
      ...base,
      movsDaConta: [
        {
          id: 7,
          data: "2026-12-02",
          valor: 13900,
          descricao: "CICLANO DE SOUZA",
          extratoChave: null,
        },
        {
          id: 8,
          data: "2026-12-01",
          valor: -1590,
          descricao: "TARIFA MANUT CONTA",
          extratoChave: null,
        },
      ],
    });
    expect(p[1]).toMatchObject({
      status: "ja_lancada",
      incluir: false,
      duplicataDe: "TARIFA MANUT CONTA",
    });
    // dois PIX iguais no dia, só um lançado à mão → o outro continua novo
    expect(p[2]).toMatchObject({ status: "ja_lancada", incluir: false });
    expect(p[3]).toMatchObject({ status: "nova", incluir: true });
  });
});
