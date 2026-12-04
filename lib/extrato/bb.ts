import {
  agruparLinhas,
  centavosBR,
  dataBR,
  type ExtratoLido,
  type LancamentoExtrato,
  type LinhaPdf,
  type TextoPdf,
} from "./tipos";

/**
 * Leitor do extrato de conta corrente do Banco do Brasil.
 *
 * Layout: cabeçalho com Período, Agência e Conta; tabela Dia | Lote | Documento |
 * Histórico | Valor. O histórico de um lançamento ocupa 1–2 linhas visuais
 * posicionadas ACIMA e ABAIXO da linha do valor, então cada linha sem data é
 * ligada à linha com data mais próxima (pela altura). A tabela termina em
 * "Informações Adicionais" / "Lançamentos Futuros" (futuros não entram).
 */

const DATA = /^\d{2}\/\d{2}\/\d{4}$/;
const VALOR = /(\d{1,3}(?:\.\d{3})*,\d{2})\s*\(([+-])\)\s*$/;
const FIM = /^(informa[cç][oõ]es adicionais|lan[cç]amentos futuros)/i;
/** "03/12 06:06 00035250399649 ROGELIO BAT" → "ROGELIO BAT". */
const PREFIXO_PIX = /^\d{2}\/\d{2}\s+\d{2}:\d{2}\s+\d+\s*/;

/** O valor (ou um pedaço dele, se o PDF separar "149,16" de "(-)"). */
function ehValor(t: string): boolean {
  const s = t.trim();
  return VALOR.test(s) || /^[\d.]+,\d{2}$/.test(s) || /^\([+-]\)$/.test(s);
}

type Colunas = { lote: number; documento: number; historico: number };
type LinhaData = { linha: LinhaPdf; historico: { y: number; texto: string }[] };

export function lerBB(itens: TextoPdf[]): ExtratoLido {
  const linhas = agruparLinhas(itens, 1);
  const todo = linhas.map((l) => l.texto).join("\n");

  const agencia = /Ag[eê]ncia:\s*([\d-]+)/i.exec(todo)?.[1];
  const conta = /Conta:\s*([\d-]+)/i.exec(todo)?.[1];
  const periodo = /Per[ií]odo:\s*(\d{2})\s*a\s*(\d{2})\/(\d{2})\/(\d{4})/i.exec(
    todo,
  );
  if (!agencia || !conta || !periodo) {
    throw new Error(
      "Extrato do Banco do Brasil sem agência, conta ou período no cabeçalho.",
    );
  }
  const [, diaDe, diaAte, mes, ano] = periodo;

  // Recorta a tabela de lançamentos de cada página e lê as colunas do cabeçalho.
  let colunas: Colunas | null = null;
  let dentro = false;
  let acabou = false;
  const porPagina = new Map<number, LinhaPdf[]>();
  for (const l of linhas) {
    if (acabou) break;
    if (/^Dia Lote Documento Hist[oó]rico Valor$/i.test(l.texto)) {
      const x = (rotulo: RegExp) =>
        l.itens.find((i) => rotulo.test(i.texto.trim()))?.x ?? 0;
      colunas = {
        lote: x(/^Lote$/i),
        documento: x(/^Documento$/i),
        historico: x(/^Hist[oó]rico$/i),
      };
      dentro = true;
      porPagina.set(l.pagina, []); // descarta o que veio antes do cabeçalho
      continue;
    }
    if (!dentro) continue;
    if (FIM.test(l.texto)) {
      acabou = true;
      continue;
    }
    const lista = porPagina.get(l.pagina) ?? [];
    lista.push(l);
    porPagina.set(l.pagina, lista);
  }
  if (!colunas) {
    throw new Error("Extrato do Banco do Brasil sem a tabela de lançamentos.");
  }
  const col = colunas;

  // Liga cada linha de histórico (sem data) à linha com data mais próxima.
  const comData: LinhaData[] = [];
  for (const pagina of [...porPagina.keys()].sort((a, b) => a - b)) {
    const doPagina = porPagina.get(pagina) ?? [];
    const datas = doPagina
      .filter((l) => DATA.test(l.itens[0]?.texto.trim() ?? ""))
      .map((linha) => ({
        linha,
        historico: linha.itens
          .filter((i) => i.x >= col.historico - 5 && !ehValor(i.texto))
          .map((i) => ({ y: linha.y, texto: i.texto.trim() })),
      }));
    for (const l of doPagina) {
      if (DATA.test(l.itens[0]?.texto.trim() ?? "")) continue;
      let alvo: LinhaData | undefined;
      for (const d of datas) {
        if (!alvo || Math.abs(d.linha.y - l.y) < Math.abs(alvo.linha.y - l.y)) {
          alvo = d;
        }
      }
      alvo?.historico.push({ y: l.y, texto: l.texto });
    }
    comData.push(...datas);
  }

  let saldoAnterior: number | null = null;
  let saldoFinal: number | null = null;
  const lancamentos: LancamentoExtrato[] = [];

  for (const { linha, historico } of comData) {
    const textos = historico
      .sort((a, b) => b.y - a.y)
      .map((h) => h.texto)
      .filter(Boolean);
    const titulo = textos[0] ?? "";
    const v = VALOR.exec(linha.texto);
    if (!v) continue;
    const valor = centavosBR(v[1]) * (v[2] === "-" ? -1 : 1);

    if (/^saldo anterior$/i.test(titulo)) {
      saldoAnterior = valor;
      continue;
    }
    if (/^saldo do dia$/i.test(titulo)) continue;
    if (/^S ?A ?L ?D ?O$/.test(titulo)) {
      saldoFinal = valor;
      continue;
    }

    const doc = linha.itens.find(
      (i) => i.x >= col.documento - 5 && i.x < col.historico - 5,
    );
    const detalhe = textos.slice(1).join(" ").replace(PREFIXO_PIX, "").trim();
    lancamentos.push({
      data: dataBR(linha.itens[0].texto.trim()),
      valor,
      historico: titulo,
      contraparte: detalhe || null,
      documento: doc?.texto.trim() || null,
      memo: null,
    });
  }

  return {
    banco: "bb",
    contaExtrato: `BB ${agencia}/${conta}`,
    periodo: {
      de: `${ano}-${mes}-${diaDe}`,
      ate: `${ano}-${mes}-${diaAte}`,
    },
    saldoAnterior,
    saldoFinal,
    lancamentos,
  };
}
