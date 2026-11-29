# ConCiliar+PLUS — Fase 2 ciclo 06: integridade dos comprovantes DARF e DAS

## Correção concluída
Antes da confirmação de uma separação tributária, o app valida novamente o conteúdo dos comprovantes incluídos na proposta. A prévia pode ficar desatualizada se o documento ou o lançamento sofrer alteração.

## Critérios de segurança contábil
- Cada comprovante deve ter número identificador e não pode estar duplicado dentro da mesma proposta.
- CNPJ do comprovante deve coincidir com o da empresa; data de arrecadação com a data da saída bancária.
- Cada comprovante deve ser válido, com soma das parcelas igual ao total declarado.
- Quantidade, receita, descrição e valores das parcelas propostas devem corresponder aos componentes originais; impede adulteração mesmo com soma igual.
- DARF continua separado por imposto. DAS permanece em uma única linha, pelo total.
- Permanecem bloqueios: banco fora do plano analítico, saída já classificada, transferência confirmada, recibo já utilizado, diferença entre pagamento e soma.
- Rejeições ocorrem antes de salvar taxSplits e não alteram a movimentação bancária.

## Homologação
12 testes novos com informações fictícias, regressão tributária anterior e testes contábeis e de interface.

## Limites
Este ciclo protege a confirmação e não equivale a homologar todos os leiautes PDF oficiais. Nenhum documento real foi enviado aos testes. Não houve migração ou reclassificação retroativa.
