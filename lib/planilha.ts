import * as XLSX from "xlsx";

/**
 * Parser puro da planilha de controle (`ControleFinanceiro_AcaciaDoSul.xlsx`).
 * Compartilhado entre o seed one-shot (`db/seed.ts`, ticket 05) e o import
 * recorrente (ticket 08) — os dois leem a planilha do mesmo jeito: mesmos nomes
 * de aba, mesmo filtro de marcadores, mesma normalização de cod/datas/dinheiro.
 * Sem banco e sem `server-only`: é lógica pura, testável.
 */

export const SHEETS = {
  centro: "CentroDeCusto",
  plano: "Plano de Contas",
  conta: "ContaDeMovimentção", // (sic — typo na planilha de origem)
  obreiro: "Cadastro de Obreiros",
  mov: "Movimentação Financeira",
  saldo: "SaldoDeObreiros",
} as const;

export type Row = Record<string, unknown>;

export function sheetRows(wb: XLSX.WorkBook, sheet: string): Row[] {
  const ws = wb.Sheets[sheet];
  if (!ws) throw new Error(`aba ausente na planilha: ${sheet}`);
  return XLSX.utils.sheet_to_json(ws, { defval: null }) as Row[];
}

export function str(v: unknown): string | null {
  if (v == null) return null;
  const s = String(v).trim();
  return s === "" ? null : s;
}
export function reqStr(v: unknown, ctx: string): string {
  const s = str(v);
  if (s == null) throw new Error(`texto ausente: ${ctx}`);
  return s;
}
export function num(v: unknown): number | null {
  if (v == null || v === "") return null;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isNaN(n) ? null : n;
}
export function reqNum(v: unknown, ctx: string): number {
  const n = num(v);
  if (n == null) throw new Error(`número ausente: ${ctx}`);
  return n;
}

export const reaisParaCentavos = (reais: number): number =>
  Math.round(reais * 100);
/** Código do plano como string canônica de 3 casas (1.001, 2.010, 2.500). */
export const codPlano = (n: number): string => n.toFixed(3);

