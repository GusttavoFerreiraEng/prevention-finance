# Preparação de release — revisão e publicação manual

Revisão local em **16/11/2026**. Este documento é o inventário técnico e o roteiro
manual de commits. **Os comandos de commit/push abaixo não foram executados.**
Não inclui deploy, tag, limpeza Docker, nova homologação Google ou teste no celular.

## Resultado da revisão

- Monorepo `main`, base `51d757b`; Auth `main`, HEAD/ponteiro `e792c8b`.
- Submódulo inicializado, sem conflito ou divergência entre HEAD e ponteiro atual;
  há modificações internas que exigem novo commit antes de atualizar esse ponteiro.
- Nenhum arquivo estava staged no início desta preparação. Não foi feito fetch,
  portanto a atualização das referências remotas deve ser conferida manualmente.
- Auditorias/homologações locais concluídas; rotação JWT concluída. Google homologado
  conforme confirmação do proprietário. As evidências não foram executadas novamente.
- CI anterior aprovado; CI do próximo SHA **ainda não executado**.

## Arquivos que permanecem

| Grupo | Decisão |
|---|---|
| `.devcontainer/`, `.agents/skills/`, `skills-lock.json` | Preservados: ambiente e instruções de desenvolvimento |
| Composes, Dockerfiles e scripts em `ops/` | Preservados: desenvolvimento, produção planejada, testes, backup/restauração |
| `docker-compose.yml` | Preservado: wrapper que inclui `compose.yaml`; não é uma segunda composição divergente |
| Novos E2E/scripts/testes | Publicar fontes dos testes; evidências privadas ficam excluídas |
| Relatórios e decisões em `docs/` | Preservados: evidências, contexto e decisões técnicas |
| README, mapa/estado, changelog, design e contratos | Referências atuais com papéis distintos; não apagar histórico de homologação |

## Históricos que precisam de revisão, sem exclusão automática

Há três fontes antigas em [.backup-autorizacao-20261110-192504](.backup-autorizacao-20261110-192504/)
e uma em [auth-patch](auth-patch/). Elas **já estão versionadas**, diferem das
implementações atuais e não têm referências nos composes, Dockerfiles, scripts ou
fontes de execução pesquisados. São registros históricos, não cópias idênticas.
Foram mantidas: eventual remoção é uma limpeza separada, não bloqueia esta release.
Não copiar essas implementações antigas sobre as atuais.

As exclusões anteriores do diagnóstico inicial de arquitetura e do relatório antigo
do redesign já foram autorizadas e estão no diff. As referências a eles foram
removidas; informações úteis permanecem em [DESIGN.md](DESIGN.md),
[MVP_STATUS.md](MVP_STATUS.md) e nos relatórios.

## Proteção de arquivos privados

- O ignore raiz e o da Auth passaram a cobrir `.env*`, inclusive `.env.staging` e
  arquivos em subdiretórios, com exceção explícita para modelos `.env*.example`.
- `.local-backups/` e `.ops-backups/` permanecem ignorados; não adicionar com `-f`.
- Os três contextos Docker são as pastas dos serviços, não a raiz. Seus ignores
  excluem arquivos `.env*`; a regressão existente de contexto está preservada.
- A chave rotacionada e o backup privado não estão versionados nem neste roteiro.
- Verificação pontual do conjunto publicável: padrões de chave privada, credencial
  de provedor e JWT literal não encontrados. Isto não é certificação de ausência de
  qualquer segredo; revisar o diff/índice antes de confirmar cada commit.
- Modelos de ambiente podem conter placeholders; senhas sintéticas das suítes são
  fixtures locais. Não preencher exemplos com valores ativos.

## Alterações prontas para revisão dos commits

| Commit lógico | Conteúdo |
|---|---|
| 1 — Auth API | SEC-01/06/07/08/09, regressões, compatibilidade e ignores privados |
| 2 — Ponteiro | Somente o novo gitlink `services/auth-api`, após publicar o commit Auth |
| 3 — Monorepo | FIN-01/02/03, SEC-02/03, E2E, retenção segura dos recursos de auditoria, feedback compatível, metadados 1.0.0 e documentação final |

