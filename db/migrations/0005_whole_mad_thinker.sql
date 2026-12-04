ALTER TABLE "contas" ADD COLUMN "extrato_conta" varchar(60);--> statement-breakpoint
ALTER TABLE "lotes_importacao" ADD COLUMN "origem" varchar(20) DEFAULT 'planilha' NOT NULL;--> statement-breakpoint
ALTER TABLE "movimentacoes" ADD COLUMN "extrato_chave" varchar(64);--> statement-breakpoint
ALTER TABLE "contas" ADD CONSTRAINT "contas_extrato_conta_unique" UNIQUE("extrato_conta");--> statement-breakpoint
ALTER TABLE "movimentacoes" ADD CONSTRAINT "movimentacoes_extrato_chave_unique" UNIQUE("extrato_chave");