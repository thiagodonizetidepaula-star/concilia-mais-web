# ConCiliar+PLUS — Fase 2 ciclo 04: DRE e plano de contas

**Alcance homologado:** cruzamento do controle financeiro (Livro Diário FC) do cliente com extratos usando data, sinal, valor, banco e competência. Foi executado o código de produção de leitura da DRE em sandbox Node com fixture sintética no formato SheetJS.

## Critérios aprovados
- Coluna **C = data**, **D = Contas/categoria principal**, **E = descrição complementar**, **G = a receber**, **H = a pagar**, **K = Orig/Dest**.
- Descrição de banco vazia é preservada até a conferência; o controle financeiro sugere histórico por data, valor, sinal e banco, sem marcar o lançamento como confirmado.
- Categoria da DRE não é código do Domínio; a contrapartida só pode ser sugerida se houver **um único código analítico compatível no plano da empresa**.
- Um código de banco inválido ou fora do plano analítico bloqueia a sugestão de contrapartida, mesmo quando há correspondência textual na DRE.
- Correspondência ambígua (duas linhas com mesma data, banco e valor, mas categorias diferentes) permanece como AMBIGUA, sem atribuir histórico individual ou código.
- O código contábil é apenas sugestão; o campo `counterpart` não muda até a confirmação apropriada.

## Testes
Arquivo `testes/fase2-dre-integracao.test.cjs`, executado no GitHub Actions da Fase 2 junto às demais regressões de extratos, Razão, transferências, documentos, tributos, BI e CRM.

## Limites
Os testes usam controles **fictícios** e o formato de colunas descrito; leiautes distintos e documentos PDF de cada banco exigem homologação adicional. Nenhum dado de produção foi acessado ou alterado por esse ciclo.
