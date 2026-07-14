import { notFound } from "next/navigation";
import {
  entradasLivres,
  getAgendamentos,
  getExtrato,
  getObreiro,
  getSaldo,
  listContas,
  listRelacionamentos,
} from "@/features/obreiros/queries";
import { Ficha } from "./_components/ficha";

export default async function FichaPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: idStr } = await params;
  const id = Number(idStr);
  if (!Number.isInteger(id)) notFound();

  const obreiro = await getObreiro(id);
  if (!obreiro) notFound();

  const [saldo, extrato, agendamentos, relacionamentos, livres, contas] =
    await Promise.all([
      getSaldo(id),
      getExtrato(id),
      getAgendamentos(id),
      listRelacionamentos(),
      entradasLivres(),
      listContas(),
    ]);

  return (
    <Ficha
      obreiro={obreiro}
      saldo={saldo}
      extrato={extrato}
      agendamentos={agendamentos}
      relacionamentos={relacionamentos}
      entradasLivres={livres}
      contas={contas}
    />
  );
}
