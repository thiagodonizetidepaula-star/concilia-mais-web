#!/usr/bin/env bash
set -euo pipefail
# Teste DESTRUÍVEL exclusivamente com PostgreSQL Docker efêmero e dados fictícios.
[[ "${CONCILIAR_LAB_ONLY:-}" == "1" ]] || { echo "Laboratório não autorizado"; exit 1; }
command -v docker >/dev/null
command -v node >/dev/null
DIR="$(mktemp -d)"
NAME="concilia-recovery-lab-${GITHUB_RUN_ID:-$$}"
cleanup(){ docker rm -f "$NAME" >/dev/null 2>&1 || true; rm -rf "$DIR"; unset CONCILIAR_BACKUP_PASSPHRASE; }
trap cleanup EXIT
docker run -d --name "$NAME" -e POSTGRES_PASSWORD=synthetic_only_password -e POSTGRES_DB=source_lab postgres:17 >/dev/null
for i in $(seq 1 40); do
 if docker exec "$NAME" pg_isready -U postgres -d source_lab >/dev/null 2>&1; then break; fi
 sleep 1
done
docker exec "$NAME" pg_isready -U postgres -d source_lab >/dev/null
docker exec "$NAME" psql -U postgres -d source_lab -v ON_ERROR_STOP=1 -c "CREATE ROLE lab_reader NOLOGIN;" >/dev/null
docker exec -i "$NAME" psql -U postgres -d source_lab -v ON_ERROR_STOP=1 < testes/fase1-pg-dump-fixture.sql >/dev/null
source_sig="$(docker exec "$NAME" psql -U postgres -d source_lab -Atc "
SELECT md5(
 (SELECT string_agg(user_id::text||revision::text||payload::text,'|' ORDER BY user_id) FROM public.user_workspaces)||
 (SELECT string_agg(id::text||email,'|' ORDER BY id) FROM auth.users)||
 (SELECT string_agg(backup_id::text||payload::text,'|' ORDER BY backup_id) FROM app_private.conciliar_workspace_backups)
);")"
[[ "$source_sig" =~ ^[0-9a-f]{32}$ ]]
# pg_dump/pg_restore dentro do contêiner PostgreSQL 17, sem conexões externas.
docker exec "$NAME" pg_dump -U postgres -d source_lab -Fc -f /tmp/source.dump
docker cp "$NAME:/tmp/source.dump" "$DIR/source.dump" >/dev/null
[[ -s "$DIR/source.dump" ]]
# Gera senha FICTÍCIA e efêmera, nunca registrada em repositório, logs ou artefatos.
export CONCILIAR_BACKUP_PASSPHRASE="$(node -e "process.stdout.write(require('node:crypto').randomBytes(48).toString('hex'))")"
node scripts/backup-crypto.js encrypt "$DIR/source.dump" "$DIR/backup.cplbk" >/dev/null
rm "$DIR/source.dump"
node scripts/backup-crypto.js decrypt "$DIR/backup.cplbk" "$DIR/restored.dump" >/dev/null
docker cp "$DIR/restored.dump" "$NAME:/tmp/restored.dump" >/dev/null
docker exec "$NAME" createdb -U postgres restored_lab
docker exec "$NAME" pg_restore -U postgres -d restored_lab --no-owner --no-acl --exit-on-error /tmp/restored.dump
# Restaura permissões de papel global e verifica duas sessões separadas.
docker exec "$NAME" psql -U postgres -d restored_lab -v ON_ERROR_STOP=1 -c "GRANT USAGE ON SCHEMA public TO lab_reader; GRANT SELECT ON public.user_workspaces TO lab_reader;" >/dev/null
restored_sig="$(docker exec "$NAME" psql -U postgres -d restored_lab -Atc "
SELECT md5(
 (SELECT string_agg(user_id::text||revision::text||payload::text,'|' ORDER BY user_id) FROM public.user_workspaces)||
 (SELECT string_agg(id::text||email,'|' ORDER BY id) FROM auth.users)||
 (SELECT string_agg(backup_id::text||payload::text,'|' ORDER BY backup_id) FROM app_private.conciliar_workspace_backups)
);")"
[[ "$source_sig" == "$restored_sig" ]] || { echo "FALHA: conteúdo restaurado divergente"; exit 1; }
for schema in public auth app_private; do
 docker exec "$NAME" psql -U postgres -d restored_lab -Atc "SELECT 1 FROM information_schema.schemata WHERE schema_name='$schema';" | grep -qx 1
done
docker exec "$NAME" psql -U postgres -d restored_lab -Atc "SELECT relrowsecurity FROM pg_class WHERE oid='public.user_workspaces'::regclass;" | grep -qx t
docker exec "$NAME" psql -U postgres -d restored_lab -Atc "SELECT count(*) FROM pg_policies WHERE schemaname='public' AND tablename='user_workspaces' AND policyname='read_own_workspace';" | grep -qx 1
docker exec "$NAME" psql -U postgres -d restored_lab -v ON_ERROR_STOP=1 -Atc "SET ROLE lab_reader; SET app.lab_user_id = '10000000-0000-4000-8000-000000000001'; SELECT count(*) FROM public.user_workspaces;" | grep -qx 1
docker exec "$NAME" psql -U postgres -d restored_lab -v ON_ERROR_STOP=1 -Atc "SET ROLE lab_reader; SET app.lab_user_id = '10000000-0000-4000-8000-000000000002'; SELECT count(*) FROM public.user_workspaces;" | grep -qx 1
docker exec "$NAME" psql -U postgres -d restored_lab -v ON_ERROR_STOP=1 -Atc "SET ROLE lab_reader; SET app.lab_user_id = '10000000-0000-4000-8000-000000000003'; SELECT count(*) FROM public.user_workspaces;" | grep -qx 0
echo "APROVADO: pg_dump PostgreSQL 17 -> criptografia -> pg_restore em outro DB -> 3 schemas, hashes iguais, RLS, políticas e isolamento com usuários fictícios"
