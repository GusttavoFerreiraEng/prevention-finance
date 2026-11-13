#!/usr/bin/env bash
set -euo pipefail
umask 077
production_env=${1:-.env.production}
[[ ! -e "$production_env" ]] || { echo 'Arquivo já existe; não foi sobrescrito.' >&2; exit 1; }
secret(){ openssl rand -hex 32; }
cat > "$production_env" <<ENV
APP_DOMAIN=configure_seu_dominio
PUBLIC_BASE_URL=https://configure_seu_dominio
GOOGLE_CLIENT_ID=configure_google_client_id
GOOGLE_CLIENT_SECRET=configure_google_client_secret
JWT_KEY=$(secret)
BFF_PROXY_KEY=$(secret)
MYSQL_ROOT_PASSWORD=$(secret)
MYSQL_MIGRATION_PASSWORD=$(secret)
MYSQL_APP_PASSWORD=$(secret)
POSTGRES_MIGRATION_PASSWORD=$(secret)
POSTGRES_APP_PASSWORD=$(secret)
ENV
chmod 600 "$production_env"
echo "Arquivo privado criado. Configure domínio e credenciais Google em $production_env. Não versione esse arquivo."
