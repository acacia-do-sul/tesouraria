import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as XLSX from "xlsx";
import {
  ajustes,
  centrosDeCusto,
  contas,
  movimentacoes,
  obreiros,
  planoDeContas,
  relacionamentos,
} from "./schema";
import { closeDb, db } from "./script-client";

/**
 * Carga inicial (seed) da Loja Acácia do Sul a partir de
 * `ControleFinanceiro_AcaciaDoSul.xlsx` (spec §7, decisão em issues/05).
 *
 * Rode com `pnpm db:seed` contra um banco recém-migrado. É IDEMPOTENTE: rodar
 * duas vezes não duplica (chaves naturais + `onConflictDoNothing`; tabelas sem
 * unique usam checagem de existência em memória).
 *
 * Convenções (ADR-0005/0006):
 * - Dinheiro em CENTAVOS inteiros (`Math.round(reais * 100)`).
 * - Datas de negócio em ISO `AAAA-MM-DD`; competências `AAAA-MM`.
 *
 * Regras do corte (§7 / issue 05):
 * - Corte universal 30/06/2026. A abertura do BB (R$ 12.877,61) é o fechamento
 *   de junho; ela já embute o efeito de todo o histórico ≤ 30/06.
 * - Razão: importa as 213 transações reais (maio, junho e julho/2026), filtra os
 *   44 marcadores (linhas "Saldo Anterior"/"Saldo do dia", sem plano de contas).
 *   O histórico ≤ 30/06 é só exibição no razão; ≥ 01/07 é "ao vivo" (move o
 *   saldo bancário e é atribuível). Como a fronteira é a DATA da abertura, o
 *   schema não precisa de flag: o cálculo de saldo bancário soma a abertura
 *   30/06 + movimentações com data > 2026-06-30.
 * - Obreiro: saldo 30/06 (coluna "Saldo do Obreiro 30/06/26") vira um Ajuste de
 *   Abertura (motivo "Saldo de abertura"), APENAS para os 47 com saldo ≠ 0. Os
 *   29 zerados e o PLACET 9946 (ausente de SaldoDeObreiros) ficam sem Ajuste.
 * - Julho é reconstruído dentro do app (geração da competência 07/2026 +
 *   atribuição dos Pix de julho já importados no razão) — fora deste seed.
 *
 * Suposições sobre a planilha (verificadas por inspeção em 14/07/2026):
 * - Abas: `CentroDeCusto`, `Plano de Contas`, `TipoDeRelacionamentoDoObreiro`,
 *   `Cadastro de Obreiros`, `ContaDeMovimentção` (sic, com typo), `Movimentação
 *   Financeira`, `SaldoDeObreiros`; `Tabelas`/`DashBoard` ignoradas.
 * - Códigos do plano de contas são números com 3 casas (1.001, 2.010→2.01,
 *   2.500→2.5). Normalizados via `toFixed(3)` ("1.001", "2.010", "2.500"); a
 *   coluna CPC do razão usa o mesmo número, então o casamento é exato.
 * - Datas de obreiro (nascimento/ingresso) são seriais Excel; datas do razão são
 *   texto "dd/mm/aaaa".
 * - Marcador do razão = linha sem CPC (plano) OU com "Tipo Lançamento" em branco.
 * - `contas` tem duas linhas "Sicoob" (dedup por nome → Caixa, Banco do Brasil,
 *   Sicoob). Como o schema não tem `tipo` na planilha, inferimos: "Caixa" →
 *   "Caixa", demais → "Banco".
 * - `contato` do obreiro = Telefone e/ou E-mail juntados por " · " (o schema tem
 *   só um campo `contato`).
 * - `centros_de_custo` não tem coluna de código no schema; o `CCC` da planilha é
 *   usado só em memória para derivar o centro de cada movimentação via o plano.
 */

const XLSX_PATH = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  "ControleFinanceiro_AcaciaDoSul.xlsx",
);

const CORTE = "2026-06-30";
const MOTIVO_ABERTURA = "Saldo de abertura";
// R$ 12.877,61 = fechamento do BB em 30/06/2026 (linha "Saldo Anterior" 30/06).
const BB_ABERTURA_CENTAVOS = 1_287_761;

