# ConCiliar+PLUS — Fase 2 ciclo 07: documentos RFB com páginas conflitantes

## Problema corrigido

Um mesmo número de documento poderia ocorrer em páginas com CNPJ, data, tipo de arrecadação ou totais diferentes. O leitor já registrava revisão, mas em alguns casos uma página posterior com o mesmo número poderia recriar o documento após ele ser descartado.

## Comportamento homologado

- Páginas de comprovante com o mesmo identificador e dados incompatíveis invalidam aquele documento em toda a importação.
- Valores totais declarados incompatíveis invalidam o documento, mesmo quando as páginas seguintes forem aparentemente válidas.
- Documentos diferentes e íntegros, dentro do mesmo lote, continuam processados.
- Não é feita sugestão nem confirmação de tributo a partir do documento invalidado.
- A ocorrência permanece explícita para revisão humana.

## Testes

Três cenários novos com PDFs sintéticos representados por linhas e coordenadas, somados às regressões tributárias e contábeis já existentes.

**Limite:** esses testes não comprovam cobertura de todos os modelos reais de PDF da Receita Federal; documentos fiscais enviados à produção exigem conferência do operador.
