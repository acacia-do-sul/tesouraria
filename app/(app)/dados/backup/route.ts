import { getSession } from "@/features/auth/session";
import { dumpAllTables } from "@/features/dados/queries";
import { tablesToXlsx } from "@/lib/xlsx";

// SheetJS + postgres-js exigem runtime Node; e o dump é sempre "de agora".
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Backup Completo (ticket 06): baixa um `.xlsx` com o dump fiel de todas as
 * tabelas. É uma rota de servidor — a guarda de sessão (ADR-0004) é feita aqui,
 * pois route handlers não passam pelo layout protegido.
 */
export async function GET() {
  const session = await getSession();
  if (!session.authenticated) {
    return new Response("Unauthorized", { status: 401 });
  }

  const buffer = tablesToXlsx(await dumpAllTables());
  // dia civil de São Paulo (não UTC) no nome do arquivo — en-CA formata AAAA-MM-DD.
  const data = new Date().toLocaleDateString("en-CA", {
    timeZone: "America/Sao_Paulo",
  });

  return new Response(new Uint8Array(buffer), {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="backup-acacia-do-sul-${data}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