const SHEETS = {
  centro: "CentroDeCusto",
  plano: "Plano de Contas",
  conta: "ContaDeMovimentção",
  obreiro: "Cadastro de Obreiros",
  mov: "Movimentação Financeira",
  saldo: "SaldoDeObreiros",
} as const;

/** 7 tipos de relacionamento (§5), em centavos. Espelha seed-relacionamentos.ts. */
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

const GRAU: Record<string, "Aprendiz" | "Companheiro" | "Mestre"> = {
  APRENDIZ: "Aprendiz",
  COMPANHEIRO: "Companheiro",
  MESTRE: "Mestre",
};
const STATUS: Record<string, "Ativo" | "Inativo"> = {
  ATIVO: "Ativo",
  INATIVO: "Inativo",
};

type Row = Record<string, unknown>;

const wb = XLSX.read(readFileSync(XLSX_PATH), { type: "buffer" });

function rows(sheet: string): Row[] {
  const ws = wb.Sheets[sheet];
  if (!ws) throw new Error(`aba ausente na planilha: ${sheet}`);
  return XLSX.utils.sheet_to_json(ws, { defval: null }) as Row[];
}

function str(v: unknown): string | null {
  if (v == null) return null;
  const s = String(v).trim();
  return s === "" ? null : s;
}
function reqStr(v: unknown, ctx: string): string {
  const s = str(v);
  if (s == null) throw new Error(`texto ausente: ${ctx}`);
  return s;
}
function num(v: unknown): number | null {
  if (v == null || v === "") return null;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isNaN(n) ? null : n;
}
function reqNum(v: unknown, ctx: string): number {
  const n = num(v);
  if (n == null) throw new Error(`número ausente: ${ctx}`);
  return n;
}

const reaisParaCentavos = (reais: number): number => Math.round(reais * 100);
/** Código do plano como string canônica de 3 casas (1.001, 2.010, 2.500). */
const codPlano = (n: number): string => n.toFixed(3);

