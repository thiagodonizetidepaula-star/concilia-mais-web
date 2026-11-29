#!/usr/bin/env bash
set -euo pipefail
[[ "${CONCILIAR_LAB_ONLY:-}" = 1 ]] || { echo 'Laboratório obrigatório'; exit 1; }
NAME="concilia-sec-lab-${GITHUB_RUN_ID:-$$}"
cleanup(){ docker rm -f "$NAME" >/dev/null 2>&1 || true; }
trap cleanup EXIT
docker run -d --name "$NAME" -e POSTGRES_PASSWORD=synthetic_only_password -e POSTGRES_DB=security_lab postgres:17 >/dev/null
for i in $(seq 1 50); do
 if docker exec "$NAME" pg_isready -U postgres -d security_lab >/dev/null 2>&1; then break; fi
 sleep 1
done
docker exec "$NAME" pg_isready -U postgres -d security_lab >/dev/null
docker exec -i "$NAME" psql -X -v ON_ERROR_STOP=1 -U postgres -d security_lab < testes/fase1-security-definer-fixture.sql
echo 'SECURITY DEFINER: políticas simuladas aprovadas sem dados ou credenciais de produção'
