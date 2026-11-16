#!/usr/bin/env bash
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."
e2e_root=$(pwd)
e2e_project="prevention-e2e-$(date -u +%Y%m%d%H%M%S)-$$"
e2e_evidence="$e2e_root/.local-backups/financial-e2e/$e2e_project"
mkdir -p "$e2e_evidence"
e2e_browser="$e2e_project-browser"
e2e_scenario=${E2E_SCENARIO:-flows}
case "$e2e_scenario" in flows|archived-only|security) ;; *) echo 'Cenário E2E não permitido' >&2; exit 1;; esac
e2e_compose=(docker compose -p "$e2e_project" --env-file "$e2e_evidence/environment.env" -f compose.test.yaml -f compose.e2e.yaml --profile test)
main_fingerprint() {
  local protected_id
  while read -r protected_id; do
    [[ -n "$protected_id" ]] && docker inspect --format '{{.Id}} {{.State.StartedAt}}' "$protected_id"
  done < <(docker ps -q --filter label=com.docker.compose.project=prevention-finance)
}
cleanup() {
  local result=$?
  trap - EXIT
  "${e2e_compose[@]}" logs --no-color auth-api finance-api web > "$e2e_evidence/services.log" 2>&1 || true
  docker stop "$e2e_browser" > /dev/null 2>&1 || true
  # A auditoria pode preservar inclusive seus recursos descartáveis, sem apagar volumes.
  if [[ "$e2e_project" == prevention-e2e-* ]]; then
    if [[ ${AUDIT_KEEP_RESOURCES:-0} == 1 ]]; then
      "${e2e_compose[@]}" stop > "$e2e_evidence/cleanup.log" 2>&1 || true
    else
      "${e2e_compose[@]}" down --volumes --remove-orphans > "$e2e_evidence/cleanup.log" 2>&1 || true
    fi
  fi
  main_fingerprint | sort > "$e2e_evidence/main-after.txt"
  if ! cmp -s "$e2e_evidence/main-before.txt" "$e2e_evidence/main-after.txt"; then
    echo 'FALHA: estado dos serviços principais mudou durante o ensaio; conferir evidência.' >&2
    result=1
  fi
  printf '%s\n' "$result" > "$e2e_evidence/exit-code.txt"
  printf 'Evidências privadas: %s\n' "$e2e_evidence"
  exit "$result"
}
main_fingerprint | sort > "$e2e_evidence/main-before.txt"
trap cleanup EXIT
docker run --rm node:24-bookworm-slim node -e 'console.log("E2E_JWT_KEY="+require("node:crypto").randomBytes(64).toString("hex"))' > "$e2e_evidence/environment.env"
"${e2e_compose[@]}" config --quiet
for e2e_service in auth-api finance-api web; do
  "${e2e_compose[@]}" build "$e2e_service" > "$e2e_evidence/build-$e2e_service.log" 2>&1
  printf 'PASS build %s\n' "$e2e_service"
done
"${e2e_compose[@]}" up -d mysql-test postgres-test auth-api finance-api web > "$e2e_evidence/startup.log" 2>&1
start_browser() {
  local web_id
  web_id=$("${e2e_compose[@]}" ps -q web)
  [[ -n "$web_id" ]] || { echo 'Frontend descartável ausente' >&2; exit 1; }
  docker run -d --rm --name "$e2e_browser" --network "container:$web_id" \
    -e E2E_BASE_URL=http://localhost:3000 -e PLAYWRIGHT_BROWSERS_PATH=/ms-playwright \
    -v "$e2e_root/ops:/review:ro" -v "$e2e_evidence:/evidence" \
    mcr.microsoft.com/playwright:v1.56.1-noble tail -f /dev/null > /dev/null
  docker exec "$e2e_browser" bash -c 'npm install --prefix /tmp/ui-review playwright@1.56.1 > /tmp/install.log 2>&1'
}
stage() { docker exec -e "E2E_STAGE=$1" "$e2e_browser" node /review/financial-e2e.cjs; }
snapshot() {
  "${e2e_compose[@]}" exec -T postgres-test psql -U finance_test -d prevention_finance_test -tA -c "SELECT json_build_object('accounts',COALESCE((SELECT json_agg(a ORDER BY id) FROM account_balances a),'[]'::json),'categories',COALESCE((SELECT json_agg(c ORDER BY id) FROM categories c),'[]'::json),'transactions',COALESCE((SELECT json_agg(t ORDER BY id) FROM transactions t),'[]'::json),'transfers',COALESCE((SELECT json_agg(t ORDER BY id) FROM transfers t),'[]'::json),'request_keys',COALESCE((SELECT json_agg(k ORDER BY user_id,scope,key) FROM request_keys k),'[]'::json));" > "$e2e_evidence/ledger-$1.json"
  "${e2e_compose[@]}" exec -T mysql-test sh -c 'MYSQL_PWD="$MYSQL_PASSWORD" mysql -u auth_test auth_test --batch --skip-column-names -e "SELECT JSON_ARRAYAGG(JSON_OBJECT(\"id\",Id,\"email\",Email,\"confirmed\",EmailConfirmed)) FROM Users;"' > "$e2e_evidence/users-$1.json"
}
start_browser
stage provision
# Só lê o código enviado pelo cadastro real, no banco auth_test criado neste projeto.
# O código e as credenciais nunca são impressos nem usados no ambiente principal.
"${e2e_compose[@]}" exec -T mysql-test sh -c 'MYSQL_PWD="$MYSQL_PASSWORD" mysql -u auth_test auth_test --batch --skip-column-names -e "SELECT JSON_ARRAYAGG(JSON_OBJECT(\"email\",Email,\"code\",EmailConfirmationToken)) FROM Users WHERE Email LIKE \"%@example.test\";"' > "$e2e_evidence/confirmations.json"
if [[ "$e2e_scenario" == security ]]; then
  docker exec "$e2e_browser" node /review/security-e2e.cjs
  "${e2e_compose[@]}" logs --no-color auth-api finance-api web > "$e2e_evidence/services.log" 2>&1
  exit 0
fi
stage "$e2e_scenario"
[[ "$e2e_scenario" == archived-only ]] && exit 0
snapshot before
stage ledger
docker stop "$e2e_browser" > /dev/null
"${e2e_compose[@]}" stop web finance-api auth-api > "$e2e_evidence/restart.log" 2>&1
"${e2e_compose[@]}" restart mysql-test postgres-test >> "$e2e_evidence/restart.log" 2>&1
"${e2e_compose[@]}" up -d --wait mysql-test postgres-test >> "$e2e_evidence/restart.log" 2>&1
"${e2e_compose[@]}" start auth-api finance-api web >> "$e2e_evidence/restart.log" 2>&1
start_browser
stage persistence
snapshot after
stage ledger-after
"${e2e_compose[@]}" logs --no-color auth-api finance-api web > "$e2e_evidence/services.log" 2>&1
printf 'PASS reinicialização isolada dos cinco serviços e preservação do ambiente principal\n'
