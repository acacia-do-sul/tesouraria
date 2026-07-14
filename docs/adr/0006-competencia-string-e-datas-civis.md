# Competência é string AAAA-MM; datas de negócio são dias civis (`date`)

A **Competência** é guardada como **string `AAAA-MM`** (ex.: `"2026-07"`) em toda a
stack — banco, domínio e transporte. As **datas de negócio** (lançamento, atribuição,
ajuste, `efetivo_em` do agendamento) são **dias civis**, coluna `date` do Postgres (sem
hora, sem fuso). Apenas carimbos de **auditoria** que são instantes reais
(`gerada_em`, `aplicado_em`) usam `timestamptz`. Formatação e parsing via `date-fns` com
locale pt-BR; a entrada `dd/mm/aaaa` passa pela `MaskedInput` que converte para ISO na
borda. Nunca `new Date("dd/mm/aaaa")`.

**Contexto / trade-off:** a Loja opera em BRT (UTC−3). Se uma data civil virasse
`timestamptz`, "meia-noite BRT do dia 30/06" gravaria como `2026-06-30T03:00Z` — e, lido
de volta noutro fuso ou normalizado para UTC, poderia exibir 29/06. Para dias civis isso
é bug puro: a data de um lançamento não tem hora relevante. `date` elimina a classe
inteira de erros de fuso.

Guardar competência como `AAAA-MM` (ISO 8601, ano na frente) foi escolhido sobre
`MM-AAAA` porque a ordenação **lexicográfica** da string coincide com a ordem
**cronológica** (`2026-06 < 2026-07 < 2027-01`), enquanto `MM-AAAA` ordenaria
`01-2027` antes de `06-2026`. Isso importa porque a **Geração** (ADR-0003) compara
competências o tempo todo — promove agendamentos com `efetivo_em ≤ C`, checa se `C` já
foi gerada, calcula `MIN/MAX` de histórico — tudo direto sobre a string, sem converter
para data. O rótulo visível é outra camada: o usuário vê `MM/AAAA` ou "julho/2026" em
pt-BR, formatado na borda; trocar a exibição não toca o armazenamento.

**Consequência prática:** colunas `competencia` e `efetivo_em` guardam `AAAA-MM`
(string); `data` de lançamentos/atribuições/ajustes é `date`; `gerada_em`/`aplicado_em`
é `timestamptz`. Comparações de competência são comparações de string.
