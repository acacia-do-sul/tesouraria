import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  serial,
  timestamp,
  unique,
  varchar,
} from "drizzle-orm/pg-core";

/**
 * Esquema Drizzle (spec §6). Convenções:
 * - Dinheiro em CENTAVOS inteiros (ADR-0005) → `integer`.
 * - Competência e `efetivo_em` = string `AAAA-MM` (ADR-0006) → varchar(7).
 * - Datas de negócio = `date` (dia civil, sem fuso).
 * - Auditoria (instantes reais) = `timestamptz`.
 * O saldo do obreiro é DERIVADO (ADR-0002) — não há coluna de saldo.
 */

export const statusObreiro = pgEnum("status_obreiro", ["Ativo", "Inativo"]);
export const grauObreiro = pgEnum("grau_obreiro", [
  "Aprendiz",
  "Companheiro",
  "Mestre",
]);
export const tipoPlano = pgEnum("tipo_plano", [
  "Receita",
  "Despesa",
  "Transferência",
]);
export const tipoMovimentacao = pgEnum("tipo_movimentacao", [
  "Entrada",
  "Saída",
]);
export const tipoAgendamento = pgEnum("tipo_agendamento", [
  "trocar",
  "inativar",
]);

/**
 * Lote de importação (ADR-0007, ticket 09): cada import recorrente da planilha
 * grava sob UM lote, para ser desfeito como unidade (ticket 10). Os registros que
 * o lote cria carregam `lote_id` apontando pra cá. Contadores são os do que o lote
 * de fato inseriu (após as remoções ✕ da prévia).
 */
export const lotesImportacao = pgTable("lotes_importacao", {
  id: serial("id").primaryKey(),
  criadoEm: timestamp("criado_em", { withTimezone: true })
    .notNull()
    .defaultNow(),
  por: varchar("por", { length: 160 }).notNull(),
  arquivo: varchar("arquivo", { length: 255 }).notNull(),
  // competência mais recente entre os lançamentos do lote (rótulo; pode faltar).
  competencia: varchar("competencia", { length: 7 }),
  nLancamentos: integer("n_lancamentos").notNull(),
  nCadastros: integer("n_cadastros").notNull(),
  nAtribuicoes: integer("n_atribuicoes").notNull(),
  // preenchido quando o lote é desfeito (ticket 10); o registro permanece no
  // histórico, marcado como revertido.
  revertidoEm: timestamp("revertido_em", { withTimezone: true }),
  // "planilha" (import recorrente da planilha) | "extrato" (PDF do banco).
  origem: varchar("origem", { length: 20 }).notNull().default("planilha"),
});

/** Tabela de preços por vínculo (§5). 7 linhas de seed. Componentes em centavos. */
export const relacionamentos = pgTable("relacionamentos", {
  id: serial("id").primaryKey(),
  cod: integer("cod").notNull().unique(),
  label: varchar("label", { length: 120 }).notNull(),
  loja: integer("loja").notNull(),
  agape: integer("agape").notNull().default(0),
  festa: integer("festa").notNull().default(0),
});

export const contas = pgTable("contas", {
  id: serial("id").primaryKey(),
  nome: varchar("nome", { length: 120 }).notNull(),
  tipo: varchar("tipo", { length: 60 }).notNull(),
  saldoAbertura: integer("saldo_abertura").notNull().default(0),
  loteId: integer("lote_id").references(() => lotesImportacao.id),
  /**
   * Identificação da conta no extrato do banco (ex.: "SICOOB 3180-1/29.228-1"),
   * para o import de extrato achar a conta sozinho. Memorizada no 1º import.
   */
  extratoConta: varchar("extrato_conta", { length: 60 }).unique(),
});

export const planoDeContas = pgTable("plano_de_contas", {
  id: serial("id").primaryKey(),
  cod: varchar("cod", { length: 40 }).notNull().unique(),
  nome: varchar("nome", { length: 160 }).notNull(),
  tipo: tipoPlano("tipo").notNull(),
  loteId: integer("lote_id").references(() => lotesImportacao.id),
});

export const centrosDeCusto = pgTable("centros_de_custo", {
  id: serial("id").primaryKey(),
  nome: varchar("nome", { length: 120 }).notNull(),
  descricao: varchar("descricao", { length: 240 }),
  loteId: integer("lote_id").references(() => lotesImportacao.id),
});

export const obreiros = pgTable("obreiros", {
  id: serial("id").primaryKey(),
  placet: integer("placet").notNull().unique(),
  nome: varchar("nome", { length: 160 }).notNull(),
  relacionamentoId: integer("relacionamento_id")
    .notNull()
    .references(() => relacionamentos.id),
  status: statusObreiro("status").notNull().default("Ativo"),
  grau: grauObreiro("grau"),
  contato: varchar("contato", { length: 160 }),
  nascimento: date("nascimento"),
  ingresso: date("ingresso"),
  loteId: integer("lote_id").references(() => lotesImportacao.id),
});

