# ConCiliar+PLUS — Fase 2, ciclo 01: sinais e valores em extratos CSV

**Escopo concluído:** tratamento seguro de `Entrada`, `Saída` e `Valor` nos extratos CSV. Este ciclo não equivale à homologação integral da Fase 2 (múltiplos modelos PDF, DRE, Razão anterior/definitivo, classificações, comprovantes e auditoria completa).

## Problema corrigido
Alguns extratos preenchiam a coluna não utilizada com `0,00` ou `-`. A implementação anterior escolhia a primeira string não vazia, podendo interpretar `Entrada=0,00` como valor principal e enviar um pagamento válido para revisão. Também não impedia valores simultâneos em entradas e saídas ou discrepâncias entre o valor total e os campos direcionais.

## Regras homologadas
- `Entrada>0`, `Saída=0`: valor positivo; na escrituração, banco no **débito**.
- `Entrada=0`, `Saída>0`: valor negativo; banco no **crédito**.
- `Entrada=0`, `Saída=0` com `Valor` assinado: preservar esse sinal.
- Traço `-` em coluna direcional: tratar como zero, não como lançamento.
- A coluna `Saída` pode apresentar valor negativo já assinado pelo banco: nesse caso normalizar como saída negativa, sem descartar o lançamento.
- Entrada negativa, Entrada positiva com Saída não zero ou `Valor` absoluto diferente do total direcional: **não importar automaticamente**. Registrar linha na revisão com motivo explícito, sem suprimir as demais linhas válidas.
- Linha sem valor ou igual a zero: permanecer em revisão.

## Testes
14 cenários novos em `testes/fase2-extrato-csv-sinais.test.cjs`, além dos testes existentes de conciliação multibanco, auditoria, plano de contas, colagem Excel, retenção, tributos e regressão. GitHub Actions `fase2-extrato-csv-sinais.yml` executa os testes em cada atualização do branch principal.

## Limites e próximos ciclos
1. Cobrir variações por banco e por formato original (PDF, OFX, CSV e planilha).
2. Implementar/validar DRE como auxílio ao histórico quando descrição estiver ausente, sem inventar descrição.
3. Distinguir Razão anterior para sugestões e Razão definitivo da competência para conciliação final.
4. Revisar identificações automáticas de aplicações, rendimentos, sócios e transferências entre empresas relacionadas, com bloqueio de ambiguidade.
5. Homologar DARF por tributo e DAS pelo total, com CNPJ, data, soma e idempotência.
6. Validar relatório final com todas as linhas, divergências, saldo e exportações.

**Segurança:** nenhum dado real foi reimportado/reclassificado; nenhum dado do Supabase foi escrito por este ciclo.
