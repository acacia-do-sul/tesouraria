import "server-only";
import type { PgTable } from "drizzle-orm/pg-core";
import { db } from "@/db/client";
import {
  agendamentos,
  ajustes,
  atribuicoes,
  centrosDeCusto,
  contas,
  geracoes,
  mensalidades,
  movimentacoes,
  obreiros,
  planoDeContas,
  relacionamentos,
} from "@/db/schema";
import type { SheetInput } from "@/lib/xlsx";

/**
 * Backup Completo (ticket 06): dump fiel de todas as tabelas do §6 do spec.
 * Sem lógica de negócio — as linhas cruas do banco, uma aba por tabela. Valores
 * em centavos inteiros como estão (ADR-0005). Ordem: apoio → pessoas → razão.
 */
const TABELAS: ReadonlyArray<readonly [string, PgTable]> = [
  ["relacionamentos", relacionamentos],
  ["contas", contas],
  ["plano_de_contas", planoDeContas],
  ["centros_de_custo", centrosDeCusto],
  ["obreiros", obreiros],
  ["mensalidades", mensalidades],
  ["ajustes", ajustes],
  ["movimentacoes", movimentacoes],
  ["atribuicoes", atribuicoes],
  ["agendamentos", agendamentos],
  ["geracoes", geracoes],
];

/** Lê todas as tabelas e devolve as abas prontas para o `tablesToXlsx`. */
export async function dumpAllTables(): Promise<SheetInput[]> {
  return Promise.all(
    TABELAS.map(async ([nome, tabela]) => ({
      nome,
      linhas: (await db.select().from(tabela)) as Record<string, unknown>[],
    })),
  );
}
