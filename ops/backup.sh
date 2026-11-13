#!/usr/bin/env bash
set -euo pipefail
umask 077
backup_compose=${COMPOSE_FILE:-compose.yaml}
backup_env=${COMPOSE_ENV_FILE:-.env}
backup_root=${BACKUP_DIR:-.ops-backups}
mkdir -p "$backup_root"
: > "$backup_root/.prevention-backups"
backup_path="$backup_root/$(date -u +%Y%m%dT%H%M%SZ)"
mkdir "$backup_path"
compose_backup=(docker compose --env-file "$backup_env" -f "$backup_compose")
backup_services=()
while IFS= read -r service; do
  case "$service" in web|auth-api|finance-api) backup_services+=("$service");; esac
done < <("${compose_backup[@]}" ps --status running --services)
backup_container_ids=()
if [[ ${#backup_services[@]} -gt 0 ]]; then
  mapfile -t backup_container_ids < <("${compose_backup[@]}" ps --status running --quiet "${backup_services[@]}")
fi
resume_services(){
  if [[ ${BACKUP_MAINTENANCE:-1} == 1 && ${#backup_container_ids[@]} -gt 0 ]]; then
    # Retoma os contêineres originais; não reexecuta nem exige jobs de migração já removidos.
    docker start "${backup_container_ids[@]}" > /dev/null
  fi
}
trap resume_services EXIT
if [[ ${BACKUP_MAINTENANCE:-1} == 1 && ${#backup_services[@]} -gt 0 ]]; then
  "${compose_backup[@]}" stop --timeout 30 "${backup_services[@]}" > /dev/null
fi
"${compose_backup[@]}" exec -T db sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysqldump -u root --no-tablespaces --single-transaction --routines --triggers "$MYSQL_DATABASE"' > "$backup_path/auth.sql"
"${compose_backup[@]}" exec -T postgres sh -c 'PGPASSWORD="$POSTGRES_PASSWORD" pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > "$backup_path/finance.dump"
[[ -s "$backup_path/auth.sql" && -s "$backup_path/finance.dump" ]]
printf 'maintenance=%s\ncreated_at=%s\n' "${BACKUP_MAINTENANCE:-1}" "$(date -u +%FT%TZ)" > "$backup_path/metadata"
(cd "$backup_path" && sha256sum auth.sql finance.dump metadata > SHA256SUMS)
date -u +%FT%TZ > "$backup_path/COMPLETE"
echo "Backup concluído: $backup_path"