/** Serial de data do Excel → ISO `AAAA-MM-DD` (UTC, sem fuso; ADR-0006). */
function serialParaIso(serial: number): string {
  const ms = Date.UTC(1899, 11, 30) + Math.round(serial) * 86_400_000;
  const d = new Date(ms);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
/** Texto "dd/mm/aaaa" → ISO `AAAA-MM-DD`. */
function brParaIso(texto: string): string {
  const [d, m, y] = texto.split("/");
  if (!d || !m || !y) throw new Error(`data inválida: ${texto}`);
  return `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
}

async function main() {
  // 1. Relacionamentos (cod único) ------------------------------------------
  await db
    .insert(relacionamentos)
    .values(RELACIONAMENTOS)
    .onConflictDoNothing({ target: relacionamentos.cod });
  const relRows = await db.select().from(relacionamentos);
  const relIdPorCod = new Map(relRows.map((r) => [r.cod, r.id]));

  // 2. Centros de custo (sem unique → dedup por nome) -----------------------
  const centroRows = rows(SHEETS.centro);
  let centrosExistentes = await db.select().from(centrosDeCusto);
  const nomesCentro = new Set(centrosExistentes.map((c) => c.nome));
  const centrosNovos: { nome: string }[] = [];
  for (const r of centroRows) {
    const nome = str(r["CENTRO DE CUSTO"]);
    if (!nome || nomesCentro.has(nome)) continue;
    nomesCentro.add(nome);
    centrosNovos.push({ nome });
  }
  if (centrosNovos.length) await db.insert(centrosDeCusto).values(centrosNovos);
  centrosExistentes = await db.select().from(centrosDeCusto);
  const centroIdPorNome = new Map(centrosExistentes.map((c) => [c.nome, c.id]));
  const centroIdPorCcc = new Map<number, number>();
  for (const r of centroRows) {
    const ccc = num(r.CCC);
    const nome = str(r["CENTRO DE CUSTO"]);
    const id = nome ? centroIdPorNome.get(nome) : undefined;
    if (ccc != null && id != null) centroIdPorCcc.set(ccc, id);
  }

  // 3. Plano de contas (cod único) ------------------------------------------
  const planoRows = rows(SHEETS.plano);
  const planoValues = planoRows.map((r) => ({
    cod: codPlano(reqNum(r["Código da Conta"], "plano.cod")),
    nome: reqStr(r["Nome da Conta"], "plano.nome"),
    tipo: reqStr(r.Tipo, "plano.tipo") as "Receita" | "Despesa",
  }));
  await db
    .insert(planoDeContas)
    .values(planoValues)
    .onConflictDoNothing({ target: planoDeContas.cod });
  const planoRowsDb = await db.select().from(planoDeContas);
  const planoIdPorCod = new Map(planoRowsDb.map((p) => [p.cod, p.id]));
  const cccPorPlanoCod = new Map<string, number>();
  for (const r of planoRows) {
    const cod = codPlano(reqNum(r["Código da Conta"], "plano.cod"));
    const ccc = num(r.CCC);
    if (ccc != null) cccPorPlanoCod.set(cod, ccc);
  }

  // 4. Contas de movimentação (sem unique → dedup por nome; BB abre @30/06) --
  const contaRows = rows(SHEETS.conta);
  let contasExistentes = await db.select().from(contas);
  const nomesConta = new Set(contasExistentes.map((c) => c.nome));
  const contasNovas: { nome: string; tipo: string; saldoAbertura: number }[] =
    [];
  for (const r of contaRows) {
    const nome = str(r.Conta);
    if (!nome || nomesConta.has(nome)) continue;
    nomesConta.add(nome);
    contasNovas.push({
      nome,
      tipo: nome.toLowerCase().includes("caixa") ? "Caixa" : "Banco",
      saldoAbertura: nome === "Banco do Brasil" ? BB_ABERTURA_CENTAVOS : 0,
    });
  }
  if (contasNovas.length) await db.insert(contas).values(contasNovas);
  contasExistentes = await db.select().from(contas);
  const contaIdPorNome = new Map(contasExistentes.map((c) => [c.nome, c.id]));

  // 5. Obreiros (placet único) ----------------------------------------------
  const obreiroRows = rows(SHEETS.obreiro);
  const obreiroValues = obreiroRows.map((r) => {
    const cod = reqNum(r["Cod relacionamento"], "obreiro.cod");
    const relId = relIdPorCod.get(cod);
    if (relId == null) {
      throw new Error(`relacionamento cod ${cod} inexistente (obreiro)`);
    }
    const grauRaw = str(r.Grau);
    const contato =
      [str(r.Telefone), str(r["E-mail"])]
        .filter((v): v is string => v != null)
        .join(" · ")
        .slice(0, 160) || null;
    return {
      placet: reqNum(r.PLACET, "obreiro.placet"),
      nome: reqStr(r["Nome do Obreiro"], "obreiro.nome"),
      relacionamentoId: relId,
      status: STATUS[reqStr(r.Status, "obreiro.status").toUpperCase()],
      grau: grauRaw ? (GRAU[grauRaw.toUpperCase()] ?? null) : null,
      contato,
      nascimento: serialParaIso(
        reqNum(r["Data de Nastimento"], "obreiro.nasc"),
      ),
      ingresso: serialParaIso(reqNum(r["Data de Ingresso"], "obreiro.ingr")),
    };
  });
  await db
    .insert(obreiros)
    .values(obreiroValues)
    .onConflictDoNothing({ target: obreiros.placet });
  const obreiroRowsDb = await db.select().from(obreiros);
  const obreiroIdPorPlacet = new Map(
    obreiroRowsDb.map((o) => [o.placet, o.id]),
  );

  // 6. Ajustes de abertura (só os 47 com saldo ≠ 0; idempotente por motivo) --
  const saldoRows = rows(SHEETS.saldo);
  const balKey = Object.keys(saldoRows[0] ?? {}).find((k) =>
    k.includes("30/06"),
  );
  if (!balKey) {
    throw new Error("coluna 'Saldo do Obreiro 30/06/26' não encontrada");
  }
  const ajustesDb = await db.select().from(ajustes);
  const jaComAbertura = new Set(
    ajustesDb
      .filter((a) => a.motivo === MOTIVO_ABERTURA)
      .map((a) => a.obreiroId),
  );
  const ajusteValues: {
    obreiroId: number;
    data: string;
    valor: number;
    motivo: string;
  }[] = [];
  for (const r of saldoRows) {
    const saldoReais = num(r[balKey]);
    if (saldoReais == null || saldoReais === 0) continue;
    const placet = reqNum(r.PLACET, "saldo.placet");
    const obreiroId = obreiroIdPorPlacet.get(placet);
    if (obreiroId == null) {
      throw new Error(`obreiro PLACET ${placet} (saldo) não cadastrado`);
    }
    if (jaComAbertura.has(obreiroId)) continue;
    jaComAbertura.add(obreiroId);
    ajusteValues.push({
      obreiroId,
      data: CORTE,
      valor: reaisParaCentavos(saldoReais),
      motivo: MOTIVO_ABERTURA,
    });
  }
  if (ajusteValues.length) await db.insert(ajustes).values(ajusteValues);

  // 7. Razão (213 reais; filtra 44 marcadores; idempotente por chave natural) -
  const movRows = rows(SHEETS.mov);
  const movDb = await db.select().from(movimentacoes);
  const chaveMov = (
    data: string,
    tipo: string,
    valor: number,
    descricao: string,
    contaId: number,
  ) => `${data}|${tipo}|${valor}|${descricao}|${contaId}`;
  const chavesMov = new Set(
    movDb.map((m) =>
      chaveMov(m.data, m.tipo, m.valor, m.descricao ?? "", m.contaId),
    ),
  );
  const movValues: {
    data: string;
    contaId: number;
    planoId: number | null;
    centroId: number | null;
    descricao: string | null;
    tipo: "Entrada" | "Saída";
    valor: number;
    fornecedor: boolean;
  }[] = [];
  for (const r of movRows) {
    const tipoRaw = r["Tipo Lançamento"];
    const cpc = r.CPC;
    const isMarcador =
      cpc == null ||
      cpc === "#N/A" ||
      (typeof tipoRaw === "string" && tipoRaw.trim() === "");
    if (isMarcador) continue;

    const tipo: "Entrada" | "Saída" =
      str(tipoRaw) === "Saída" ? "Saída" : "Entrada";
    const contaNome = reqStr(r["Nome da Conta"], "mov.conta");
    const contaId = contaIdPorNome.get(contaNome);
    if (contaId == null) throw new Error(`conta '${contaNome}' não cadastrada`);

    const cod = codPlano(reqNum(cpc, "mov.cpc"));
    const planoId = planoIdPorCod.get(cod) ?? null;
    const ccc = cccPorPlanoCod.get(cod);
    const centroId = ccc != null ? (centroIdPorCcc.get(ccc) ?? null) : null;

    const descricao =
      [str(r["Lançamento "]), str(r.DETALHES)]
        .filter((v): v is string => v != null)
        .join(" — ")
        .slice(0, 240) || null;

    // A planilha já traz Saídas como negativas; normalizamos pelo `tipo` para
    // não depender do sinal da origem (Entrada = +, Saída = −).
    const magnitude = Math.abs(reaisParaCentavos(reqNum(r.Valor, "mov.valor")));
    const valor = tipo === "Saída" ? -magnitude : magnitude;
    const data = brParaIso(reqStr(r.Data, "mov.data"));

    const chave = chaveMov(data, tipo, valor, descricao ?? "", contaId);
    if (chavesMov.has(chave)) continue;
    chavesMov.add(chave);
    movValues.push({
      data,
      contaId,
      planoId,
      centroId,
      descricao,
      tipo,
      valor,
      fornecedor: false,
    });
  }
  if (movValues.length) await db.insert(movimentacoes).values(movValues);

  // Resumo -------------------------------------------------------------------
  console.log("Carga inicial concluída:");
  console.log(`  relacionamentos: ${relRows.length}`);
  console.log(
    `  centros de custo: ${centrosExistentes.length} (novos ${centrosNovos.length})`,
  );
  console.log(`  plano de contas: ${planoRowsDb.length}`);
  console.log(
    `  contas: ${contasExistentes.length} (BB abre R$ ${(BB_ABERTURA_CENTAVOS / 100).toFixed(2)})`,
  );
  console.log(`  obreiros: ${obreiroRowsDb.length}`);
  console.log(`  ajustes de abertura inseridos: ${ajusteValues.length}`);
  console.log(`  movimentações inseridas: ${movValues.length}`);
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
