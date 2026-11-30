# ConCiliar+PLUS — Fase 2, ciclo 10: integridade do Excel e transferência única

## Objetivo
Validar o **arquivo XLSX produzido pelo aplicativo**, não apenas as linhas em memória, e impedir a contabilização múltipla de uma mesma transferência entre bancos.

## Teste independente do XLSX
O pipeline gera dois conjuntos **exclusivamente fictícios**, com 147 e 1.200 lançamentos, e cada um é exportado para duas versões do livro de trabalho: relatório completo (14 abas) e extrato de conferência (4 abas). Os bytes reais são relidos por Python da biblioteca padrão, sem depender da implementação do exportador.

Critérios: ZIP íntegro e CRC válido, relações e arquivos XML presentes, nomes das abas corretos, nenhuma linha suprimida ou duplicada, identificação de todos os movimentos, somas em centavos exatas, descrições bancárias originais preservadas (inclusive caracteres especiais), textos que começam por sinais de fórmula gravados como `inlineStr` e **nenhuma fórmula executável**. A aba `Lancamentos_Prontos` não deve liberar movimentos quando faltarem condições contábeis.

## Falha corrigida nas transferências
Uma falha de integridade de estado (por exemplo, a mesma saída bancária vinculada duas vezes a transferências com status `CONFIRMADA`) podia gerar dois lançamentos no diário proposto. Agora:

1. Cada movimento pode participar de **no máximo uma** transferência confirmada da competência.
2. O núcleo gera erro explícito e bloqueia a liberação para o Domínio quando um ID bancário reaparece.
3. A aba Excel `Conferencia` identifica os movimentos atingidos como `BLOQUEADO — TRANSFERÊNCIA REPETIDA`.
4. O PDF identifica os mesmos movimentos em **vermelho** como `TRANSFERÊNCIA REPETIDA — REVISAR`; não os apresenta como transferência validada.
5. O histórico original, os dois extratos, as classificações anteriores e a soma bancária não são apagados.

## Homologação
- Casos de transferência idêntica duplicada e uma saída confirmada contra dois destinos diferentes.
- Geração e inspeção independente de quatro arquivos XLSX com dados fictícios.
- Bateria completa de regressão dos módulos contábeis, DARF/DAS, DRE, Razão, BI, CRM e segurança.

## Limitações
Os testes não contêm documentação real e não constituem uma restauração ou reimportação da base de produção. O XLSX gerado é validado estruturalmente como pacote Office Open XML; ainda é aconselhável testar uma importação representativa no **Domínio** antes de declarar homologação integral de ponta a ponta. Nenhuma alteração de dados, credenciais ou esquema do Supabase é necessária para esta versão.
