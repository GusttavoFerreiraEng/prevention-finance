#!/usr/bin/env bash
set -euo pipefail
permission_project="prevention-permissions-$(date -u +%Y%m%d%H%M%S)-$$"
permission_backups=$(mktemp -d)
permission_compose=(docker compose -p "$permission_project" --env-file .env.production.example -f compose.production.yaml)
permission_cleanup() {
  if [[ ${AUDIT_KEEP_RESOURCES:-0} == 1 ]]; then
    "${permission_compose[@]}" stop > /dev/null 2>&1
  else
    "${permission_compose[@]}" down -v > /dev/null 2>&1
  fi
  rm -rf -- "$permission_backups"
}
trap permission_cleanup EXIT
"${permission_compose[@]}" up -d --wait db postgres
"${permission_compose[@]}" run --build --rm auth-migrate
"${permission_compose[@]}" run --build --rm finance-migrate
"${permission_compose[@]}" exec -T db sh -c 'MYSQL_PWD="$MYSQL_APP_PASSWORD" mysql -u auth_app "$MYSQL_DATABASE" -e "SELECT COUNT(*) FROM Users;"' > /dev/null
if "${permission_compose[@]}" exec -T db sh -c 'MYSQL_PWD="$MYSQL_APP_PASSWORD" mysql -u auth_app "$MYSQL_DATABASE" -e "CREATE TABLE forbidden_ddl (id int);"' > /dev/null 2>&1; then echo 'Usuário MySQL de execução possui DDL indevido' >&2; exit 1; fi
"${permission_compose[@]}" exec -T postgres sh -c 'PGPASSWORD="$POSTGRES_APP_PASSWORD" psql -v ON_ERROR_STOP=1 -U finance_app -d "$POSTGRES_DB" -c "SELECT COUNT(*) FROM accounts;"' > /dev/null
if "${permission_compose[@]}" exec -T postgres sh -c 'PGPASSWORD="$POSTGRES_APP_PASSWORD" psql -v ON_ERROR_STOP=1 -U finance_app -d "$POSTGRES_DB" -c "CREATE TABLE forbidden_ddl (id int);"' > /dev/null 2>&1; then echo 'Usuário PostgreSQL de execução possui DDL indevido' >&2; exit 1; fi
echo 'PASS migrações administrativas separadas e execução com SELECT/DML sem DDL nos dois bancos.'
"${permission_compose[@]}" up -d --no-deps auth-api
docker run --rm --network "${permission_project}_private" -v "$(pwd)/ops:/review:ro" node:24-bookworm-slim node /review/check-production-auth.mjs
if [[ ${VERIFY_BACKUP:-0} == 1 ]]; then
  "${permission_compose[@]}" exec -T db sh -c 'MYSQL_PWD="$MYSQL_APP_PASSWORD" mysql -u auth_app "$MYSQL_DATABASE"' <<'SQL'
INSERT INTO Users(Id,Email,PasswordHash,Role,AccessFailedCount,EmailConfirmed,SecurityStamp,CreatedAt) VALUES(1,'restore-fixture@example.test',NULL,'User',0,1,'fixture-only-stamp',UTC_TIMESTAMP(6));
INSERT INTO ExternalLogins(Provider,Subject,UserId,CreatedAt) VALUES('google','restore-fixture-subject',1,UTC_TIMESTAMP(6));
SQL
  "${permission_compose[@]}" exec -T postgres sh -c 'PGPASSWORD="$POSTGRES_APP_PASSWORD" psql -v ON_ERROR_STOP=1 -U finance_app -d "$POSTGRES_DB"' <<'SQL'
INSERT INTO accounts(id,user_id,name,type,opening_balance_cents) VALUES('10000000-0000-0000-0000-000000000001','1','Conta de teste de restauração','cash',12345);
INSERT INTO transactions(user_id,account_id,kind,amount_cents,description,occurred_on) VALUES('1','10000000-0000-0000-0000-000000000001','income',100,'Receita de teste de restauração','2026-11-13');
SQL
  COMPOSE_PROJECT_NAME="$permission_project" COMPOSE_FILE=compose.production.yaml COMPOSE_ENV_FILE=.env.production.example BACKUP_DIR="$permission_backups" bash ops/backup.sh
  permission_snapshot=$(find "$permission_backups" -mindepth 1 -maxdepth 1 -type d -name '20??????T??????Z')
  EXPECT_RESTORE_FIXTURE=1 bash ops/restore-check.sh "$permission_snapshot"
fi
