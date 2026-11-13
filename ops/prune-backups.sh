#!/usr/bin/env bash
set -euo pipefail
backup_root=${BACKUP_DIR:-.ops-backups}
retention_days=${BACKUP_RETENTION_DAYS:-30}
[[ "$retention_days" =~ ^[1-9][0-9]*$ ]] || { echo 'Retenção inválida' >&2; exit 1; }
[[ -f "$backup_root/.prevention-backups" ]] || { echo 'Diretório não é um repositório de backups Prevention' >&2; exit 1; }
while IFS= read -r -d '' entry; do
  [[ -f "$entry/COMPLETE" && -f "$entry/SHA256SUMS" ]] || continue
  if [[ ${1:-} == --apply ]]; then rm -rf -- "$entry"; echo "Removido backup vencido: $entry"; else echo "Simulação: removeria $entry"; fi
done < <(find "$backup_root" -mindepth 1 -maxdepth 1 -type d -name '20??????T??????Z' -mtime +"$retention_days" -print0)
