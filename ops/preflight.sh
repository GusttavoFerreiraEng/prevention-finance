#!/usr/bin/env bash
set -euo pipefail
production_env=${1:-.env.production}
[[ -f "$production_env" ]] || { echo 'Gere .env.production com ops/generate-production-env.sh' >&2; exit 1; }
if grep -Eq 'configure_|replace_|example\.com' "$production_env"; then echo 'Configure domínio e credenciais reais antes do deploy.' >&2; exit 1; fi
for key in JWT_KEY BFF_PROXY_KEY MYSQL_ROOT_PASSWORD MYSQL_MIGRATION_PASSWORD MYSQL_APP_PASSWORD POSTGRES_MIGRATION_PASSWORD POSTGRES_APP_PASSWORD; do
  value=$(sed -n "s/^${key}=//p" "$production_env")
  [[ "$value" =~ ^[a-zA-Z0-9_-]{64,}$ ]] || { echo "Use o gerador de segredos para $key" >&2; exit 1; }
done
production_domain=$(sed -n 's/^APP_DOMAIN=//p' "$production_env")
production_origin=$(sed -n 's/^PUBLIC_BASE_URL=//p' "$production_env")
[[ "$production_domain" =~ ^[a-zA-Z0-9.-]+$ && "$production_origin" == "https://$production_domain" ]] || { echo 'PUBLIC_BASE_URL precisa corresponder ao domínio HTTPS, sem caminho.' >&2; exit 1; }
docker compose --env-file "$production_env" -f compose.production.yaml config --quiet
for script in ops/*.sh ops/init/*.sh; do bash -n "$script"; done
bash ops/test-scripts.sh
echo 'Configuração validada. Este comando não publica a aplicação.'
