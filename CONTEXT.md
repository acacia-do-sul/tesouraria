# Sistema Financeiro — Acácia do Sul

Linguagem ubíqua do controle financeiro da Loja Maçônica Acácia do Sul: obreiros,
suas mensalidades, o razão financeiro e o valor que cada obreiro deve à Loja.
Este arquivo é um glossário — não contém decisões de implementação nem schema.

## Obreiros

**Obreiro**:
Membro da Loja. É a contraparte das mensalidades e o sujeito do "valor devido".
Identificado pelo PLACET.
_Avoid_: funcionário, membro, associado, sócio.

**PLACET**:
Identificador único e estável de um obreiro (número). Chave natural do cadastro.

**Grau**:
Nível maçônico do obreiro: Aprendiz, Companheiro ou Mestre. Não influencia o
valor devido.

**Relacionamento**:
A categoria que define quanto um obreiro deve por mês. Sete tipos hoje: REMIDO /
NÃO REMIDO × COM / SEM ÁGAPE, VALOR DIFERENCIADO (1 e 2) e ISENTO. Determina a
Mensalidade. Um obreiro tem um relacionamento vigente por vez; trocar de
relacionamento muda apenas as mensalidades futuras.
_Avoid_: categoria, plano, tipo de obreiro.

**Remido**:
Obreiro cuja contribuição da Loja é reduzida (quitou a remissão). Reflete-se no
componente "Mensalidade da Loja" do seu relacionamento, não num campo à parte.

## Mensalidades e cobrança

**Mensalidade**:
A obrigação mensal de um obreiro numa dada Competência. Decompõe-se em três
Componentes: Loja, Ágape e Festa de Fim de Ano. **Uma vez gerada, seu valor é
congelado** — reajustes de preço ou troca de relacionamento do obreiro não
alteram mensalidades já geradas; só valem para competências futuras.
_Avoid_: cobrança, taxa, contribuição (quando referindo-se ao registro mensal).

**Componente da Mensalidade**:
Uma das três parcelas que somam a Mensalidade — **Loja** (a "Mensalidade da
Loja"), **Ágape** e **Festa de Fim de Ano**. Um pagamento pode ser atribuído a
componentes específicos.

**Competência**:
O mês/ano de referência ao qual uma mensalidade ou lançamento pertence,
independentemente da data em que foi pago. Ex.: um Pix recebido em 04/05 pode
quitar a competência 05/2026.
_Avoid_: mês de caixa, data de pagamento.

**Isento**:
Relacionamento cujo total mensal é R$0 — o obreiro não gera valor devido, mas
continua no cadastro e pode aparecer no razão por outros motivos.

## Financeiro (razão)

**Lançamento**:
Um movimento no razão financeiro: entrada ou saída, com data, valor, conta de
movimentação, plano de contas e competência. Um pagamento de mensalidade é um
Lançamento de entrada.
_Avoid_: transação, movimento, registro.

**Fornecedor**:
A contraparte de uma despesa (energia, aluguel, material). **Não é entidade
cadastrada** — é apenas texto livre no lançamento (o "Detalhes" já o descreve).
A Loja não acompanha saldo nem relatório por fornecedor. Contraste com Obreiro,
que é entidade e tem saldo.
_Avoid_: credor, prestador (como entidade — aqui é só rótulo).

**Atribuição**:
O rateio de um Lançamento de entrada a um ou mais Obreiros — a slice do pagamento
que quita a dívida de um obreiro. Um pagamento pode ser atribuído a **vários
obreiros** (um irmão paga por si e por outro) e, no detalhe da conciliação, a
competências e componentes específicos. A soma das atribuições de um lançamento
não excede o seu valor. É o vínculo que hoje está vazio no razão e que o processo
de conciliação preenche.
_Avoid_: conciliação (esse é o processo; a Atribuição é o registro resultante),
alocação.

**Conta de Movimentação**:
Onde o dinheiro fica ou transita: Caixa, Banco do Brasil, Sicoob. Toda entrada e
saída ocorre numa Conta de Movimentação.
_Avoid_: conta bancária (Caixa não é banco), carteira.

**Plano de Contas**:
A classificação contável de um lançamento (ex.: "Contribuição Mensal de
Obreiro", "Taxa de Iniciação"). Cada conta do plano é Receita ou Despesa e
pertence a um Centro de Custo.
_Avoid_: categoria, rubrica.

**Centro de Custo**:
Agrupamento gerencial de contas do plano (ex.: RECEITA ORDINÁRIA, EVENTOS,
DESPESA ORDINÁRIA). Responde "para que área" o dinheiro entrou ou saiu.

## Valor devido

**Saldo do Obreiro**:
Quanto o obreiro deve à Loja, ou tem de crédito, num dado momento. É o "valor
devido" do pedido original. Convenção de sinal: **negativo = deve à Loja**;
positivo = crédito/adiantamento; zero = em dia. É um valor **derivado**, nunca
digitado direto: resulta de três fontes rastreáveis — Mensalidades geradas
(aumentam a dívida), Pagamentos atribuídos (abatem) e Ajustes (incl. Saldo de
Abertura).
_Avoid_: dívida, débito, pendência (quando referindo-se ao número com sinal).

**Data de Apuração**:
A data em que o Saldo do Obreiro é medido. Por padrão é "hoje" (saldo ao vivo);
um Relatório pode fixar uma data anterior, e então o saldo considera apenas
lançamentos até ela. Não muda o modelo de corrente único — é só o ponto no tempo
em que se lê o corrente.
_Avoid_: data de fechamento, data-base.

**Ajuste**:
Um lançamento explícito e rastreável que altera o Saldo de um obreiro **por fora**
do fluxo mensalidade/pagamento — perdão de dívida, correção de erro, acerto
combinado. Tem data, valor (com sinal), obreiro e motivo. Nunca se edita o saldo
"na mão": registra-se um Ajuste.
_Avoid_: acerto, correção manual, override.

**Saldo de Abertura**:
O Ajuste especial que estabelece o ponto de partida do saldo de um obreiro na
virada da planilha para o sistema (a coluna "SALDO ANTERIOR" da planilha). É a
dívida/crédito herdado que antecede qualquer mensalidade ou pagamento do sistema.
_Avoid_: saldo anterior, saldo inicial.

## Importação e exportação

**Backup Completo**:
Exportação fiel (1:1) de todo o estado do sistema num arquivo xlsx, para
portabilidade e guarda. Não passa por lógica de negócio e **não é
re-importável** — serve para o dado nunca ficar preso, não para round-trip.
_Avoid_: exportar tudo, dump.

**Relatório do Mês**:
Exportação curada e apresentável de uma competência — Razão do mês, Saldo dos
Obreiros e uma capa de totais — na versão limpa das abas familiares da planilha
(sem marcadores, sem pivô). É documento de apresentação, **não é re-importável**.
_Avoid_: fechamento, prestação de contas (esse é o uso; o Relatório é o arquivo).

**Lote de Importação**:
Uma execução de import da planilha de controle para o razão. É **revisado em
preview** antes de gravar e **reversível como unidade** (desfaz o lote inteiro).
Traz só o que ainda não existe (dedup por impressão digital) e cria cadastro que
falta, nunca alterando o que já existe (o app vence divergências).
_Avoid_: sincronização, importação recorrente (o Lote é a execução; não há
espelhamento bidirecional).