/** Cobrança mensal com componentes CONGELADOS no ato da geração (ADR-0001). */
export const mensalidades = pgTable(
  "mensalidades",
  {
    id: serial("id").primaryKey(),
    obreiroId: integer("obreiro_id")
      .notNull()
      .references(() => obreiros.id),
    competencia: varchar("competencia", { length: 7 }).notNull(),
    valor: integer("valor").notNull(),
    loja: integer("loja").notNull(),
    agape: integer("agape").notNull(),
    festa: integer("festa").notNull(),
    geradaEm: timestamp("gerada_em", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    unique("mensalidade_obreiro_competencia").on(t.obreiroId, t.competencia),
  ],
);

/** Altera o saldo por fora do fluxo mensalidade/pagamento. Exige motivo. Valor sinalizado. */
export const ajustes = pgTable("ajustes", {
  id: serial("id").primaryKey(),
  obreiroId: integer("obreiro_id")
    .notNull()
    .references(() => obreiros.id),
  data: date("data").notNull(),
  valor: integer("valor").notNull(),
  motivo: varchar("motivo", { length: 240 }).notNull(),
});

/** Lançamento do razão (extrato). Valor sinalizado (Entrada +, Saída −). */
export const movimentacoes = pgTable("movimentacoes", {
  id: serial("id").primaryKey(),
  data: date("data").notNull(),
  contaId: integer("conta_id")
    .notNull()
    .references(() => contas.id),
  planoId: integer("plano_id").references(() => planoDeContas.id),
  centroId: integer("centro_id").references(() => centrosDeCusto.id),
  descricao: varchar("descricao", { length: 240 }),
  tipo: tipoMovimentacao("tipo").notNull(),
  valor: integer("valor").notNull(),
  fornecedor: boolean("fornecedor").notNull().default(false),
  loteId: integer("lote_id").references(() => lotesImportacao.id),
  /**
   * Impressão digital da linha do extrato bancário que originou o lançamento
   * (import de extrato). UNIQUE: reimportar o mesmo extrato nunca duplica.
   */
  extratoChave: varchar("extrato_chave", { length: 64 }).unique(),
});

/** Rateio de uma entrada a 1+ obreiros. São os "pagamentos" do razão do obreiro. */
export const atribuicoes = pgTable("atribuicoes", {
  id: serial("id").primaryKey(),
  movimentacaoId: integer("movimentacao_id")
    .notNull()
    .references(() => movimentacoes.id),
  obreiroId: integer("obreiro_id")
    .notNull()
    .references(() => obreiros.id),
  valor: integer("valor").notNull(),
  data: date("data").notNull(),
  loteId: integer("lote_id").references(() => lotesImportacao.id),
});

/** Mudança futura (trocar relacionamento / inativar), promovida na geração (ADR-0003). */
export const agendamentos = pgTable("agendamentos", {
  id: serial("id").primaryKey(),
  obreiroId: integer("obreiro_id")
    .notNull()
    .references(() => obreiros.id),
  tipo: tipoAgendamento("tipo").notNull(),
  novoRelacionamentoId: integer("novo_relacionamento_id").references(
    () => relacionamentos.id,
  ),
  efetivoEm: varchar("efetivo_em", { length: 7 }).notNull(),
  aplicadoEm: timestamp("aplicado_em", { withTimezone: true }),
});

/** Registro idempotente de uma geração de competência. */
export const geracoes = pgTable("geracoes", {
  id: serial("id").primaryKey(),
  competencia: varchar("competencia", { length: 7 }).notNull().unique(),
  geradaEm: timestamp("gerada_em", { withTimezone: true })
    .notNull()
    .defaultNow(),
  por: varchar("por", { length: 160 }).notNull(),
  nObreiros: integer("n_obreiros").notNull(),
  total: integer("total").notNull(),
  /**
   * Estado ANTERIOR dos obreiros que esta geração alterou (promoções de agendamento),
   * para permitir desfazê-la. Só a última geração guarda snapshot: ao gerar a próxima,
   * o das anteriores vira null (não podem mais ser desfeitas). null = não desfazível.
   */
  snapshot: jsonb("snapshot").$type<SnapshotGeracao>(),
});

/** Uma promoção aplicada pela geração, com o estado do obreiro ANTES dela. */
export type SnapshotPromocao = {
  agendamentoId: number;
  obreiroId: number;
  tipo: "trocar" | "inativar";
  relacionamentoIdAntes: number;
  statusAntes: "Ativo" | "Inativo";
};
export type SnapshotGeracao = SnapshotPromocao[];

/**
 * Log de auditoria (quem mudou o quê e quando). Gravado pela aplicação, na mesma
 * transação da alteração quando possível. Lançamentos financeiros NÃO entram.
 * `detalhes` = `{ antes, depois }` só dos campos que mudaram (ou o registro, em
 * criação/exclusão).
 */
export const auditoria = pgTable(
  "auditoria",
  {
    id: serial("id").primaryKey(),
    em: timestamp("em", { withTimezone: true }).notNull().defaultNow(),
    por: varchar("por", { length: 160 }).notNull(),
    acao: varchar("acao", { length: 40 }).notNull(),
    entidade: varchar("entidade", { length: 40 }).notNull(),
    entidadeId: integer("entidade_id"),
    resumo: varchar("resumo", { length: 300 }).notNull(),
    detalhes: jsonb("detalhes").$type<DetalhesAuditoria>(),
  },
  (t) => [index("auditoria_em_idx").on(t.em.desc())],
);

export type DetalhesAuditoria = {
  antes?: Record<string, unknown>;
  depois?: Record<string, unknown>;
  [k: string]: unknown;
};
