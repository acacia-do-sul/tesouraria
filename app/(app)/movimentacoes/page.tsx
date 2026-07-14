import {
  listContasOpt,
  listMovimentacoes,
  listObreirosParaAtribuir,
  listPlanoOpt,
} from "@/features/movimentacoes/queries";
import { MovimentacoesList } from "./_components/movimentacoes-list";

export default async function MovimentacoesPage() {
  const [movimentacoes, contas, planos, obreiros] = await Promise.all([
    listMovimentacoes(),
    listContasOpt(),
    listPlanoOpt(),
    listObreirosParaAtribuir(),
  ]);

  return (
    <MovimentacoesList
      movimentacoes={movimentacoes}
      contas={contas}
      planos={planos}
      obreiros={obreiros}
    />
  );
}
