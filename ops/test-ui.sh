#!/usr/bin/env bash
set -euo pipefail
: "${E2E_EMAIL:?Informe o e-mail de teste @example.test}"
: "${E2E_PASSWORD:?Informe a senha do usuário de teste}"
[[ "$E2E_EMAIL" == *@example.test ]] || { echo 'Use uma conta identificada como teste' >&2; exit 1; }
ui_container=$(docker compose -f compose.yaml ps -q web)
[[ -n "$ui_container" ]] || { echo 'Inicie o ambiente local antes de testar a interface' >&2; exit 1; }
ui_root=$(pwd)
export E2E_SCRIPT=${E2E_SCRIPT:-ui-smoke.cjs}
case "$E2E_SCRIPT" in ui-smoke.cjs|ui-layout-smoke.cjs|ui-refinement.cjs|ui-toast.cjs) ;; *) echo 'Script de interface não permitido' >&2; exit 1;; esac
mkdir -p .local-backups/ui-review
docker run --rm --network "container:$ui_container" -e E2E_EMAIL -e E2E_PASSWORD -e E2E_BASE_URL -e E2E_PRODUCTION -e E2E_SCRIPT -e E2E_STAGE -e PLAYWRIGHT_BROWSERS_PATH=/ms-playwright \
  -v "$ui_root/ops:/review:ro" -v "$ui_root/.local-backups/ui-review:/evidence" \
  mcr.microsoft.com/playwright:v1.56.1-noble \
  bash -c 'npm install --prefix /tmp/ui-review playwright@1.56.1 @axe-core/playwright@4.11.0 > /tmp/install.log 2>&1 && node "/review/$E2E_SCRIPT"'
