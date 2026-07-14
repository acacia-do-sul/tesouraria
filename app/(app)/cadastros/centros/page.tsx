import { listCentros } from "@/features/cadastros/queries";
import { CentrosCrud } from "./_components/centros-crud";

export default async function CentrosDeCustoPage() {
  const data = await listCentros();
  return <CentrosCrud data={data} />;
}
