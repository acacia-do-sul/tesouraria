import { listContas } from "@/features/cadastros/queries";
import { ContasCrud } from "./_components/contas-crud";

export default async function ContasPage() {
  const data = await listContas();
  return <ContasCrud data={data} />;
}
