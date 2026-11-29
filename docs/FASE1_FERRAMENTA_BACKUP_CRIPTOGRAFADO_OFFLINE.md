# ConCiliar+PLUS — Preparação do backup criptografado offline

**Status:** ferramenta de laboratório validada com dados inteiramente fictícios. Não foi executado dump da produção, nenhuma informação de cliente foi transferida e nenhum destino externo foi configurado.

## O que a ferramenta faz

O arquivo `scripts/backup-crypto.js` permite **criptografar** ou **descriptografar localmente um arquivo já existente**, usando AES-256-GCM (criptografia autenticada) e derivação de chave scrypt com salt aleatório. A ferramenta recusa substituir arquivos, recusa arquivos vazios e elimina saídas temporárias se ocorrer erro ou senha inválida. A senha nunca deve ser enviada pelo chat, inserida no código ou colocada como argumento de processo.

Ela **não** cria um dump do Supabase, não exporta usuários, não configura backups automáticos, não restaura o banco e **não** envia arquivos para a nuvem. O conteúdo recuperado deve ser guardado apenas em uma máquina/ambiente confiável.

## Exemplo de laboratório (somente dados fictícios)

Em um terminal bash de máquina confiável:

```bash
read -r -s -p 'Frase secreta local de teste: ' CONCILIAR_BACKUP_PASSPHRASE; echo
export CONCILIAR_BACKUP_PASSPHRASE
node scripts/backup-crypto.js encrypt ./arquivo-ficticio.dump ./arquivo-ficticio.cplbk
node scripts/backup-crypto.js decrypt ./arquivo-ficticio.cplbk ./recuperado-ficticio.dump
unset CONCILIAR_BACKUP_PASSPHRASE
```

Use frase secreta forte e exclusiva, idealmente gerada e gerida em um gerenciador de segredos. **Não coloque a frase no histórico do terminal, em capturas de tela, repositório, logs ou arquivo de backup.** Nunca envie a chave ao ChatGPT.

### Cuidados críticos
- O arquivo original permanece em texto claro. Criptografá-lo não apaga a origem: remova cópias temporárias **somente após** validação de retenção e recuperação.
- Sem a senha, não é possível recuperar o conteúdo. Deve haver custodiante autorizado e recuperação de chave separada do armazenamento.
- A extensão `.cplbk` não comprova que o conteúdo é um dump consistente; sua integridade criptográfica apenas prova que não sofreu alterações após a criptografia.
- A ferramenta não certifica resistência de um computador comprometido ou segurança de permissões da pasta de origem.
- Para bancos de grande porte, a extração deve ser consistente, com tratamento dos arquivos de autenticação, tabelas, metadados, políticas, funções, extensões e Storage.
- Não envie backups reais ao GitHub Actions, ao repositório, a hospedagem pública ou a este chat.

## Para implantar o backup externo real

1. Escolher um destino aprovado pela titular da informação, com local de armazenamento, retenção, preço e acesso conhecidos.
2. Estabelecer contas de serviço de menor privilégio e armazenamento de chaves separado, idealmente com rotação e recuperação auditáveis.
3. Definir quais componentes o backup cobrirá (banco PostgreSQL, `auth`, esquema privado, configurações e arquivos).
4. Validar um processo de extração oficial e consistente, sem interromper ou apagar a produção.
5. Criptografar **antes de enviar** o arquivo para fora, calcular hashes e registrar manifesto sem informações sensíveis.
6. Restaurar em ambiente isolado e testar login, RLS, documentos, conciliações, totais e integridade; repetir periodicamente.
7. Definir frequência, RPO/RTO e alertas de falha para que backups desatualizados sejam detectados.

**Gate de segurança:** este documento não autoriza extração, transporte, implantação com custos ou restauração em produção. A decisão sobre destino e credenciais é etapa separada, com autorização explícita.

## Como validar o código

```bash
node --check scripts/backup-crypto.js
node --test testes/backup-crypto-offline.test.cjs
```

O GitHub Actions executa esses comandos em branch isolada sem credenciais de produção e com arquivos fictícios.
