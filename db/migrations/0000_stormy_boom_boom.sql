CREATE TYPE "public"."grau_obreiro" AS ENUM('Aprendiz', 'Companheiro', 'Mestre');--> statement-breakpoint
CREATE TYPE "public"."status_obreiro" AS ENUM('Ativo', 'Inativo');--> statement-breakpoint
CREATE TYPE "public"."tipo_agendamento" AS ENUM('trocar', 'inativar');--> statement-breakpoint
CREATE TYPE "public"."tipo_movimentacao" AS ENUM('Entrada', 'Saída');--> statement-breakpoint
CREATE TYPE "public"."tipo_plano" AS ENUM('Receita', 'Despesa');--> statement-breakpoint
CREATE TABLE "agendamentos" (
	"id" serial PRIMARY KEY NOT NULL,
	"obreiro_id" integer NOT NULL,
	"tipo" "tipo_agendamento" NOT NULL,
	"novo_relacionamento_id" integer,
	"efetivo_em" varchar(7) NOT NULL,
	"aplicado_em" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "ajustes" (
	"id" serial PRIMARY KEY NOT NULL,
	"obreiro_id" integer NOT NULL,
	"data" date NOT NULL,
	"valor" integer NOT NULL,
	"motivo" varchar(240) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "atribuicoes" (
	"id" serial PRIMARY KEY NOT NULL,
	"movimentacao_id" integer NOT NULL,
	"obreiro_id" integer NOT NULL,
	"valor" integer NOT NULL,
	"data" date NOT NULL
);
--> statement-breakpoint
CREATE TABLE "centros_de_custo" (
	"id" serial PRIMARY KEY NOT NULL,
	"nome" varchar(120) NOT NULL,
	"descricao" varchar(240)
);
--> statement-breakpoint
CREATE TABLE "contas" (
	"id" serial PRIMARY KEY NOT NULL,
	"nome" varchar(120) NOT NULL,
	"tipo" varchar(60) NOT NULL,
	"saldo_abertura" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "geracoes" (
	"id" serial PRIMARY KEY NOT NULL,
	"competencia" varchar(7) NOT NULL,
	"gerada_em" timestamp with time zone DEFAULT now() NOT NULL,
	"por" varchar(160) NOT NULL,
	"n_obreiros" integer NOT NULL,
	"total" integer NOT NULL,
	CONSTRAINT "geracoes_competencia_unique" UNIQUE("competencia")
);
--> statement-breakpoint
CREATE TABLE "mensalidades" (
	"id" serial PRIMARY KEY NOT NULL,
	"obreiro_id" integer NOT NULL,
	"competencia" varchar(7) NOT NULL,
	"valor" integer NOT NULL,
	"loja" integer NOT NULL,
	"agape" integer NOT NULL,
	"festa" integer NOT NULL,
	"gerada_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "mensalidade_obreiro_competencia" UNIQUE("obreiro_id","competencia")
);
--> statement-breakpoint
CREATE TABLE "movimentacoes" (
	"id" serial PRIMARY KEY NOT NULL,
	"data" date NOT NULL,
	"conta_id" integer NOT NULL,
	"plano_id" integer,
	"centro_id" integer,
	"descricao" varchar(240),
	"tipo" "tipo_movimentacao" NOT NULL,
	"valor" integer NOT NULL,
	"fornecedor" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "obreiros" (
	"id" serial PRIMARY KEY NOT NULL,
	"placet" integer NOT NULL,
	"nome" varchar(160) NOT NULL,
	"relacionamento_id" integer NOT NULL,
	"status" "status_obreiro" DEFAULT 'Ativo' NOT NULL,
	"grau" "grau_obreiro",
	"contato" varchar(160),
	"nascimento" date,
	"ingresso" date,
	CONSTRAINT "obreiros_placet_unique" UNIQUE("placet")
);
--> statement-breakpoint
CREATE TABLE "plano_de_contas" (
	"id" serial PRIMARY KEY NOT NULL,
	"cod" varchar(40) NOT NULL,
	"nome" varchar(160) NOT NULL,
	"tipo" "tipo_plano" NOT NULL,
	CONSTRAINT "plano_de_contas_cod_unique" UNIQUE("cod")
);
--> statement-breakpoint
CREATE TABLE "relacionamentos" (
	"id" serial PRIMARY KEY NOT NULL,
	"cod" integer NOT NULL,
	"label" varchar(120) NOT NULL,
	"loja" integer NOT NULL,
	"agape" integer DEFAULT 0 NOT NULL,
	"festa" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "relacionamentos_cod_unique" UNIQUE("cod")
);
--> statement-breakpoint
ALTER TABLE "agendamentos" ADD CONSTRAINT "agendamentos_obreiro_id_obreiros_id_fk" FOREIGN KEY ("obreiro_id") REFERENCES "public"."obreiros"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agendamentos" ADD CONSTRAINT "agendamentos_novo_relacionamento_id_relacionamentos_id_fk" FOREIGN KEY ("novo_relacionamento_id") REFERENCES "public"."relacionamentos"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ajustes" ADD CONSTRAINT "ajustes_obreiro_id_obreiros_id_fk" FOREIGN KEY ("obreiro_id") REFERENCES "public"."obreiros"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "atribuicoes" ADD CONSTRAINT "atribuicoes_movimentacao_id_movimentacoes_id_fk" FOREIGN KEY ("movimentacao_id") REFERENCES "public"."movimentacoes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "atribuicoes" ADD CONSTRAINT "atribuicoes_obreiro_id_obreiros_id_fk" FOREIGN KEY ("obreiro_id") REFERENCES "public"."obreiros"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mensalidades" ADD CONSTRAINT "mensalidades_obreiro_id_obreiros_id_fk" FOREIGN KEY ("obreiro_id") REFERENCES "public"."obreiros"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "movimentacoes" ADD CONSTRAINT "movimentacoes_conta_id_contas_id_fk" FOREIGN KEY ("conta_id") REFERENCES "public"."contas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "movimentacoes" ADD CONSTRAINT "movimentacoes_plano_id_plano_de_contas_id_fk" FOREIGN KEY ("plano_id") REFERENCES "public"."plano_de_contas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "movimentacoes" ADD CONSTRAINT "movimentacoes_centro_id_centros_de_custo_id_fk" FOREIGN KEY ("centro_id") REFERENCES "public"."centros_de_custo"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "obreiros" ADD CONSTRAINT "obreiros_relacionamento_id_relacionamentos_id_fk" FOREIGN KEY ("relacionamento_id") REFERENCES "public"."relacionamentos"("id") ON DELETE no action ON UPDATE no action;