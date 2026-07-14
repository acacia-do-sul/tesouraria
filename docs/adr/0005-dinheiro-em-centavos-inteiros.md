# Todo dinheiro é inteiro em centavos

Qualquer valor monetário — componentes da mensalidade, valores de lançamento,
atribuições, ajustes, saldos de abertura — é armazenado e transportado como **inteiro de
centavos** (`R$ 178,00` → `17800`), em coluna `integer`/`bigint` no Postgres e `number`
no TypeScript. **Nunca** `float`/`double`, **nunca** `parseFloat` sobre valor de dinheiro.
A conversão reais↔centavos e a formatação `R$ X,00` ficam **na borda** (componente
`Money` para exibir, `MaskedInput` para entrada), numa função única cada.

**Contexto / trade-off:** é uma tesouraria — erro de arredondamento é inaceitável. Ponto
flutuante erra já em `0.1 + 0.2`, então está fora de questão. Inteiro em centavos dá
aritmética **exata** para as três operações que mais importam: a soma do **saldo
derivado** (Σ mensalidades − Σ atribuições + Σ ajustes, ADR-0002), o **rateio** de um
pagamento entre obreiros (dividir um total distribuindo os centavos de sobra de forma
determinística, sem criar nem sumir centavo) e a checagem "restante a atribuir" da
conciliação.

Consideramos `numeric`/`decimal` do Postgres (precisão exata no banco). Rejeitado no
lado da aplicação: o driver entrega `numeric` como **string** em JS, o que forçaria uma
lib de decimal (dinero.js/decimal.js) para somar com segurança, ou arriscaria um
`parseFloat` que reintroduz o float. Centavos inteiros mantêm a aritmética no próprio
`number` do JS (seguro até 2^53 — muito além de qualquer saldo da Loja) e concentram toda
a fragilidade de formatação num único ponto de borda.

**Consequência prática:** o valor "cru" em todo o código é centavos; só o `Money` (saída)
e o `MaskedInput` (entrada) conhecem reais. Os schemas zod validam centavos (inteiro,
`≥ 0` ou `> 0` conforme a regra). O rateio tem uma função dedicada de distribuição de
centavos restantes.
