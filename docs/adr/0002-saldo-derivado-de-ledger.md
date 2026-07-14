# Saldo do obreiro é derivado de um ledger, não um número editável

O Saldo do Obreiro nunca é armazenado como um valor mutável que se edita direto.
Ele é **derivado** de três tipos de lançamento rastreáveis: Mensalidades geradas,
Pagamentos atribuídos (Atribuições) e Ajustes — sendo o **Saldo de Abertura** um
Ajuste especial que carrega a dívida/crédito herdado da planilha.

**Contexto / trade-off:** o requisito do tesoureiro é que *toda* alteração de
saldo fique salva e auditável ("deve ser salva todas essas informações"). A
alternativa (um campo `saldo` editável por obreiro) é trivial de implementar mas
apaga a história: não dá para responder "por que este obreiro está devendo X".
Escolhemos o ledger: qualquer mudança de saldo é um lançamento datado com motivo,
e o saldo em qualquer instante é a soma com sinal desses lançamentos. Consequência:
não existe "editar saldo" — perdão de dívida, correção e carga inicial são todos
Ajustes; o snapshot SaldoDeObreiros da planilha entra como Saldo de Abertura
(um Ajuste), não como valor cravado. Combina com a ADR-0001 (mensalidade congela
valor): o razão de mensalidades e o razão de saldo são ambos append-only.
