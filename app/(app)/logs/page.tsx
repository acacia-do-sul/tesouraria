import { listAuditoria } from "@/features/auditoria/queries";
import { hojeISO, isDataISO } from "@/lib/dates";
import { LogsView } from "./_components/logs-view";

/** Default: últimos 90 dias. */
function noventaDiasAtras(hoje: string): string {
  const d = new Date(`${hoje}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 90);
  return d.toISOString().slice(0, 10);
}

export default async function LogsPage({
  searchParams,
}: {
  searchParams: Promise<{ de?: string; ate?: string }>;
}) {
  const { de: deParam, ate: ateParam } = await searchParams;
  const hoje = hojeISO();
  const ate = ateParam && isDataISO(ateParam) ? ateParam : hoje;
  const de = deParam && isDataISO(deParam) ? deParam : noventaDiasAtras(ate);

  const eventos = await listAuditoria(de, ate);

  return <LogsView eventos={eventos} de={de} ate={ate} />;
}