/** Serial de data do Excel → ISO `AAAA-MM-DD` (UTC, sem fuso; ADR-0006). */
export function serialParaIso(serial: number): string {
  const ms = Date.UTC(1899, 11, 30) + Math.round(serial) * 86_400_000;
  const d = new Date(ms);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
/** Texto "dd/mm/aaaa" → ISO `AAAA-MM-DD`. */
export function brParaIso(texto: string): string {
  const [d, m, y] = texto.split("/");
  if (!d || !m || !y) throw new Error(`data inválida: ${texto}`);
  return `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
}

/** Descrição do razão = "Lançamento — DETALHES" (≤240), como no seed. */
export function descricaoMov(row: Row): string | null {
  return (
    [str(row["Lançamento "]), str(row.DETALHES)]
      .filter((v): v is string => v != null)
      .join(" — ")
      .slice(0, 240) || null
  );
}

/**
 * Linha-marcador do razão (Saldo Anterior / "S A L D O"): sem CPC (plano) ou com
 * "Tipo Lançamento" em branco. Essas linhas são filtradas — não viram lançamento.
 */
export function isMarcadorMov(row: Row): boolean {
  const cpc = row.CPC;
  const tipoRaw = row["Tipo Lançamento"];
  return (
    cpc == null ||
    cpc === "#N/A" ||
    (typeof tipoRaw === "string" && tipoRaw.trim() === "")
  );
}

/** Normaliza texto para casamento estável (trim, colapsa espaços, minúsculas). */
export function normalizarTexto(s: string | null): string {
  return (s ?? "").trim().replace(/\s+/g, " ").toLowerCase();
}

/**
 * Impressão digital de um lançamento para deduplicação (ticket 08): data +
 * valor sinalizado (o sinal já embute Entrada/Saída) + conta + descrição, ambos
 * normalizados. Calculada igual dos dois lados (planilha e banco) para casar.
 */
export function fingerprintMov(m: {
  data: string | null;
  valor: number;
  conta: string | null;
  descricao: string | null;
}): string {
  return [
    m.data ?? "",
    m.valor,
    normalizarTexto(m.conta),
    normalizarTexto(m.descricao),
  ].join("|");
}

export type MovParsed = {
  data: string | null; // ISO; marcador mantém o texto cru
  tipo: "Entrada" | "Saída";
  valor: number; // centavos sinalizados (0 se marcador)
  descricao: string | null;
  conta: string | null;
  plano: string | null; // nome do plano (exibição)
  planoCod: string | null; // cod do plano (CPC), para resolver o planoId na gravação
  competencia: string | null;
  pagador: string | null; // coluna "Obreiro/Fornecedor"
  marcador: boolean;
};

/** Lê a aba Movimentação Financeira; marca (não filtra) os marcadores. */
export function parseMovimentacoes(wb: XLSX.WorkBook): MovParsed[] {
  return sheetRows(wb, SHEETS.mov).map((r) => {
    const tipo: "Entrada" | "Saída" =
      str(r["Tipo Lançamento"]) === "Saída" ? "Saída" : "Entrada";
    const descricao = descricaoMov(r);
    const competencia = str(r["Mês Competência"]);
    const pagador = str(r["Obreiro/Fornecedor"]);

    if (isMarcadorMov(r)) {
      return {
        data: str(r.Data),
        tipo,
        valor: 0,
        descricao,
        conta: str(r["Nome da Conta"]),
        plano: null,
        planoCod: null,
        competencia,
        pagador,
        marcador: true,
      };
    }

    const magnitude = Math.abs(reaisParaCentavos(reqNum(r.Valor, "mov.valor")));
    return {
      data: brParaIso(reqStr(r.Data, "mov.data")),
      tipo,
      valor: tipo === "Saída" ? -magnitude : magnitude,
      descricao,
      conta: reqStr(r["Nome da Conta"], "mov.conta"),
      plano: str(r["Plano de Contas"]),
      // o CPC é o código do plano no razão (mesmo que o seed usa para o planoId).
      planoCod: codPlano(reqNum(r.CPC, "mov.cpc")),
      competencia,
      pagador,
      marcador: false,
    };
  });
}

export type ObreiroParsed = {
  placet: number;
  nome: string;
  // `Cod relacionamento` → resolve o relacionamentoId (obrigatório) ao criar.
  codRelacionamento: number;
};

/**
 * Tipos válidos do plano de contas — espelham o enum `tipo_plano` do schema.
 * "Transferência" é a 3ª categoria da planilha (movimento entre contas próprias,
 * nem receita nem despesa). Definido aqui (lib pura) para o parser validar sem
 * depender do schema (server-only); o banco impõe o mesmo conjunto.
 */
export const TIPOS_PLANO = ["Receita", "Despesa", "Transferência"] as const;
export type TipoPlano = (typeof TIPOS_PLANO)[number];

/** Valida o Tipo do plano contra o enum; erro legível em vez de falha opaca no insert. */
export function reqTipoPlano(v: unknown, ctx: string): TipoPlano {
  const s = reqStr(v, ctx);
  if ((TIPOS_PLANO as readonly string[]).includes(s)) return s as TipoPlano;
  throw new Error(
    `tipo de plano inválido em ${ctx}: “${s}” (esperado ${TIPOS_PLANO.join(", ")})`,
  );
}

export type PlanoParsed = { cod: string; nome: string; tipo: TipoPlano };
export type CadastrosParsed = {
  centros: string[];
  contas: string[];
  planos: PlanoParsed[];
  obreiros: ObreiroParsed[];
};

/** Lê as abas de cadastro (só o necessário para o criar-se-faltar da prévia). */
export function parseCadastros(wb: XLSX.WorkBook): CadastrosParsed {
  const centros = sheetRows(wb, SHEETS.centro)
    .map((r) => str(r["CENTRO DE CUSTO"]))
    .filter((v): v is string => v != null);

  const contas = sheetRows(wb, SHEETS.conta)
    .map((r) => str(r.Conta))
    .filter((v): v is string => v != null);

  const planos = sheetRows(wb, SHEETS.plano).map((r) => ({
    cod: codPlano(reqNum(r["Código da Conta"], "plano.cod")),
    nome: reqStr(r["Nome da Conta"], "plano.nome"),
    tipo: reqTipoPlano(r.Tipo, "plano.tipo"),
  }));

  const obreiros = sheetRows(wb, SHEETS.obreiro).map((r) => ({
    placet: reqNum(r.PLACET, "obreiro.placet"),
    nome: reqStr(r["Nome do Obreiro"], "obreiro.nome"),
    codRelacionamento: reqNum(r["Cod relacionamento"], "obreiro.cod"),
  }));

  return { centros, contas, planos, obreiros };
}

/**
 * Mapa cod-do-plano → nome-do-centro-de-custo, derivado igual ao seed (o razão
 * não traz o centro direto: cada plano tem um `CCC`, e o centro é achado por
 * esse CCC). Usado na gravação (ticket 09) para o `centroId` de cada lançamento.
 */
export function centroNomePorPlanoCod(wb: XLSX.WorkBook): Map<string, string> {
  const cccPorCod = new Map<string, number>();
  for (const r of sheetRows(wb, SHEETS.plano)) {
    const ccc = num(r.CCC);
    if (ccc != null) {
      cccPorCod.set(codPlano(reqNum(r["Código da Conta"], "plano.cod")), ccc);
    }
  }
  const nomePorCcc = new Map<number, string>();
  for (const r of sheetRows(wb, SHEETS.centro)) {
    const ccc = num(r.CCC);
    const nome = str(r["CENTRO DE CUSTO"]);
    if (ccc != null && nome != null) nomePorCcc.set(ccc, nome);
  }
  const out = new Map<string, string>();
  for (const [cod, ccc] of cccPorCod) {
    const nome = nomePorCcc.get(ccc);
    if (nome != null) out.set(cod, nome);
  }
  return out;
}
