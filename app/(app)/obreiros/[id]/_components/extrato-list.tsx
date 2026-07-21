import { Money } from "@/components/ui/money";
import { StatusChip } from "@/components/ui/status-chip";
import { isoDateToBR } from "@/lib/dates";
import type { LinhaExtrato } from "@/lib/ledger";

const TAG: Record<LinhaExtrato["tipo"], React.ReactNode> = {
  mensalidade: <StatusChip variant="deve">mensalidade</StatusChip>,
  pagamento: <StatusChip variant="credito">pagamento</StatusChip>,
  ajuste: <StatusChip variant="info">ajuste</StatusChip>,
};

/** Extrato/razão do obreiro: a soma É o saldo (derivado). */
export function ExtratoList({ extrato }: { extrato: LinhaExtrato[] }) {
  // `montarExtrato` acumula o saldo em ordem cronológica (invariante: a última
  // linha = saldo). Exibimos do mais recente para o mais antigo, como no extrato
  // das contas; cada linha mantém seu `saldoCorrente` (saldo após aquela linha).
  const linhas = [...extrato].reverse();
  return (
    <div className="rounded-xl border">
      <div className="flex items-center justify-between border-b px-4 py-3">
        <h3 className="text-sm font-semibold">Extrato / razão</h3>
        <span className="text-xs text-muted-foreground">
          a soma <b>é</b> o saldo — derivado, nunca digitado
        </span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
              <th className="px-4 py-2 font-medium">Data</th>
              <th className="px-4 py-2 font-medium">Lançamento</th>
              <th className="px-4 py-2 text-right font-medium">Valor</th>
              <th className="px-4 py-2 text-right font-medium">Saldo</th>
            </tr>
          </thead>
          <tbody>
            {linhas.length === 0 ? (
              <tr>
                <td
                  colSpan={4}
                  className="px-4 py-8 text-center text-muted-foreground"
                >
                  Sem lançamentos ainda.
                </td>
              </tr>
            ) : (
              linhas.map((l, i) => (
                <tr
                  // biome-ignore lint/suspicious/noArrayIndexKey: extrato é derivado e re-renderiza inteiro
                  key={`${l.data}-${l.tipo}-${i}`}
                  className="border-b last:border-0"
                >
                  <td className="whitespace-nowrap px-4 py-2 font-mono text-xs text-muted-foreground">
                    {isoDateToBR(l.data)}
                  </td>
                  <td className="px-4 py-2">{TAG[l.tipo]}</td>
                  <td className="px-4 py-2 text-right">
                    <Money centavos={l.delta} colorBySign />
                  </td>
                  <td className="px-4 py-2 text-right text-muted-foreground">
                    <Money centavos={l.saldoCorrente} />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
