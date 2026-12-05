# ConCiliar+PLUS — Fase 2 / Ciclo 12 — Protocolo de homologação da exportação

**Situação:** pendente. Este documento não constitui aprovação do Domínio nem do CI.

## Identificação da versão
- Branch de homologação: `test/fase2-ciclo12-integridade-exportacao-20261130`.
- PR: #105 (rascunho).
- Base atual documentada: `37f443869ad36c793073d3138098d7a3be762037` (Ciclo 11).
- O arquivo CSV tem cabeçalho `Data;Cód. Conta Débito;Cód. Conta Crédito;Valor;Complemento Histórico`; verificar correspondência com o layout oficialmente aceito na instalação do Domínio.

## Aprovação técnica obrigatória
- [ ] CI verde no **SHA exato** da PR com logs acessíveis; não aceitar apenas status de deploy do Render.
- [ ] Sintaxe `core.js` e regressão `fase2-csv-dominio-seguro.test.cjs` aprovadas.
- [ ] Regressão `fase2-ciclo12-integridade-exportacao.test.cjs` aprovada.
- [ ] Regressões integradas: extratos, transferências, DRE, Razão, DARF/DAS, relatórios Excel/PDF, autenticação e proteção de dados.
- [ ] 147 movimentações da fixture geram 147 linhas de dados e cabeçalho, sem redução ou duplicação.
- [ ] Soma de valores em centavos, ordem, débito/crédito e históricos comparados com os dados de entrada.
- [ ] Sem liberação de código apenas sugerido, conciliação ambígua ou contrapartida não confirmada.
- [ ] Históricos iniciados por `=`, `+`, `-`, `@`, espaços/tab/BOM não executam fórmula na abertura em planilha.
- [ ] Aspas, ponto e vírgula, acentos, CR/LF e controles não quebram CSV.
- [ ] Conferir que a neutralização de fórmulas e o apóstrofo literal não modificam indevidamente os históricos aceitos pelo Domínio.
- [ ] Conferir comportamento em diferentes configurações de regionalização e codificação, especialmente UTF-8/acentuação e separador decimal.

## Homologação em ambiente de testes do Domínio
- [ ] Validar com responsável autorizado **qual layout, cabeçalho, encoding e delimitador** são suportados; não pressupor compatibilidade de CSV de cinco colunas.
- [ ] Importar arquivo exclusivamente fictício/anonimizado em empresa de testes.
- [ ] Comparar quantidade de registros, datas, códigos, débito, crédito, valores e histórico campo a campo.
- [ ] Conferir totais, contrapartidas, competência e eventuais rejeições no Domínio.
- [ ] Verificar que reimportação não gera lançamentos duplicados (ou documentar e bloquear a reimportação, se o Domínio não oferecer idempotência).
- [ ] Registrar evidência sem CNPJ, credenciais, dados bancários ou dados pessoais reais.

## Critério de liberação
**Não mesclar e não publicar** se qualquer condição obrigatória permanecer sem evidência. A autorização para deploy deve ser tratada separadamente de testes e da aceitação do arquivo pelo Domínio. Não alterar nem migrar dados Supabase de produção neste ciclo.
