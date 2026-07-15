import { getSession } from "@/features/auth/session";
import { getRelatorio } from "@/features/dados/relatorio";
import { hojeISO, isCompetencia, isDataISO } from "@/lib/dates";
import { tablesToXlsx } from "@/lib/xlsx";

// SheetJS + postgres-js exigem runtime Node; e o relatório é sempre "de agora".
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Relatório do Mês (ticket 07): baixa o `.xlsx` curado para a competência e a
 * Data de Apuração informadas (querystring). Guarda de sessão própria (ADR-0004,
 * route handlers não passam pelo layout). Apuração ausente/ inválida = hoje.
 */
export async function GET(request: Request) {
  const session = await getSession();
  if (!session.authenticated) {
    return new Response("Unauthorized", { status: 401 });
  }

  const params = new URL(request.url).searchParams;
  const competencia = params.get("competencia") ?? "";
  if (!isCompetencia(competencia)) {
    return new Response("Competência inválida", { status: 400 });
  }
  const apuracaoParam = params.get("apuracao");
  const apuracao =
    apuracaoParam && isDataISO(apuracaoParam) ? apuracaoParam : hojeISO();

  const buffer = tablesToXlsx(await getRelatorio(competencia, apuracao));

  return new Response(new Uint8Array(buffer), {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="relatorio-acacia-${competencia}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
