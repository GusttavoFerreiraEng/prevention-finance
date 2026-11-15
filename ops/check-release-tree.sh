#!/usr/bin/env bash
set -euo pipefail
release_mode=${1:---require-clean}
case "$release_mode" in --worktree|--require-clean) ;; *) echo 'Use --worktree ou --require-clean' >&2; exit 1;; esac
release_root=$(git rev-parse --show-toplevel)
cd "$release_root"

for release_file in \
  apps/web/package-lock.json \
  apps/web/public/openapi-finance.yaml \
  apps/web/src/components/ui/toast.tsx \
  apps/web/tests/swagger-dependencies.test.mjs \
  services/finance-api/cmd/api/swagger.go \
  services/auth-api/ApiAutenticacao.Tests/AccessCompatibilityTests.cs \
  .github/workflows/ci.yml; do
  [[ -f "$release_file" ]] || { echo "Arquivo necessário ausente: $release_file" >&2; exit 1; }
done
git diff --check
git diff --cached --check
git -C services/auth-api diff --check
git -C services/auth-api diff --cached --check
for release_private in .env .env.production; do
  if git ls-files --error-unmatch "$release_private" > /dev/null 2>&1; then
    echo "Arquivo privado versionado: $release_private" >&2; exit 1
  fi
  git check-ignore --quiet "$release_private" || { echo "Arquivo privado sem regra de ignore: $release_private" >&2; exit 1; }
done
git check-ignore --quiet .local-backups/release-check || { echo 'Evidências privadas sem regra de ignore' >&2; exit 1; }
git -C services/auth-api cat-file -e HEAD
for release_script in ops/*.sh ops/init/*.sh; do bash -n "$release_script"; done

release_dirty=$(git status --porcelain --untracked-files=all | wc -l | tr -d ' ')
release_auth_dirty=$(git -C services/auth-api status --porcelain --untracked-files=all | wc -l | tr -d ' ')
if [[ "$release_mode" == --require-clean && ( "$release_dirty" != 0 || "$release_auth_dirty" != 0 ) ]]; then
  echo 'A revisão ainda contém alterações locais. Revise e registre o submódulo e o monorepo antes da publicação.' >&2
  exit 1
fi
echo "PASS arquivos necessários, submódulo, proteção de arquivos privados e sintaxe; alterações locais: monorepo=$release_dirty auth=$release_auth_dirty."
echo 'Este comando não cria commits, não faz push e não publica serviços.'
