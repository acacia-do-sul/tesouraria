import { getDashboard } from "@/features/dashboard/queries";
import { isCompetencia } from "@/lib/dates";
import { Dashboard } from "./_components/dashboard";

function competenciaAtual(): string {
  const agora = new Date();
  return `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, "0")}`;
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ mes?: string }>;
}) {
  const { mes } = await searchParams;
  const competencia = mes && isCompetencia(mes) ? mes : competenciaAtual();
  const data = await getDashboard(competencia);
  return <Dashboard data={data} />;
}
