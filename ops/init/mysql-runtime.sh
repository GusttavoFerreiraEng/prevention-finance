# Sourced pelo entrypoint oficial do MySQL somente em volume vazio.
[[ "$MYSQL_DATABASE" =~ ^[a-zA-Z][a-zA-Z0-9_]{0,62}$ ]] || { echo 'Nome de banco inválido' >&2; exit 1; }
[[ "$MYSQL_APP_PASSWORD" =~ ^[a-zA-Z0-9_-]{24,}$ ]] || { echo 'Use senha gerada com ops/generate-production-env.sh' >&2; exit 1; }
docker_process_sql <<EOSQL
CREATE USER IF NOT EXISTS 'auth_app'@'%' IDENTIFIED BY '${MYSQL_APP_PASSWORD}';
GRANT SELECT, INSERT, UPDATE, DELETE ON \`${MYSQL_DATABASE}\`.* TO 'auth_app'@'%';
EOSQL
