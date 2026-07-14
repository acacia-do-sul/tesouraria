import { listObreiros, listRelacionamentos } from "@/features/obreiros/queries";
import { ObreirosList } from "./_components/obreiros-list";

export default async function ObreirosPage() {
  const [data, relacionamentos] = await Promise.all([
    listObreiros(),
    listRelacionamentos(),
  ]);
  return <ObreirosList data={data} relacionamentos={relacionamentos} />;
}
