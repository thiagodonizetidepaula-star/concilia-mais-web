# ConCiliar+PLUS — Fase 2 ciclo 09: códigos sugeridos não são confirmação

## Problema corrigido
A aba Excel Extrato_Classificado anteriormente preenchia a contrapartida com códigos apenas sugeridos por DRE/Razão/aprendizado. Embora outras telas indicassem que era uma sugestão, a planilha podia ser reutilizada sem perceber a ausência de aprovação.

## Regra aplicada
- Extrato_Classificado mostra banco e histórico original de **todos os movimentos**, mas contrapartida de um lançamento comum só é preenchida depois de confirmação.
- Os códigos apenas sugeridos continuam visíveis e identificados como **SUGERIDA — CONFIRMAR CONTRAPARTIDA** em Conferencia e como **CÓDIGO SUGERIDO — CONFERIR** no Detalhamento_Financeiro.
- Classificações confirmadas, DARF validado e regras existentes para Simples Nacional permanecem intactos.
- Lancamentos_Prontos continua dependendo de Razão, saldos, conferência e classificação apropriada.
- Nunca apagar movimentos nem valores do extrato original por falta de código.

## Testes e limites
Três testes novos verificam exportação sem código sugerido, sugestão visível apenas em conferência e bloqueio de prontos sem Razão. Também executa a bateria de regressões contábeis.

A alteração só afeta novas exportações Excel geradas depois da atualização; planilhas anteriormente exportadas e dados armazenados no Supabase não são reescritos. Recomenda-se conferir arquivos antigos já baixados que possam ter códigos apenas sugeridos.
