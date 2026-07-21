import { notFound } from "next/navigation";
import { getContaExtrato } from "@/features/cadastros/queries";
import { listPlanoOpt } from "@/features/movimentacoes/queries";
import { ContaDetalhe } from "./_components/conta-detalhe";

export default async function ContaDetalhePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: idStr } = await params;
  const id = Number(idStr);
  if (!Number.isInteger(id)) notFound();

  const [data, planos] = await Promise.all([
    getContaExtrato(id),
    listPlanoOpt(),
  ]);
  if (!data) notFound();

  return <ContaDetalhe {...data} planos={planos} />;
}
