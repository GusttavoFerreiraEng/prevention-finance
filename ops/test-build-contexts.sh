#!/usr/bin/env bash
set -euo pipefail
umask 077

# Exercise Docker's actual ignore semantics with synthetic files only. Never send
# the repository, a private environment file, or a real key to this build.
context_test_root=$(mktemp -d)
trap 'rm -rf -- "$context_test_root"' EXIT
context_test_failed=0
for context_test_service in apps/web services/auth-api services/finance-api; do
  context_test_name=${context_test_service//\//-}
  context_test_dir="$context_test_root/$context_test_name"
  mkdir -p "$context_test_dir/input/nested"
  if [[ -f "$context_test_service/.dockerignore" ]]; then
    cp "$context_test_service/.dockerignore" "$context_test_dir/input/.dockerignore"
  fi
  for context_test_file in .env .env.local .env.production nested/.env.local; do
    printf 'SYNTHETIC_BUILD_CONTEXT_SENTINEL=not-a-secret\n' > "$context_test_dir/input/$context_test_file"
  done
  printf 'positive control\n' > "$context_test_dir/input/public-control.txt"
  printf 'FROM scratch\nCOPY . /context/\n' > "$context_test_dir/Dockerfile"
  if ! docker build --network=none --progress=plain \
    --output "type=local,dest=$context_test_dir/output" \
    -f "$context_test_dir/Dockerfile" "$context_test_dir/input" \
    > "$context_test_dir/build.log" 2>&1; then
    echo "Falha ao verificar contexto sintético: $context_test_service" >&2
    # The entire build contains only fixtures created above.
    cat "$context_test_dir/build.log" >&2
    exit 1
  fi
  [[ -f "$context_test_dir/output/context/public-control.txt" ]] || {
    echo "Controle positivo ausente: $context_test_service" >&2
    exit 1
  }
  for context_test_file in .env .env.local .env.production nested/.env.local; do
    if [[ -e "$context_test_dir/output/context/$context_test_file" ]]; then
      echo "FAIL $context_test_service: $context_test_file entrou no contexto sintético" >&2
      context_test_failed=1
    fi
  done
done
[[ "$context_test_failed" == 0 ]] || exit 1
echo 'PASS Docker exclui arquivos .env privados, inclusive em subdiretórios, nos três contextos de build.'
