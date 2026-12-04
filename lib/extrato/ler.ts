import { lerBB } from "./bb";
import { lerSicoob } from "./sicoob";
import type { ExtratoLido, TextoPdf } from "./tipos";

/**
 * Reconhece o banco pelo cabeçalho e chama o leitor certo. Formato desconhecido
 * vira erro com mensagem para o usuário (nada é gravado).
 */
export function lerExtrato(itens: TextoPdf[]): ExtratoLido {
  const todo = itens.map((i) => i.texto).join(" ");
  if (/SICOOB/.test(todo) && /EXTRATO CONTA CORRENTE/.test(todo)) {
    return lerSicoob(itens);
  }
  if (/Extrato de Conta Corrente/.test(todo) && /Ag[eê]ncia:/.test(todo)) {
    return lerBB(itens);
  }
  throw new Error(
    "Formato de extrato não reconhecido. Hoje são aceitos o extrato de conta corrente do Sicoob e o do Banco do Brasil, em PDF.",
  );
}

/** Saldo anterior + lançamentos = saldo final? (null se o extrato não traz saldos) */
export function conferir(e: ExtratoLido): {
  ok: boolean | null;
  diferenca: number;
} {
  if (e.saldoAnterior == null || e.saldoFinal == null) {
    return { ok: null, diferenca: 0 };
  }
  const soma = e.lancamentos.reduce((s, l) => s + l.valor, 0);
  const diferenca = e.saldoFinal - (e.saldoAnterior + soma);
  return { ok: diferenca === 0, diferenca };
}
