import {
  contarObreiros,
  getDesfazerInfo,
  getGeracao,
  getMudancasQueEntram,
  getPreviaGeracao,
  listGeracoes,
  listGradePrecos,
} from "@/features/geracao/queries";
import { isCompetencia } from "@/lib/dates";
import { GeracaoView } from "./_components/geracao-view";

/** Competência do mês corrente (`AAAA-MM`), usada como default do seletor. */
function competenciaAtual(): string {
  const agora = new Date();
  return `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, "0")}`;
}

export default async function GeracaoPage({
  searchParams,
}: {
  searchParams: Promise<{ comp?: string }>;
}) {
  const { comp } = await searchParams;
  const competencia = comp && isCompetencia(comp) ? comp : competenciaAtual();

  const [gerada, grade, mudancas, previa, historico, totalObreiros, desfazer] =
    await Promise.all([
      getGeracao(competencia),
      listGradePrecos(),
      getMudancasQueEntram(competencia),
      getPreviaGeracao(competencia),
      listGeracoes(),
      contarObreiros(),
      getDesfazerInfo(competencia),
    ]);

  return (
    <GeracaoView
      competencia={competencia}
      gerada={gerada}
      grade={grade}
      mudancas={mudancas}
      previa={previa}
      historico={historico}
      totalObreiros={totalObreiros}
      desfazer={desfazer}
    />
  );
}
