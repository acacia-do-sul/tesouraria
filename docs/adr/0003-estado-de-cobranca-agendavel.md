# Estado de cobrança do obreiro é campo real, com agenda de mudanças futuras

O relacionamento vigente e o status (Ativo/Inativo) de um obreiro são **campos
reais e editáveis** — a leitura do estado atual não deriva de nada, é o valor
salvo. Além deles, o obreiro tem uma **fila de mudanças agendadas**
`{ efetivo_em: competência, novo_relacionamento?, inativar? }`. As mudanças **não**
alteram o estado na hora: elas são **promovidas** no momento da geração de uma
competência — ao gerar a competência C, o sistema aplica toda pendência com
`efetivo_em ≤ C` (grava no campo real e marca a pendência como aplicada) e só
então gera as mensalidades a partir do estado já atualizado.

**Contexto / trade-off:** o tesoureiro sabe de antemão de mudanças que só valem no
futuro ("em setembro este obreiro vira REMIDO"; "a partir de dezembro fica
inativo") e quer registrá-las de uma vez, sem ter que lembrar de voltar ao sistema
na virada do mês. Isso exige estado de cobrança **datado para o futuro**, o que a
ADR-0001 não previa ("a tabela de preços e o relacionamento do obreiro guardam
apenas o estado atual, editável").

Consideramos **derivar** o relacionamento vigente da fila a cada leitura (sem
campo real). Rejeitado: encareceria toda leitura de tela e o tesoureiro
explicitamente não quis recomputar isso o tempo todo. Escolhemos **promoção no
momento da geração**: o campo real continua sendo a fonte de verdade para leitura
(barato), e a fila só "dispara" na ação idempotente de gerar o mês. Consideramos
também limitar a **uma** pendência por obreiro; escolhemos **fila** (várias
mudanças futuras empilháveis) por custo marginal baixo e por cobrir a realidade de
saber duas mudanças à frente.

**Relação com a ADR-0001:** emenda o alcance dela. A ADR-0001 continua valendo
para o **passado** — mensalidades já geradas congelam o valor e nada as reescreve
retroativamente; promover uma mudança agendada nunca toca competências já geradas.
O que esta ADR acrescenta é o **futuro**: além do estado atual, o obreiro carrega
mudanças datadas para frente. Edição imediata segue existindo — é só sobrescrever
o campo real, sem passar pela agenda.
