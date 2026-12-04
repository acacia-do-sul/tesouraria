import {
  agruparLinhas,
  centavosBR,
  dataBR,
  type ExtratoLido,
  type LancamentoExtrato,
  type TextoPdf,
} from "./tipos";

/**
 * Leitor do extrato de conta corrente do Sicoob (plataforma SISBR).
 *
 * Layout: cabeçalho com COOP., CONTA e PERÍODO; tabela DATA | HISTÓRICO | VALOR.
 * Um lançamento é uma linha com data `DD/MM` e valor `1.234,56C|D`, seguida de
 * linhas de continuação (tipo do PIX, nome, CPF/CNPJ mascarado, memo, `DOC.:`),
 * que podem continuar na página seguinte. Linhas de saldo servem à conferência.
 * A tabela termina em "RESUMO".
 */

const LINHA_LANCAMENTO =
  /^(\d{2})\/(\d{2}) (.+?) (\d{1,3}(?:\.\d{3})*,\d{2})([CD*])$/;
const ROTULOS_PIX = /^(pix recebido|pix enviado|transfer[eê]ncia pix)$/i;
const DOC = /^DOC\.:\s*(.*)$/i;
const REMETENTE = /^REM\.:\s*(.+)$/i;
/** CPF mascarado (***.528.806-**) ou CNPJ (20.414.066 0001-35 / 20.414.066/0001-35). */
const IDENTIFICACAO =
  /^(\*{3}\.\d{3}\.\d{3}-\*{2}|\d{2}\.\d{3}\.\d{3}[ /]?\d{4}-\d{2})$/;

type Bruto = {
  dia: string;
  mes: string;
  historico: string;
  valor: number;
  extras: string[];
};

export function lerSicoob(itens: TextoPdf[]): ExtratoLido {
  const linhas = agruparLinhas(itens);
  const todo = linhas.map((l) => l.texto).join("\n");

  const coop = /COOP\.:\s*([\d-]+)/.exec(todo)?.[1];
  const conta = /CONTA:\s*([\d.-]+)/.exec(todo)?.[1];
  const periodo =
    /PER[IÍ]ODO:\s*(\d{2}\/\d{2}\/\d{4})\s*-\s*(\d{2}\/\d{2}\/\d{4})/.exec(
      todo,
    );
  if (!coop || !conta || !periodo) {
    throw new Error(
      "Extrato do Sicoob sem cooperativa, conta ou período no cabeçalho.",
    );
  }
  const de = dataBR(periodo[1]);
  const ate = dataBR(periodo[2]);
  const anoFim = Number(ate.slice(0, 4));
  const mesFim = Number(ate.slice(5, 7));
  // O extrato só traz DD/MM: o ano vem do período (mês depois do fim = ano anterior).
  const iso = (dia: string, mes: string) =>
    `${Number(mes) > mesFim ? anoFim - 1 : anoFim}-${mes}-${dia}`;

  let saldoAnterior: number | null = null;
  let saldoFinal: number | null = null;
  const brutos: Bruto[] = [];
  let atual: Bruto | null = null;
  let dentro = false;

  for (const { texto } of linhas) {
    if (!dentro) {
      if (/HIST[OÓ]RICO DE MOVIMENTA/i.test(texto)) dentro = true;
      continue;
    }
    if (/^RESUMO\b/.test(texto)) break;
    if (/^DATA HIST[OÓ]RICO VALOR$/i.test(texto)) continue;

    const m = LINHA_LANCAMENTO.exec(texto);
    if (m) {
      atual = null;
      const [, dia, mes, historico, valorTxt, sinal] = m;
      const valor = centavosBR(valorTxt) * (sinal === "D" ? -1 : 1);
      if (/^SALDO ANTERIOR$/i.test(historico)) {
        saldoAnterior = valor;
      } else if (/^SALDO DO DIA$/i.test(historico)) {
        saldoFinal = valor;
      } else if (/^SALDO BLOQ/i.test(historico) || sinal === "*") {
        // saldo bloqueado: informativo, não é lançamento
      } else {
        atual = { dia, mes, historico, valor, extras: [] };
        brutos.push(atual);
      }
      continue;
    }
    // Continuação do lançamento corrente (inclusive na página seguinte).
    if (atual) atual.extras.push(texto);
  }

  const lancamentos: LancamentoExtrato[] = brutos.map((b) => ({
    data: iso(b.dia, b.mes),
    valor: b.valor,
    historico: b.historico,
    ...detalhar(b.extras),
  }));

  return {
    banco: "sicoob",
    contaExtrato: `SICOOB ${coop}/${conta}`,
    periodo: { de, ate },
    saldoAnterior,
    saldoFinal,
    lancamentos,
  };
}

/** Separa contraparte, documento e memo das linhas de continuação. */
function detalhar(extras: string[]): {
  contraparte: string | null;
  documento: string | null;
  memo: string | null;
} {
  let documento: string | null = null;
  let remetente: string | null = null;
  const resto: string[] = [];
  for (const l of extras) {
    const doc = DOC.exec(l);
    if (doc) {
      const v = doc[1].trim();
      documento = /^\d+$/.test(v) ? v : null; // "DOC.: Pix" não identifica nada
      continue;
    }
    const rem = REMETENTE.exec(l);
    if (rem) {
      remetente = rem[1].trim();
      continue;
    }
    if (ROTULOS_PIX.test(l)) continue;
    resto.push(l);
  }

  // O nome vem logo antes do CPF/CNPJ mascarado; o que vem depois é a mensagem.
  const iId = resto.findIndex((l) => IDENTIFICACAO.test(l));
  let contraparte: string | null;
  let memoLinhas: string[];
  if (iId > 0) {
    contraparte = resto[iId - 1];
    memoLinhas = resto.slice(iId + 1);
  } else if (iId === 0) {
    contraparte = remetente;
    memoLinhas = resto.slice(1);
  } else {
    contraparte = remetente;
    memoLinhas = resto;
  }
  return { contraparte, documento, memo: juntarMemo(memoLinhas) };
}

/** Junta as linhas da mensagem; pedaço curtinho é quebra no meio da palavra. */
function juntarMemo(linhas: string[]): string | null {
  let out = "";
  for (const l of linhas) {
    out += out === "" || l.length <= 2 ? l : ` ${l}`;
  }
  return out.trim() || null;
}
