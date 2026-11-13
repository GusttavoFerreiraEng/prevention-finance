#!/usr/bin/env bash
set -euo pipefail
[[ "$POSTGRES_DB" =~ ^[a-zA-Z][a-zA-Z0-9_]{0,62}$ ]] || { echo 'Nome de banco inválido' >&2; exit 1; }
[[ "$POSTGRES_APP_PASSWORD" =~ ^[a-zA-Z0-9_-]{24,}$ ]] || { echo 'Use senha gerada com ops/generate-production-env.sh' >&2; exit 1; }
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<EOSQL
CREATE USER finance_app WITH PASSWORD '${POSTGRES_APP_PASSWORD}' NOSUPERUSER NOCREATEDB NOCREATEROLE;
GRANT CONNECT ON DATABASE "${POSTGRES_DB}" TO finance_app;
GRANT USAGE ON SCHEMA public TO finance_app;
ALTER DEFAULT PRIVILEGES FOR ROLE "${POSTGRES_USER}" IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO finance_app;
ALTER DEFAULT PRIVILEGES FOR ROLE "${POSTGRES_USER}" IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO finance_app;
EOSQL
