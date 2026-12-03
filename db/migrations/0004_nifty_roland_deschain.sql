CREATE TABLE "auditoria" (
	"id" serial PRIMARY KEY NOT NULL,
	"em" timestamp with time zone DEFAULT now() NOT NULL,
	"por" varchar(160) NOT NULL,
	"acao" varchar(40) NOT NULL,
	"entidade" varchar(40) NOT NULL,
	"entidade_id" integer,
	"resumo" varchar(300) NOT NULL,
	"detalhes" jsonb
);
--> statement-breakpoint
ALTER TABLE "geracoes" ADD COLUMN "snapshot" jsonb;--> statement-breakpoint
CREATE INDEX "auditoria_em_idx" ON "auditoria" USING btree ("em" DESC NULLS LAST);