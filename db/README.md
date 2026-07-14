# `db/` — camada de dados central

Fonte central compartilhada por todas as features (ADR-0004). Preenchida no **ticket 02**:

- `schema.ts` — tabelas Drizzle (§6 do spec). As features re-exportam daqui.
- `client.ts` — client Drizzle sobre o Neon serverless.
- `queries/saldo.ts` — `saldoDoObreiro` / `extratoDoObreiro` (saldo derivado, ADR-0002).
- `migrations/` — migrations versionadas (drizzle-kit).

Convenções travadas no ticket 01: dinheiro em **centavos inteiros** (ADR-0005);
competência/`efetivo_em` string `AAAA-MM`, datas de negócio `date`, auditoria
`timestamptz` (ADR-0006).