Os três commits propostos não incluem `.env`, backups, cookies ou logs. Publicar
os dois commits do monorepo juntos evita escolher o CI da atualização intermediária
do ponteiro como aceite da revisão final.

## Comandos manuais exatos

Executar da raiz do projeto, após revisar o conteúdo. Se houver alterações novas,
conflito, proteção de branch ou divergência remota, parar e adaptar para branch/PR;
não usar force push, merge ou rebase automaticamente.

### 1. Conferir referências remotas e a árvore

```sh
git status --short
git -C services/auth-api status --short
git branch --show-current
git -C services/auth-api branch --show-current
git fetch origin
git -C services/auth-api fetch origin
git merge-base --is-ancestor origin/main HEAD
git -C services/auth-api merge-base --is-ancestor origin/main HEAD
bash ops/check-release-tree.sh --worktree
```

Os dois testes de ancestralidade precisam retornar zero. Esta sequência assume
`main` em ambos, como encontrado localmente. Não executar os próximos blocos se o
estado remoto exigir conciliação.

### 2. Revisar e publicar primeiro ApiAutenticacao

```sh
git -C services/auth-api add -- \
  .gitignore .dockerignore \
  Authentication/GoogleAccountService.cs Controllers/AuthController.cs Program.cs \
  Services/AuthServices.cs Services/SessionService.cs \
  ApiAutenticacao.Tests/AccessCompatibilityTests.cs \
  ApiAutenticacao.Tests/AuthIntegrationTests.cs \
  ApiAutenticacao.Tests/SecurityAuditTests.cs \
  ApiAutenticacao.Tests/FinalSecurityAuditTests.cs
git -C services/auth-api diff --cached --check
git -C services/auth-api diff --cached --stat
git -C services/auth-api diff --cached
git -C services/auth-api commit -m "fix: harden authentication and key rotation regressions"
git -C services/auth-api push origin main
git -C services/auth-api rev-parse HEAD
```

Anotar esse SHA no aceite da release. O push precisa terminar com sucesso antes
de registrar o novo ponteiro no monorepo.

### 3. Registrar o ponteiro

```sh
git add -- services/auth-api
git diff --cached --submodule=short
git diff --cached --check
git commit -m "chore: update auth submodule after security validation"
```

Antes do commit, o índice deve conter somente o gitlink.

### 4. Registrar o restante do Prevention Finance

```sh
git add -- \
  .gitignore README.md CHANGELOG.md DESIGN.md MVP_1_0.md MVP_STATUS.md \
  PENDENCIAS_MVP_1_0.md OPS.md SUAS_ETAPAS.md UX-CONTRACT.md \
  ARQUITETURA.md apps/web/REDESIGN.md \
  apps/web/.dockerignore apps/web/src/components/auth-form.tsx \
  apps/web/src/components/finance-forms.tsx \
  apps/web/package.json apps/web/package-lock.json \
  apps/web/public/openapi-finance.yaml premium-ui.json compose.e2e.yaml \
  services/finance-api/.dockerignore \
  services/finance-api/cmd/api/main.go \
  services/finance-api/cmd/api/swagger.go \
  services/finance-api/cmd/api/transactions.go \
  services/finance-api/cmd/api/transfers.go \
  services/finance-api/cmd/api/integration_test.go \
  services/finance-api/cmd/api/security_audit_test.go \
  services/finance-api/internal/auth/security_audit_test.go \
  ops/financial-e2e.cjs ops/security-e2e.cjs ops/test-financial-e2e.sh \
  ops/test-build-contexts.sh ops/test-scripts.sh \
  ops/permissions-check.sh ops/restore-check.sh \
  docs/relatorios/HOMOLOGACAO_FINANCEIRA_1_0.md \
  docs/relatorios/REVISAO_AUTENTICACAO_V1.md \
  docs/relatorios/SECURITY_AUDIT_V1.md
git diff --cached --check
git diff --cached --stat
git diff --cached
git commit -m "fix: finalize financial and security validation for 1.0"
bash ops/check-release-tree.sh --require-clean
git submodule status
git rev-parse HEAD
git push origin main
```

