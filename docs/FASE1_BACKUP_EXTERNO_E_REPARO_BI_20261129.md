# ConCiliar+PLUS — Fase 1: estratégia de backup externo (proposta, sem execução)

**Data:** 29/11/2026  
**Situação:** planejamento. Nenhum dado real foi extraído ou transmitido, nenhuma cobrança ou integração externa foi criada.

## O que já foi comprovado
- O GitHub Actions gera um ZIP validado do **código**, sem conteúdo confidencial.
- Existem 7 registros de backup privados na tabela `app_private.conciliar_workspace_backups` no projeto Supabase; seis reúnem workspace, rascunho operacional e produtividade.
- O backup privado mais recente e as três coleções atuais tiveram igualdade de conteúdo/revisão no momento da auditoria (revisão 696).
- Foram aprovados testes em PostgreSQL/Supabase local com **duas contas fictícias**; autenticação, RLS, persistência, reimportações e rollback transacional.
- Esses testes não comprovam restauração completa do projeto Supabase original após perda irreversível.

## Riscos ainda não cobertos
1. Backups na própria instância Supabase podem ficar indisponíveis juntamente com o projeto.
2. O ZIP do GitHub não contém banco, usuários Auth nem objetos privados.
3. O backup exportado do navegador não equivale a um dump PostgreSQL completo; campos confidenciais exigem criptografia e destinação autorizada.
4. `auth.users`, permissões, políticas e as tabelas de dados podem requerer procedimentos e chaves distintos na restauração.
5. Não existe neste ciclo uma política comprovada de cópia **externa** com restauração testada e metas definidas de RPO/RTO.

## Plano de implantação proposto
**Pré-requisitos obrigatórios:**
- Escolher destino externo sob titularidade/autorização da proprietária, com preço e retenção aprovados.
- Definir RPO, RTO, retenção, exigências LGPD, controle de acesso e responsável pela chave de recuperação.
- Confirmar recursos nativos de backup do plano Supabase contratado e opções de exportação permitidas.
- Configurar credenciais somente como segredo do serviço de backup, com acesso mínimo; jamais no JavaScript público, em commits, logs, ZIP do código ou texto de chat.

**Fluxo recomendado:**
1. Extrair snapshot consistente do banco, dos dados de autenticação e objetos privados aplicáveis com um procedimento oficial/autorizado.
2. Criptografar **antes do envio** ao destino externo, usando chaves administradas pela proprietária.
3. Transferir por TLS; aplicar controle de acesso, retenção/versões e bloqueio contra exclusão indevida se disponível.
4. Gerar inventário e manifesto com data, versão da aplicação, identificador de backup, checksums dos **arquivos criptografados** e procedimento de restauração.
5. Executar leitura de integridade regularmente e ensaio de restauração **somente** em banco isolado com custo aprovado, sem retornar dados à produção.
6. Documentar resultado e não declarar recuperação homologada até validar login, autorização, amostras contábeis, hashes e operação.

**Restrições:**
- Não iniciar serviços pagos sem autorização clara de custo.
- Não copiar dados confidenciais para GitHub público, Render público ou serviço externo de IA.
- Não executar `DROP`, `TRUNCATE`, `DELETE`, `INSERT` ou `UPDATE` em produção como parte da homologação de recuperação.
- Não armazenar nem transmitir segredo de criptografia junto com o backup.
- Não confundir "rollback de registros fictícios" com "disaster recovery integral".

## BI — mudança associada, isolada
O painel BI tem arquivos de código e testes funcionais existentes; a ausência de `#conciliaBI` na página `p-visao` o impedia de aparecer. O reparo coloca a área dentro de `details#biDetails` **fechado por padrão**; o BI só renderiza quando aberto e enquanto a Visão Geral estiver ativa. A seção `romeiro-ledger-board` de relatório de lançamentos continua oculta, respeitando pedido anterior de desempenho/UX.

## Decisão antes da produção
- Publicar somente o reparo do BI **após revisão dos testes e autorização explícita**.
- Implantar backup externo somente após definir armazenamento seguro, orçamento (caso exista), autorização para movimentar dados reais e plano de retorno.
