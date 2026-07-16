CREATE TABLE "lotes_importacao" (
	"id" serial PRIMARY KEY NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"por" varchar(160) NOT NULL,
	"arquivo" varchar(255) NOT NULL,
	"competencia" varchar(7),
	"n_lancamentos" integer NOT NULL,
	"n_cadastros" integer NOT NULL,
	"n_atribuicoes" integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE "atribuicoes" ADD COLUMN "lote_id" integer;--> statement-breakpoint
ALTER TABLE "centros_de_custo" ADD COLUMN "lote_id" integer;--> statement-breakpoint
ALTER TABLE "contas" ADD COLUMN "lote_id" integer;--> statement-breakpoint
ALTER TABLE "movimentacoes" ADD COLUMN "lote_id" integer;--> statement-breakpoint
ALTER TABLE "obreiros" ADD COLUMN "lote_id" integer;--> statement-breakpoint
ALTER TABLE "plano_de_contas" ADD COLUMN "lote_id" integer;--> statement-breakpoint
ALTER TABLE "atribuicoes" ADD CONSTRAINT "atribuicoes_lote_id_lotes_importacao_id_fk" FOREIGN KEY ("lote_id") REFERENCES "public"."lotes_importacao"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "centros_de_custo" ADD CONSTRAINT "centros_de_custo_lote_id_lotes_importacao_id_fk" FOREIGN KEY ("lote_id") REFERENCES "public"."lotes_importacao"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contas" ADD CONSTRAINT "contas_lote_id_lotes_importacao_id_fk" FOREIGN KEY ("lote_id") REFERENCES "public"."lotes_importacao"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "movimentacoes" ADD CONSTRAINT "movimentacoes_lote_id_lotes_importacao_id_fk" FOREIGN KEY ("lote_id") REFERENCES "public"."lotes_importacao"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "obreiros" ADD CONSTRAINT "obreiros_lote_id_lotes_importacao_id_fk" FOREIGN KEY ("lote_id") REFERENCES "public"."lotes_importacao"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plano_de_contas" ADD CONSTRAINT "plano_de_contas_lote_id_lotes_importacao_id_fk" FOREIGN KEY ("lote_id") REFERENCES "public"."lotes_importacao"("id") ON DELETE no action ON UPDATE no action;