# ConCiliar+PLUS — Homologação de recuperação PostgreSQL em laboratório

## Objetivo
Comprovar que um banco PostgreSQL representativo **fictício** pode ser exportado pelo `pg_dump`, criptografado localmente (AES-256-GCM), descriptografado e restaurado por `pg_restore` em outro banco, verificando integridade e isolamento.

## Abrangência comprovada
- PostgreSQL 17 temporário criado no GitHub Actions via Docker, sem Supabase de produção.
- Dados de teste em três esquemas: `public`, `auth`, `app_private`.
- Criação de índice, chave primária, política RLS e permissão de acesso por papel fictício.
- Dump no formato customizado; cifra autenticada; recuperação sem divergência de hash entre registros.
- Inspeção da política RLS após a restauração e testes com três identidades fictícias (duas autorizadas, uma sem carteira).
- Senha de criptografia efêmera, não registrada em artefatos. Arquivos contendo dados fictícios apagados no final do job.

## Execução
```bash
CONCILIAR_LAB_ONLY=1 bash scripts/fase1-test-pg-dump-restore.sh
```
Requer Docker e Node.js. O workflow `fase1-backup-crypto-offline.yml` executa esse teste com o banco temporário.
É proibido substituir a fixture por dados de produção ou transformar este teste em rotina que acesse credenciais reais.

## O que **não** foi comprovado
- Um backup da instância real `Concilia+ Web` fora da infraestrutura Supabase.
- Restore de usuários reais do Supabase Auth, segredos e parâmetros de autenticação, email ou buckets do Storage.
- Serviços externos, custo, retenção, recuperação de chave, RPO/RTO ou desastre real.
- Procedimento de ativação de usuários/aplicação e autorização corporativa do destino.

## Critérios para entrada em operação do backup externo
1. Destino externo seguro sob controle e autorização da titular dos dados.
2. Credenciais fornecidas por um cofre de segredos seguro, com privilégio mínimo e sem GitHub/logs.
3. Cópia completa, consistente, recuperável e criptografada, com bancos + Auth + recursos relevantes; testar contra banco separado.
4. Inventário, agendamento, retenção e verificações automáticas de integridade.
5. Aprovação explícita de qualquer contratação, permissão corporativa ou tratamento de dados de terceiros.

**Status:** recuperação do PostgreSQL **fictício** aprovada. Recuperação da produção após desastre permanece pendente; não chamar esta etapa de backup externo completo.
