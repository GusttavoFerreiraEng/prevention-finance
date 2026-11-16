#!/usr/bin/env bash
set -euo pipefail
restore_backup=${1:?Informe o diretório de backup}
[[ -f "$restore_backup/COMPLETE" ]] || { echo 'Backup incompleto' >&2; exit 1; }
(cd "$restore_backup" && sha256sum -c SHA256SUMS)
restore_project="prevention-restore-$(date -u +%Y%m%d%H%M%S)-$$"
restore_work=$(mktemp -d)
compose_restore=(docker compose -p "$restore_project" -f ops/compose.restore.yaml)
restore_cleanup() {
  if [[ ${AUDIT_KEEP_RESOURCES:-0} == 1 ]]; then
    "${compose_restore[@]}" stop > /dev/null 2>&1
  else
    "${compose_restore[@]}" down -v > /dev/null 2>&1
  fi
  rm -rf -- "$restore_work"
}
trap restore_cleanup EXIT
"${compose_restore[@]}" up -d --wait
"${compose_restore[@]}" exec -T mysql sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -u root auth_restore' < "$restore_backup/auth.sql"
"${compose_restore[@]}" exec -T postgres sh -c 'PGPASSWORD="$POSTGRES_PASSWORD" pg_restore --no-owner --no-acl --exit-on-error -U postgres -d finance_restore' < "$restore_backup/finance.dump"
"${compose_restore[@]}" exec -T mysql sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -u root auth_restore -e "SELECT COUNT(*) AS restored_users FROM Users; SELECT COUNT(*) AS orphan_sessions FROM RefreshTokens r LEFT JOIN Users u ON r.UserId=u.Id WHERE u.Id IS NULL;"'
"${compose_restore[@]}" exec -T postgres psql -v ON_ERROR_STOP=1 -U postgres -d finance_restore -c 'SELECT count(*) AS restored_accounts FROM accounts;' -c 'SELECT count(*) AS restored_transactions FROM transactions;' -c 'SELECT count(*) AS orphan_transactions FROM transactions t LEFT JOIN accounts a ON t.account_id=a.id AND t.user_id=a.user_id WHERE a.id IS NULL;'
restore_orphans=$("${compose_restore[@]}" exec -T mysql sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -N -B -u root auth_restore -e "SELECT COUNT(*) FROM RefreshTokens r LEFT JOIN Users u ON r.UserId=u.Id WHERE u.Id IS NULL;"')
[[ "$restore_orphans" == 0 ]] || { echo 'Sessões órfãs na restauração' >&2; exit 1; }
restore_orphans=$("${compose_restore[@]}" exec -T postgres psql -At -U postgres -d finance_restore -c 'SELECT count(*) FROM transactions t LEFT JOIN accounts a ON t.account_id=a.id AND t.user_id=a.user_id WHERE a.id IS NULL;')
[[ "$restore_orphans" == 0 ]] || { echo 'Lançamentos órfãos na restauração' >&2; exit 1; }
"${compose_restore[@]}" exec -T mysql sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -N -B -u root auth_restore -e "SELECT Id FROM Users;"' | LC_ALL=C sort -u > "$restore_work/auth-ids"
"${compose_restore[@]}" exec -T postgres psql -At -U postgres -d finance_restore -c 'SELECT DISTINCT user_id FROM accounts UNION SELECT DISTINCT user_id FROM transactions;' | LC_ALL=C sort -u > "$restore_work/finance-ids"
if [[ -n $(LC_ALL=C comm -23 "$restore_work/finance-ids" "$restore_work/auth-ids") ]]; then
  echo 'Dados financeiros sem identidade correspondente no backup de autenticação' >&2; exit 1
fi
if [[ ${EXPECT_RESTORE_FIXTURE:-0} == 1 ]]; then
  restored_identity=$("${compose_restore[@]}" exec -T mysql sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -N -B -u root auth_restore -e "SELECT COUNT(*) FROM Users u JOIN ExternalLogins e ON e.UserId=u.Id WHERE u.Id=1 AND u.PasswordHash IS NULL AND e.Subject=\"restore-fixture-subject\";"')
  [[ "$restored_identity" == 1 ]] || { echo 'Identidade Google não foi preservada' >&2; exit 1; }
  restored_balance=$("${compose_restore[@]}" exec -T postgres psql -At -U postgres -d finance_restore -c "SELECT a.opening_balance_cents + SUM(t.amount_cents) FROM accounts a JOIN transactions t ON t.account_id=a.id AND t.user_id=a.user_id WHERE a.id='10000000-0000-0000-0000-000000000001' GROUP BY a.opening_balance_cents;")
  [[ "$restored_balance" == 12445 ]] || { echo 'Valor financeiro não foi preservado' >&2; exit 1; }
  echo 'PASS identidade Google, ID interno, conta e saldo de R$ 124,45 preservados na restauração.'
fi
echo 'PASS restauração dos dois bancos em ambiente descartável, sem alterar dados ativos.'
