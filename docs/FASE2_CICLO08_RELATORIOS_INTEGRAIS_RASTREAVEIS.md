# ConCiliar+PLUS — Fase 2, ciclo 08: relatórios integrais e rastreabilidade

## Escopo concluído

Aprimorados o relatório PDF e a auditoria de divergências para preservar a descrição bancária original, o histórico completo com favorecido/documento quando fornecidos, e a referência de arquivo/linha do extrato. Sugestões da DRE continuam visíveis **separadamente**: nunca substituem silenciosamente o texto bancário.

## Homologação sintética

- **147 movimentações** na competência; verificadas as 147 linhas nas abas Excel `Extrato_Classificado`, `Conferencia`, `Detalhamento_Financeiro` e `Concilia_Identificadores`, além dos 147 registros do PDF.
- Todas as 147 descrições distintas permanecem rastreáveis após a ordenação cronológica, sem perda ou duplicação.
- Sem Razão definitivo importado, a aba `Lancamentos_Prontos` conserva apenas o cabeçalho: não libera lançamentos bancários para importação sem conferência.
- Uma saída de **R$ 731,19**, com identificação fictícia do favorecido, data, banco, arquivo e linha do extrato, aparece como divergência específica, com evidência.
- Uma saída de **R$ 100,00**, com DARF confirmado em duas parcelas, gera duas linhas de R$ 60,00 e R$ 40,00 no extrato classificado, **sem duplicar** o total original. A aba de detalhamento permanece com as 147 movimentações originais; os comprovantes aparecem na conferência tributária.
- Sugestão de DRE: texto bancário original permanece na coluna Histórico; a sugestão é explicitamente marcada como não confirmada na observação do PDF.

## Limites

A verificação usa dados integralmente fictícios e os módulos reais de exportação. Não é equivalente a processar todos os PDFs originais de cada banco nem a comparar o relatório de uma empresa real com sua escrituração no Domínio. Nenhum lançamento, banco ou histórico real foi alterado nesta homologação. Nenhuma mudança de banco de dados foi necessária.

Revisar o PDF e o Excel depois de um conjunto representativo de documentos reais autorizados antes da homologação integral da Fase 2.
