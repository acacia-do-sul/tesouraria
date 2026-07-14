import { listPlano } from "@/features/cadastros/queries";
import { PlanoCrud } from "./_components/plano-crud";

export default async function PlanoDeContasPage() {
  const data = await listPlano();
  return <PlanoCrud data={data} />;
}
