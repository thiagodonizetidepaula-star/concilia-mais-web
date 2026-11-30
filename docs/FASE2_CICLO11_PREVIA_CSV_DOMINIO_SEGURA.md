# ConCiliar+PLUS — Fase 2, ciclo 11: CSV para conferência no Domínio

## Problema e proteção
O sistema já exigia condições de conferência antes de liberar a **prévia CSV** (Razão da competência, banco analítico, saldos, movimentações confirmadas e ausência de pendências). Entretanto, históricos bancários não confiáveis poderiam conter caracteres especiais que seriam interpretados como fórmulas ao abrir o arquivo exportado no Excel, ou caracteres de quebra de linha que confundiriam a contagem de registros.

## Medidas adotadas
- Aspas duplas, pontos e vírgulas e caracteres especiais são preservados com escape CSV.
- Históricos que, após espaços iniciais, começam com `=`, `+`, `-` ou `@` recebem apóstrofo literal para evitar fórmula executável em aplicativos de planilhas.
- Quebras de linha dentro de um único histórico são normalizadas para espaços, evitando linhas extras no arquivo físico. Caracteres de controle são descartados.
- A data, os códigos contábeis e os valores monetários continuam no layout existente. Não há alteração de histórico guardado no banco: a normalização ocorre **apenas no arquivo CSV gerado**.
- Nenhum lançamento é confirmado automaticamente; continuam os bloqueios de conciliação e aprovação anteriores.

## Testes
- 147 linhas fictícias, inclusive histórico com múltiplas linhas: exatamente 147 registros após o cabeçalho.
- Fórmulas potencialmente executáveis iniciadas por `=`, `+`, `-` e `@`, inclusive com espaços e tabulação, são convertidas em texto literal.
- Valor de R$ 731,19, códigos de débito/crédito, aspas internas e ponto e vírgula mantidos.
- Caracteres de controle tratados sem quebrar a exportação.
- Regressões dos extratos, DRE, comprovantes, transferências, Excel, BI e segurança.

## Limitações
A formatação gerada é uma **prévia**, e não uma prova de aceitação pelo importador do Domínio. Alterações no layout aceito pelo Domínio exigirão nova homologação com o ambiente de teste desse sistema. Nenhum arquivo real de cliente ou dado do Supabase foi alterado.
