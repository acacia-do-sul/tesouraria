# Import/export de planilha: escopo e modelo de sincronização

## Status

accepted

## Contexto

O ticket 05 fixou a carga inicial como **migração one-shot** (seed em 30/06/2026)
e adiou explicitamente três coisas: a tela de import/export no app, o import
recorrente e a exportação. Ao planejar essa feature, o tesoureiro pediu **export
de backup/relatório**, **import recorrente do extrato** e **portabilidade** — mas
descartou o round-trip (planilha e sistema como autoridades espelhadas).

## Decisão

**Export não é re-importável.** Produz dois artefatos xlsx independentes — um
**Backup Completo** (dump fiel de todas as tabelas, para portabilidade) e um
**Relatório do Mês** (curado, por competência, para apresentação). Nenhum dos dois
volta pelo import; o round-trip fica fora.

**O import recorrente é uma ponte de transição, não um espelho.** A planilha de
controle continua sendo preenchida em paralelo por um tempo; o import a traz para
o razão. Durante a transição, **planilha e app ambos escrevem movimentações**, e o
import concilia por:

- **Dedup por impressão digital** `(data + valor + conta + descrição)` com
  contagem — escolhido em vez de uma coluna de ID na planilha, para não obrigar o
  tesoureiro a disciplinar um identificador. O custo é o risco de falso-duplicado,
  mitigado por contagem e por **preview obrigatório** (o import nunca grava
  silenciosamente).
- **Lote reversível** — cada import é desfeito como unidade.
- **Cadastro: criar-se-faltar** — insere obreiro/plano/conta ausente, mas nunca
  altera nem apaga o que existe; em divergência, **o app vence**. `SaldoDeObreiros`
  nunca reentra (saldo é derivado — ADR-0002).
- **Atribuição só em lançamento novo** — o import cria a Atribuição apenas para o
  lançamento que ele mesmo insere; lançamento preexistente não é tocado. Mantém
  **um escritor efetivo por registro**.

**O saldo ganha um segundo modo de leitura: por Data de Apuração.** O Relatório do
Mês pode fixar uma data e o saldo é recomputado até ela (Ajustes/Pagamentos com
`data ≤ D`, Mensalidades com competência ≤ mês de D). Isso não muda o corrente
único (ADR-0003) — é só o ponto no tempo em que se lê o corrente.

## Consequências

- O razão passa a ter **dois escritores** (import + entrada manual do ticket 11).
  A integridade depende do dedup por impressão digital + preview, não de um lock
  de escrita única. Um futuro leitor que espere "one-shot, um escritor" (ticket 05)
  precisa saber que isso foi conscientemente reaberto como ponte de transição.
- O motor de cálculo precisa de uma query nova **"saldo até a data D"**.
- A tela **"Dados"** entra na sidebar, revisando o inventário do ticket 06
  (import/export deixa de ser "fora do MVP").
- Fica **fora de escopo**: sincronização bidirecional; importar saldos; o import
  do extrato bruto do BB (fase 2 futura, quando a planilha for aposentada).
