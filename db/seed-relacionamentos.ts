import { relacionamentos } from "./schema";
import { db } from "./script-client";

/**
 * Seed idempotente das 7 linhas de `relacionamentos` (spec §5, verificado na
 * planilha). Valores em CENTAVOS. Festa (R$33) só nos 4 tipos padrão; Valor
 * Diferenciado 1/2 e Isento NÃO pagam Festa nem Ágape.
 */
const RELACIONAMENTOS = [
  { cod: 1, label: "Remido com Ágape", loja: 6500, agape: 8000, festa: 3300 },
  { cod: 2, label: "Remido sem Ágape", loja: 6500, agape: 0, festa: 3300 },
  {
    cod: 3,
    label: "Não remido com Ágape",
    loja: 24300,
    agape: 8000,
    festa: 3300,
  },
  { cod: 4, label: "Não remido sem Ágape", loja: 24300, agape: 0, festa: 3300 },
  { cod: 5, label: "Valor diferenciado 1", loja: 11700, agape: 0, festa: 0 },
  { cod: 6, label: "Valor diferenciado 2", loja: 15000, agape: 0, festa: 0 },
  { cod: 7, label: "Isento", loja: 0, agape: 0, festa: 0 },
];

async function main() {
  await db
    .insert(relacionamentos)
    .values(RELACIONAMENTOS)
    .onConflictDoNothing({ target: relacionamentos.cod });

  const linhas = await db.select().from(relacionamentos);
  console.log(`relacionamentos: ${linhas.length} linhas.`);
  for (const r of linhas.sort((a, b) => a.cod - b.cod)) {
    const total = r.loja + r.agape + r.festa;
    console.log(
      `  ${r.cod}. ${r.label} — total R$ ${(total / 100).toFixed(2)}`,
    );
  }
}

main().then(
  () => process.exit(0),
  (err) => {
    console.error(err);
    process.exit(1);
  },
);
