# Mensalidade congela o valor vigente na geração

Cada Mensalidade é gerada por competência e **armazena o próprio valor** (por
componente: Loja, Ágape, Festa) no momento da geração, em vez de consultar a
tabela de preços do relacionamento na hora de calcular o valor devido.

**Contexto / trade-off:** os preços dos relacionamentos são reajustados de tempos
em tempos, e obreiros trocam de relacionamento. O requisito é que o valor devido
reflita corretamente o que era devido *à época* de cada competência — um reajuste
não pode reescrever dívidas passadas. A alternativa (recalcular tudo a partir do
preço atual) é mais enxuta no schema, mas apaga o histórico e produziria valores
devidos errados após qualquer reajuste. Escolhemos congelar: a tabela de preços e
o relacionamento do obreiro guardam apenas o estado atual (editável), e o
histórico correto vive nas mensalidades já geradas. Consequência: gerar uma
mensalidade é um evento datado; nada a reescreve retroativamente.

**Emendado pela ADR-0003:** o "estado atual, editável" foi estendido para admitir
mudanças **agendadas para o futuro** (relacionamento e status). Isto não afeta o
passado — mensalidades já geradas seguem congeladas; a agenda só é promovida ao
gerar competências futuras.
