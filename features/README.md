# `features/<domínio>/` — lógica por domínio (feature-first)

Cada tela/domínio co-loca sua lógica de servidor (ADR-0004). Introduzidos pelos
tickets de tela:

- `auth/` — sessão iron-session (ticket 03)
- `obreiros/` — lista, ficha, pagamento, ajuste, agendamento (ticket 07)
- `movimentacoes/` — razão, atribuição, rateio (ticket 08)
- `geracao/` — geração idempotente, grade de preços (ticket 09)
- `cadastros/` — plano de contas, centros de custo, contas (ticket 05)
- `dashboard/` — KPIs, gráficos, faixa de aviso (ticket 10)

Padrão por pasta: `queries.ts` (leitura em Server Component), `actions.ts`
(`"use server"`, valida a sessão dentro), `validators.ts` (zod compartilhado
cliente+servidor).
