# Acácia do Sul — Tesouraria

App de controle financeiro da Loja Acácia do Sul (Next.js + Neon/Drizzle).
Contexto e decisões: [`CONTEXT.md`](CONTEXT.md) (glossário) · [`docs/adr/`](docs/adr)
(decisões) · `.scratch/sistema-financeiro/` (spec e tickets, fora do git).

## Stack

Next.js 16 (App Router, RSC + Server Actions) · Neon Postgres + Drizzle · iron-session
(e-mail + senha) · SheetJS · shadcn/ui (Radix) + Tailwind v4 · Biome · Vitest.
Gerenciador: **pnpm 9** (Node ≥ 20.9).

## Comandos

```bash
pnpm dev        # dev server (http://localhost:3000)
pnpm build      # build de produção
pnpm test       # Vitest (domínio + componentes)
pnpm typecheck  # tsc --noEmit
pnpm lint       # Biome (check)
pnpm lint:fix   # Biome (autofix)
```

Copie `.env.example` para `.env` e preencha antes de usar banco/auth (tickets 02/03).

## Estrutura

```
app/              # rotas (App Router). app/<rota>/_components = UI por página
  kit/            # kitchen-sink dos componentes globais (só em dev)
components/ui/    # componentes GLOBAIS (design system Console + shadcn)
db/               # camada de dados central (schema, client, saldo) — ticket 02
features/<dom>/   # queries/actions/validators por domínio
lib/              # utils puros (money em centavos, datas/competência, cn)
env.ts            # variáveis de ambiente validadas com zod (server-only)
```

## Convenções (ADRs)

- **Dinheiro** = inteiro de **centavos** ([ADR-0005](docs/adr/0005-dinheiro-em-centavos-inteiros.md)).
- **Competência** = string `AAAA-MM`; datas de negócio = `date`; auditoria = `timestamptz`
  ([ADR-0006](docs/adr/0006-competencia-string-e-datas-civis.md)).
- **Acesso a dados** = RSC-first + Server Actions, sessão validada na action
  ([ADR-0004](docs/adr/0004-acesso-a-dados-rsc-e-server-actions.md)).
- Saldo do obreiro é **derivado**, nunca coluna ([ADR-0002](docs/adr/0002-saldo-derivado-de-ledger.md)).
