# ConCiliar+PLUS — Fase 2, ciclo 03: preservar lançamentos sem histórico

**Resultado técnico:** corrigidos três formatos de importação (CSV, OFX e Excel) que antes podiam eliminar linhas de valor válido quando o banco não trazia descrição; a ausência permanece registrada em Revisão de Leitura para conferência pelo operador. Também foi corrigida a leitura de Excel cujas colunas Entrada e Saída são `0,00` mas a coluna Valor contém um valor assinado válido.

## Regras
1. Data válida + valor não zero + histórico vazio: **preservar** o movimento como `PENDENTE`, com `history=''`, e criar ocorrência explicativa em revisão. Não fabricar descrição.
2. O controle financeiro/DRE da competência pode então sugerir descrição pelo cruzamento de data, banco, sinal e valor, respeitando ambiguidade; isso **não** confirma a classificação automaticamente.
3. Valor zero, data inválida ou `Entrada`/`Saída` e `Valor` divergentes: manter fora da movimentação válida, com motivo de revisão.
4. Em Excel, `0,00` nas colunas Entrada e Saída não deve esconder o valor assinado na coluna Valor.
5. Importações de outros arquivos em lote continuam independentes da falha de uma linha.

## Homologação
- Testes funcionais em Core para CSV e OFX, incluindo data inválida.
- Execução isolada da **função real de leitura Excel** em Node VM com API SheetJS simulada e linhas fictícias: histórico vazio, dois zeros direcionais e valor assinado, entrada legítima, saída legítima e conflito de total.
- Conjunto de regressões do plano de contas, transferências, razão, CRM, tributos, BI e segurança.
- Nenhum dado corporativo foi usado nem reimportado no Supabase de produção.

## Restrições
- Um cabeçalho Excel **sem nenhuma coluna reconhecível de histórico/descrição** ainda requer adaptação por modelo; esta melhoria cobre linhas em branco quando a coluna existe.
- A correspondência DRE com dados reais e modelos específicos de Caixa, Stone e Sicredi permanece sujeita a homologação representativa; não é seguro afirmar que todos os leiautes possíveis estão cobertos.
- O fechamento integral da Fase 2 requer critérios de aceite adicionais para importações PDF por banco, razão anterior e atual, recibos RFB, saldos e exportações.

**Não declarar homologação final de todos os formatos bancários sem ensaios representativos por banco.**
