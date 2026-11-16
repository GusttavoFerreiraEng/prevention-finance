#!/usr/bin/env bash
set -euo pipefail
script_test_dir=$(mktemp -d)
trap 'rm -rf -- "$script_test_dir"' EXIT
bash ops/generate-production-env.sh "$script_test_dir/production.env" > /dev/null
if bash ops/generate-production-env.sh "$script_test_dir/production.env" > /dev/null 2>&1; then echo 'Gerador sobrescreveu segredo existente' >&2; exit 1; fi
[[ $(sed -n 's/^JWT_KEY=//p' "$script_test_dir/production.env" | wc -c) -ge 65 ]]
[[ $(stat -c %a "$script_test_dir/production.env") == 600 ]]
[[ $(sed -n 's/^BFF_PROXY_KEY=//p' "$script_test_dir/production.env" | wc -c) -ge 65 ]]
if bash ops/preflight.sh "$script_test_dir/production.env" > /dev/null 2>&1; then echo 'Preflight aceitou domínio/Google não configurados' >&2; exit 1; fi
if git ls-files --error-unmatch .env > /dev/null 2>&1; then echo '.env privado está versionado' >&2; exit 1; fi
mkdir -p "$script_test_dir/backups/20200101T000000Z" "$script_test_dir/backups/20990101T000000Z"
: > "$script_test_dir/backups/.prevention-backups"
for entry in "$script_test_dir"/backups/20*; do : > "$entry/COMPLETE"; : > "$entry/SHA256SUMS"; done
touch -d '40 days ago' "$script_test_dir/backups/20200101T000000Z"
BACKUP_DIR="$script_test_dir/backups" bash ops/prune-backups.sh > /dev/null
[[ -d "$script_test_dir/backups/20200101T000000Z" ]]
BACKUP_DIR="$script_test_dir/backups" bash ops/prune-backups.sh --apply > /dev/null
[[ ! -d "$script_test_dir/backups/20200101T000000Z" && -d "$script_test_dir/backups/20990101T000000Z" ]]
if BACKUP_DIR="$script_test_dir" bash ops/prune-backups.sh --apply > /dev/null 2>&1; then echo 'Retenção aceitou diretório sem marcador' >&2; exit 1; fi
bash ops/test-build-contexts.sh
echo 'PASS segredos privados, não sobrescrita, preflight sem placeholders e retenção protegida'