Os dois caminhos removidos são incluídos para registrar as exclusões já aprovadas.
Se arquivos tiverem sido registrados antes, ajustar a lista; não inventar arquivos
ou recriar documentos removidos para satisfazer o comando.

### 5. Conferir CI da revisão final publicada

Na página [Actions](https://github.com/GusttavoFerreiraEng/prevention-finance/actions),
abrir o run **MVP checks** do SHA retornado acima. Conferir:

| Job | Critério |
|---|---|
| `web` | Instalação limpa, TypeScript, 19 testes, build e auditoria no nível definido |
| `auth` | Suíte C#/MySQL e restore/auditoria NuGet estritos |
| `finance` | Suíte Go/PostgreSQL e govulncheck |
| `configuration` | Compose de produção, sintaxe e regressões de scripts/contextos |
| `operations` | Migração, privilégios, backup e restauração isolados |

Confirmar que o checkout usa o novo SHA da Auth. O token de checkout deve permitir
ler o submódulo caso seja privado; usar o segredo já previsto `SUBMODULES_TOKEN`,
sem expor seu valor. O workflow tem `contents: read`, cinco jobs e não faz deploy.
O E2E de navegador adicional continua melhoria opcional, não sexto job obrigatório.

Não usar como aceite o run antigo
[43716980303](https://github.com/GusttavoFerreiraEng/prevention-finance/actions/runs/43716980303),
em `51d757b`: ele permanece como evidência histórica da R4.

## Versões e pendências reais

### Verificações executadas nesta preparação

- Verificador `--worktree`: aprovado, incluindo estrutura, sintaxe e proteção privada.
- Diff/check do monorepo e da Auth: sem erros de whitespace; índice permaneceu vazio.
- Regras de ignore: ambientes privados da raiz/subpastas/Auth excluídos; modelos
  de ambiente continuam publicáveis. Os três Docker ignores já excluem `.env*`.
- Links locais dos documentos atualizados: 130 conferidos, nenhum ausente na checagem.
- Blocos shell deste roteiro: sintaxe aprovada, sem executar commit/push.
- Manifestos dos comandos: cobrem **39 caminhos alterados no monorepo e 11 na Auth**,
  inclusive arquivos novos e exclusões anteriores; nenhum caminho alterado omitido.
- JSON de pacote/lock e versões OpenAPI: `1.0.0` consistente; comparação com HEAD
  confirma que dependências/lock só mudaram nos campos de versão da aplicação.
- Comparação privada em memória: **248 arquivos publicáveis**, nenhum valor ativo
  das chaves/credenciais selecionadas do ambiente encontrado. Não imprime valores
  ou fingerprints. Checagem pontual, sem substituir a auditoria existente.
- Não executar novamente 17/64/39/19, homologação Google, celular, Docker builds
  ou ensaio operacional nesta etapa; os resultados anteriores permanecem válidos
  nos limites dos respectivos relatórios. CI novo aguarda revisão publicada.

### Ações restantes

1. Revisar/aprovar o diff e executar manualmente a sequência Auth → ponteiro → monorepo.
2. Conferir os cinco jobs no novo SHA e registrar o par de revisões publicado.
3. Revisar os quatro metadados alinhados em `1.0.0`, listados em
   [MVP_1_0.md](MVP_1_0.md); pacote/lock e OpenAPI estático/Go concordam. A alteração
   é somente de identificação, sem trocar dependências ou o contrato `/api/v1`.
4. Autorizar separadamente eventual tag `1.0.0`. Nenhuma tag está criada por este trabalho.

Google e rotação estão concluídos. Celular está fora desta tarefa. Os procedimentos
futuros de hospedagem, TLS e operação permanecem em [DEPLOY.md](DEPLOY.md) e
[OPS.md](OPS.md), sem bloquear a revisão do código no GitHub.
