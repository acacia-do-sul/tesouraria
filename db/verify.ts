import { extratoDoObreiro, saldoDoObreiro } from "./queries/saldo";
import { relacionamentos } from "./schema";
import { closeDb, db } from "./script-client";

/** Verificação end-to-end do ticket 02 contra o banco real. */
async function main() {
  const rel = await db.select().from(relacionamentos);
  console.log(`relacionamentos: ${rel.length} (esperado 7)`);
  if (rel.length !== 7) throw new Error("seed de relacionamentos incompleto");

  // obreiro inexistente → saldo derivado 0 e extrato vazio (ADR-0002)
  const saldo = await saldoDoObreiro(db, 999_999);
  const extrato = await extratoDoObreiro(db, 999_999);
  console.log(`saldo(inexistente) = ${saldo} (esperado 0)`);
  console.log(`extrato(inexistente) = ${extrato.length} linhas (esperado 0)`);
  if (saldo !== 0 || extrato.length !== 0) {
    throw new Error("saldo/extrato derivado incorreto para obreiro sem dados");
  }

  console.log("OK — schema, seed e saldo derivado verificados.");
}

main().then(
  async () => {
    await closeDb();
    process.exit(0);
  },
  async (err) => {
    console.error(err);
    await closeDb();
    process.exit(1);
  },
);
