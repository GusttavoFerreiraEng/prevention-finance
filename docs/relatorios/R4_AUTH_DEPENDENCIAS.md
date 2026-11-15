# R4 — Dependências da Auth API e GitHub Actions

Revalidação em 15/11/2026. Base do monorepo: `f41ac57`; base do submódulo:
`7586112`. Os resultados abaixo usam as alterações locais desta correção, ainda
sem novo commit, push ou deploy.

## Resultado

- Restore da API e dos testes aprovado com warnings tratados como erros, auditoria
  de todas as dependências e nível mínimo baixo.
- Build Release da API e do projeto de testes: **0 warnings e 0 erros**.
- **37 testes de autenticação aprovados, 0 falhas**.
- Ensaio operacional com backup/restauração: **aprovado, exit code 0**.
- Auditorias NuGet da API e dos testes, incluindo transitivas: **nenhuma
  vulnerabilidade conhecida apontada na consulta**.
- Os logs positivos de restore/build/testes/operação não contêm NU1102, NU1504,
  NU1608 ou MissingMethodException.

SDK utilizado no Docker: **10.0.404**, projetos `net10.0`, MySQL de testes **8.4**.
Não foram instaladas ferramentas no host. Os serviços e bancos em uso foram
preservados; o ensaio operacional criou e removeu apenas seus projetos descartáveis.

## Causa raiz e evidências

O [run 43687013428](https://github.com/GusttavoFerreiraEng/prevention-finance/actions/runs/43687013428)
do commit `f41ac57` confirma:

| Job | Resultado remoto observado | Evidência relevante |
| --- | --- | --- |
| web | Aprovado | Testes/build/auditoria do frontend passaram |
| auth | Falhou | 12 testes aprovados, 25 falhas; NU1504 e NU1608 |
| finance | Aprovado | Testes PostgreSQL e auditoria Go passaram |
| configuration | Aprovado | Configuração e scripts passaram |
| operations | Falhou, exit 139 | MissingMethodException durante a migração |

A integração substituiu a combinação anteriormente registrada no commit
`5dae87a` por Pomelo 9.0.0 junto com EF Core 10.0.15. O restore emitia NU1608:
Pomelo 9 exige EF Relational entre 9.0.0 e 9.0.999. Compilar com essa advertência
não garante compatibilidade binária. Na migração, o provedor tentou chamar:

```text
System.MissingMethodException:
Microsoft.EntityFrameworkCore.Diagnostics.AbstractionsStrings.ArgumentIsEmpty(System.Object)
```

Também havia duas referências diretas ao MySqlConnector, 2.6.2 e 2.6.1, gerando
NU1504. Na entrada desta investigação, essa duplicidade já tinha sido removida
localmente e o health check já estava alinhado ao EF 10; esses ajustes foram mantidos.

A tentativa local posterior pedia **Pomelo.EntityFrameworkCore.MySql 10.0.14**.
Reproduzi o restore em um contêiner SDK limpo: **NU1102**, com 9.0.0 como versão
mais próxima encontrada no NuGet. A versão 10.0.14 existe sob **outro ID de pacote**:
Microting.EntityFrameworkCore.MySql.

## Versões verificadas e decisão

| Componente | Revisão que falhou / tentativa local | Configuração final |
| --- | --- | --- |
| Target framework | net10.0 | net10.0, mantido |
| EF Core, Relational, Design e Tools | 10.0.15 | 10.0.15, mantidos |
| EF InMemory dos testes | 10.0.15 | 10.0.15, mantido |
| Provedor MySQL | Pomelo 9.0.0; depois Pomelo 10.0.14 inexistente | Microting.EntityFrameworkCore.MySql 10.0.14 |
| MySqlConnector | 2.6.2 e 2.6.1 duplicados na revisão publicada | Uma referência, 2.6.2 |
| HealthChecks.EntityFrameworkCore | 9.0.0 na revisão publicada | 10.0.15 |
| OIDC/JWT Bearer | 10.0.15 | 10.0.15, mantidos |

As versões e restrições foram consultadas nos metadados oficiais do NuGet e
confirmadas no restore:

- [Pomelo 9.0.0](https://www.nuget.org/packages/Pomelo.EntityFrameworkCore.MySql/9.0.0):
  EF Relational 9.0.0–9.0.999; inadequado para o EF 10 deste projeto.
- [Microting 10.0.14](https://www.nuget.org/packages/Microting.EntityFrameworkCore.MySql/10.0.14):
  versão estável, target net10.0, EF Relational 10.0.14–10.0.999 e
  MySqlConnector >= 2.6.2. A combinação com EF 10.0.15 atende a essas restrições.
- [MySql.EntityFrameworkCore 10.0.12](https://www.nuget.org/packages/MySql.EntityFrameworkCore/10.0.12):
  alternativa Oracle publicada com suporte a EF 10 e dependência de MySql.Data
  >= 26.10.0. Não foi adotada porque trocaria o driver e exigiria revisar APIs,
  anotações de migração e o tratamento de MySqlConnector.MySqlException já existente.
- [MySqlConnector 2.6.2](https://www.nuget.org/packages/MySqlConnector/2.6.2)
  e [EF Core 10.0.15](https://www.nuget.org/packages/Microsoft.EntityFrameworkCore/10.0.15)
  estão publicados; não foram usados feeds nightly ou pacotes preview.

Microting conserva a API UseMySql e as extensões usadas pelas migrações atuais.
A decisão segue [001-ef-core-10-mysql.md](../decisoes/001-ef-core-10-mysql.md).
Não houve downgrade de EF, migração nova, alteração de tabelas ou de lógica de autenticação.

## Alterações aplicadas

- [ApiAutenticacao.csproj](../../services/auth-api/ApiAutenticacao.csproj):
  provedor compatível, referência única ao driver e health check alinhado.
  NU1504 e NU1608 foram adicionados a WarningsAsErrors, preservando o valor
  existente dessa propriedade. Não foi adicionado NoWarn nem reduzida a auditoria.
- [AccessCompatibilityTests.cs](../../services/auth-api/ApiAutenticacao.Tests/AccessCompatibilityTests.cs):
  quatro asserções sobre flags de cookie passaram de True/False com Any para
  Contains/DoesNotContain, eliminando xUnit2012. As exigências sobre HttpOnly,
  SameSite, Domain e Secure continuam iguais; nenhum teste foi removido.
- Este relatório, [SUAS_ETAPAS.md](../../SUAS_ETAPAS.md),
  [MVP_1_0.md](../../MVP_1_0.md) e [MVP_STATUS.md](../../MVP_STATUS.md):
  evidências e sequência de publicação atualizadas.

A lógica de Google OIDC, JWT, refresh, revogação, validação interna para Go, cookies,
contas e migrações permanece igual. Os 37 testes exercitam esses contratos, inclusive
state/nonce/PKCE, vínculo com ID/hash preservados, senha local em Hybrid, GoogleOnly,
refresh concorrente e revogação. O ensaio de restauração confirmou identidade Google,
ID interno e saldo exato de **R$ 124,45**, sem órfãos financeiros ou de sessões.

## Comandos e resultados reais

Comandos executados na raiz do monorepo:

```sh
docker compose -p ci-auth -f compose.test.yaml --profile test run --build --rm auth-tests

VERIFY_BACKUP=1 bash ops/permissions-check.sh

docker compose --env-file .env.production.example -f compose.production.yaml config --quiet

for script in ops/*.sh ops/init/*.sh; do bash -n "$script" || exit; done
bash ops/test-scripts.sh
```

Todos terminaram com **exit code 0**. A suíte auth foi repetida após o ajuste das
asserções; o resultado final foi 37/37 sem warnings de compilação.

O restore, build estrito e inventário foram executados sequencialmente no mesmo
contêiner `auth-tests`, com os comandos internos abaixo. O mesmo contêiner é
necessário para conservar os assets restaurados para o build --no-restore:

```sh
docker compose -p ci-auth -f compose.test.yaml --profile test run --rm --no-deps auth-tests bash -c 'set -e
dotnet --version
dotnet restore ApiAutenticacao.Tests/ApiAutenticacao.Tests.csproj --force-evaluate --no-http-cache -p:TreatWarningsAsErrors=true -p:NuGetAuditMode=all -p:NuGetAuditLevel=low
dotnet build ApiAutenticacao.Tests/ApiAutenticacao.Tests.csproj --configuration Release --no-restore -warnaserror
dotnet package list --project ApiAutenticacao.csproj --no-restore --include-transitive --format json
dotnet package list --project ApiAutenticacao.Tests/ApiAutenticacao.Tests.csproj --no-restore --include-transitive --format json
dotnet package list --project ApiAutenticacao.csproj --no-restore --include-transitive --vulnerable --format json
dotnet package list --project ApiAutenticacao.Tests/ApiAutenticacao.Tests.csproj --no-restore --include-transitive --vulnerable --format json
dotnet package list --project ApiAutenticacao.csproj --no-restore --include-transitive --outdated --highest-patch --format json
dotnet package list --project ApiAutenticacao.Tests/ApiAutenticacao.Tests.csproj --no-restore --include-transitive --outdated --highest-patch --format json'
```

Na execução, os JSONs e logs foram guardados no diretório local ignorado
.local-backups/ci-auth-dependencies; o conteúdo de pacotes está consolidado abaixo.
Não há senhas, tokens ou cookies neste relatório.

O ensaio operacional passou nas quatro verificações: migrações administrativas e
aplicações sem DDL, inicialização Production/GoogleOnly sem SMTP, identidade/ID/saldo
restaurados e restauração dos dois bancos sem alterar dados ativos.

## Configuração dos cinco jobs e limite do resultado

O [workflow](../../.github/workflows/ci.yml) foi revisado e permaneceu inalterado:

- web: npm ci, TypeScript, testes, build e auditoria no nível moderado.
- auth: 37 testes com MySQL descartável e restore com auditoria NuGet de transitivas
  no nível baixo, tratando warnings como erros.
- finance: testes com PostgreSQL descartável e govulncheck.
- configuration: composição de produção, sintaxe shell e testes dos scripts.
- operations: ensaio de permissões, migrações e backup/restauração.

A Auth API é pública e o checkout com submódulo funcionou no run inspecionado.
O commit corrigido da API precisa ser publicado antes do commit do monorepo que
apontará para ele. Nenhum run remoto foi disparado pelo agente e o run antigo
continua com falhas; é necessário conferir os cinco jobs na nova revisão publicada.

## Pendências e manutenção

Não restou erro de restore, incompatibilidade do provedor ou falha operacional
reproduzida com a combinação final. O aceite com Google real e no domínio final
continua manual; testes controlados não substituem esse aceite.

A consulta de patches estáveis encontrou as atualizações abaixo. Elas não foram
aplicadas: não são necessárias para corrigir a incompatibilidade, e a auditoria
atual não apontou vulnerabilidades nesses grafos. Uma atualização posterior deve
repetir restore/build/testes. Números de versão de bibliotecas independentes não
precisam ser todos 10; o alinhamento relevante aqui é o da família EF/provedor.

| Pacote | Resolvida | Patch estável consultado | Projeto |
| --- | --- | --- | --- |
| Asp.Versioning.Http | 10.0.0 | 10.0.1 | API, Testes |
| Asp.Versioning.Mvc | 10.0.0 | 10.0.1 | API, Testes |
| Microsoft.Bcl.Cryptography | 10.0.2 | 10.0.15 | API, Testes |
| Microsoft.CodeCoverage | 17.14.1 | 17.14.2 | Testes |
| Microsoft.Extensions.ApiDescription.Server | 6.0.5 | 6.0.36 | API, Testes |
| Microsoft.NET.Test.Sdk | 17.14.1 | 17.14.2 | Testes |
| Microsoft.TestPlatform.ObjectModel | 17.14.1 | 17.14.2 | Testes |
| Microsoft.TestPlatform.TestHost | 17.14.1 | 17.14.2 | Testes |
| Newtonsoft.Json | 13.0.3 | 13.0.4 | Testes |
| System.Composition | 9.0.0 | 9.0.23 | API |
| System.Composition.AttributedModel | 9.0.0 | 9.0.23 | API |
| System.Composition.Convention | 9.0.0 | 9.0.23 | API |
| System.Composition.Hosting | 9.0.0 | 9.0.23 | API |
| System.Composition.Runtime | 9.0.0 | 9.0.23 | API |
| System.Composition.TypedParts | 9.0.0 | 9.0.23 | API |
| xunit.runner.visualstudio | 3.1.4 | 3.1.5 | Testes |

## Publicação manual: primeiro a API, depois o monorepo

As branches inspecionadas são main. Antes de publicar, conferir alterações e
remotos; se o remoto tiver avançado, revisar a divergência sem force push.

```sh
cd /workspaces/prevention-finance
git -C services/auth-api fetch origin
git -C services/auth-api status --short --branch
git -C services/auth-api log --oneline --left-right HEAD...origin/main
git -C services/auth-api diff --check
git -C services/auth-api diff -- ApiAutenticacao.csproj ApiAutenticacao.Tests/AccessCompatibilityTests.cs

git -C services/auth-api add ApiAutenticacao.csproj ApiAutenticacao.Tests/AccessCompatibilityTests.cs
git -C services/auth-api diff --cached --check
git -C services/auth-api diff --cached --stat
git -C services/auth-api commit -m "fix: align MySQL provider with EF Core 10"
git -C services/auth-api push origin main
```

Somente depois do push bem-sucedido da API:

```sh
git fetch origin
git status --short --branch
git log --oneline --left-right HEAD...origin/main
bash ops/check-release-tree.sh --worktree
git add services/auth-api SUAS_ETAPAS.md MVP_1_0.md MVP_STATUS.md docs/relatorios/R4_AUTH_DEPENDENCIAS.md
git diff --cached --check
git diff --cached --submodule=short
git commit -m "fix: update auth submodule after CI dependency validation"
bash ops/check-release-tree.sh --require-clean
git push origin main
```

Se a branch exigir PR, usar o fluxo de branch/PR dos dois repositórios, mantendo a
mesma ordem. Confirmar os cinco jobs verdes no novo SHA do monorepo e que ele usa
o novo SHA da API. Esses comandos são instruções para o responsável; não foram executados.

## Inventário completo resolvido

**API:** 18 pacotes diretos + 38 transitivos. **Testes:** 7 diretos + 80 transitivos.
São **106 IDs distintos** considerando os dois projetos. A origem consultada foi
https://api.nuget.org/v3/index.json. Não há Pomelo.EntityFrameworkCore.MySql no grafo
final nem duas versões de MySqlConnector. A classificação abaixo vem do comando
[dotnet package list](https://learn.microsoft.com/en-us/dotnet/core/tools/dotnet-package-list).

| Pacote | API | Testes |
| --- | --- | --- |
| Asp.Versioning.Abstractions | 10.0.0 (transitiva) | 10.0.0 (transitiva) |
| Asp.Versioning.Http | 10.0.0 (transitiva) | 10.0.0 (transitiva) |
| Asp.Versioning.Mvc | 10.0.0 (direta) | 10.0.0 (transitiva) |
| BCrypt.Net-Next | 4.2.0 (direta) | 4.2.0 (transitiva) |
| BouncyCastle.Cryptography | 2.6.2 (transitiva) | 2.6.2 (transitiva) |
| Castle.Core | — | 5.1.1 (transitiva) |
| coverlet.collector | — | 6.0.4 (direta) |
| FluentValidation | 12.1.1 (direta) | 12.1.1 (transitiva) |
| FluentValidation.DependencyInjectionExtensions | 12.1.1 (direta) | 12.1.1 (transitiva) |
| Humanizer.Core | 2.14.1 (transitiva) | — |
| MailKit | 4.17.0 (direta) | 4.17.0 (transitiva) |
| Microsoft.AspNetCore.Authentication.JwtBearer | 10.0.15 (direta) | 10.0.15 (transitiva) |
| Microsoft.AspNetCore.Authentication.OpenIdConnect | 10.0.15 (direta) | 10.0.15 (transitiva) |
| Microsoft.AspNetCore.Mvc.Testing | — | 10.0.15 (direta) |
| Microsoft.AspNetCore.TestHost | — | 10.0.15 (transitiva) |
| Microsoft.Bcl.Cryptography | 10.0.2 (transitiva) | 10.0.2 (transitiva) |
| Microsoft.Build.Framework | 18.0.2 (transitiva) | — |
| Microsoft.CodeAnalysis.Analyzers | 3.11.0 (transitiva) | — |
| Microsoft.CodeAnalysis.Common | 5.0.0 (transitiva) | — |
| Microsoft.CodeAnalysis.CSharp | 5.0.0 (transitiva) | — |
| Microsoft.CodeAnalysis.CSharp.Workspaces | 5.0.0 (transitiva) | — |
| Microsoft.CodeAnalysis.Workspaces.Common | 5.0.0 (transitiva) | — |
| Microsoft.CodeAnalysis.Workspaces.MSBuild | 5.0.0 (transitiva) | — |
| Microsoft.CodeCoverage | — | 17.14.1 (transitiva) |
| Microsoft.EntityFrameworkCore | 10.0.15 (direta) | 10.0.15 (transitiva) |
| Microsoft.EntityFrameworkCore.Abstractions | 10.0.15 (transitiva) | 10.0.15 (transitiva) |
| Microsoft.EntityFrameworkCore.Analyzers | 10.0.15 (transitiva) | 10.0.15 (transitiva) |
| Microsoft.EntityFrameworkCore.Design | 10.0.15 (direta) | — |
| Microsoft.EntityFrameworkCore.InMemory | — | 10.0.15 (direta) |
| Microsoft.EntityFrameworkCore.Relational | 10.0.15 (direta) | 10.0.15 (transitiva) |
| Microsoft.EntityFrameworkCore.Tools | 10.0.15 (direta) | — |
| Microsoft.Extensions.ApiDescription.Server | 6.0.5 (transitiva) | 6.0.5 (transitiva) |
| Microsoft.Extensions.Caching.Abstractions | — | 10.0.15 (transitiva) |
| Microsoft.Extensions.Caching.Memory | — | 10.0.15 (transitiva) |
| Microsoft.Extensions.Configuration | — | 10.0.15 (transitiva) |
| Microsoft.Extensions.Configuration.Abstractions | — | 10.0.15 (transitiva) |
| Microsoft.Extensions.Configuration.Binder | — | 10.0.15 (transitiva) |
| Microsoft.Extensions.Configuration.CommandLine | — | 10.0.15 (transitiva) |
| Microsoft.Extensions.Configuration.EnvironmentVariables | — | 10.0.15 (transitiva) |
| Microsoft.Extensions.Configuration.FileExtensions | — | 10.0.15 (transitiva) |
| Microsoft.Extensions.Configuration.Json | — | 10.0.15 (transitiva) |
| Microsoft.Extensions.Configuration.UserSecrets | — | 10.0.15 (transitiva) |
| Microsoft.Extensions.DependencyInjection | — | 10.0.15 (transitiva) |
| Microsoft.Extensions.DependencyInjection.Abstractions | — | 10.0.15 (transitiva) |
| Microsoft.Extensions.DependencyModel | 10.0.15 (transitiva) | 10.0.15 (transitiva) |
| Microsoft.Extensions.Diagnostics | — | 10.0.15 (transitiva) |
| Microsoft.Extensions.Diagnostics.Abstractions | — | 10.0.15 (transitiva) |
| Microsoft.Extensions.Diagnostics.HealthChecks | — | 10.0.15 (transitiva) |
| Microsoft.Extensions.Diagnostics.HealthChecks.Abstractions | — | 10.0.15 (transitiva) |
| Microsoft.Extensions.Diagnostics.HealthChecks.EntityFrameworkCore | 10.0.15 (direta) | 10.0.15 (transitiva) |
| Microsoft.Extensions.FileProviders.Abstractions | — | 10.0.15 (transitiva) |
| Microsoft.Extensions.FileProviders.Physical | — | 10.0.15 (transitiva) |
| Microsoft.Extensions.FileSystemGlobbing | — | 10.0.15 (transitiva) |
| Microsoft.Extensions.Hosting | — | 10.0.15 (transitiva) |
| Microsoft.Extensions.Hosting.Abstractions | — | 10.0.15 (transitiva) |
| Microsoft.Extensions.Logging | — | 10.0.15 (transitiva) |
| Microsoft.Extensions.Logging.Abstractions | — | 10.0.15 (transitiva) |
| Microsoft.Extensions.Logging.Configuration | — | 10.0.15 (transitiva) |
| Microsoft.Extensions.Logging.Console | — | 10.0.15 (transitiva) |
| Microsoft.Extensions.Logging.Debug | — | 10.0.15 (transitiva) |
| Microsoft.Extensions.Logging.EventLog | — | 10.0.15 (transitiva) |
| Microsoft.Extensions.Logging.EventSource | — | 10.0.15 (transitiva) |
| Microsoft.Extensions.Options | — | 10.0.15 (transitiva) |
| Microsoft.Extensions.Options.ConfigurationExtensions | — | 10.0.15 (transitiva) |
| Microsoft.Extensions.Primitives | — | 10.0.15 (transitiva) |
| Microsoft.IdentityModel.Abstractions | 8.19.2 (transitiva) | 8.19.2 (transitiva) |
| Microsoft.IdentityModel.JsonWebTokens | 8.19.2 (transitiva) | 8.19.2 (transitiva) |
| Microsoft.IdentityModel.Logging | 8.19.2 (transitiva) | 8.19.2 (transitiva) |
| Microsoft.IdentityModel.Protocols | 8.19.2 (transitiva) | 8.19.2 (transitiva) |
| Microsoft.IdentityModel.Protocols.OpenIdConnect | 8.19.2 (transitiva) | 8.19.2 (transitiva) |
| Microsoft.IdentityModel.Tokens | 8.19.2 (transitiva) | 8.19.2 (transitiva) |
| Microsoft.NET.Test.Sdk | — | 17.14.1 (direta) |
| Microsoft.OpenApi | 1.2.3 (transitiva) | 1.2.3 (transitiva) |
| Microsoft.TestPlatform.ObjectModel | — | 17.14.1 (transitiva) |
| Microsoft.TestPlatform.TestHost | — | 17.14.1 (transitiva) |
| Microsoft.VisualStudio.SolutionPersistence | 1.0.52 (transitiva) | — |
| Microting.EntityFrameworkCore.MySql | 10.0.14 (direta) | 10.0.14 (transitiva) |
| MimeKit | 4.17.0 (direta) | 4.17.0 (transitiva) |
| Mono.TextTemplating | 3.0.0 (transitiva) | — |
| Moq | — | 4.20.72 (direta) |
| MySqlConnector | 2.6.2 (direta) | 2.6.2 (transitiva) |
| Newtonsoft.Json | 13.0.4 (transitiva) | 13.0.3 (transitiva) |
| SharpGrip.FluentValidation.AutoValidation.Mvc | 2.0.0 (direta) | 2.0.0 (transitiva) |
| SharpGrip.FluentValidation.AutoValidation.Shared | 2.0.0 (transitiva) | 2.0.0 (transitiva) |
| Swashbuckle.AspNetCore | 6.5.0 (direta) | 6.5.0 (transitiva) |
| Swashbuckle.AspNetCore.Swagger | 6.5.0 (transitiva) | 6.5.0 (transitiva) |
| Swashbuckle.AspNetCore.SwaggerGen | 6.5.0 (transitiva) | 6.5.0 (transitiva) |
| Swashbuckle.AspNetCore.SwaggerUI | 6.5.0 (transitiva) | 6.5.0 (transitiva) |
| System.CodeDom | 6.0.0 (transitiva) | — |
| System.Composition | 9.0.0 (transitiva) | — |
| System.Composition.AttributedModel | 9.0.0 (transitiva) | — |
| System.Composition.Convention | 9.0.0 (transitiva) | — |
| System.Composition.Hosting | 9.0.0 (transitiva) | — |
| System.Composition.Runtime | 9.0.0 (transitiva) | — |
| System.Composition.TypedParts | 9.0.0 (transitiva) | — |
| System.Diagnostics.EventLog | — | 10.0.15 (transitiva) |
| System.IdentityModel.Tokens.Jwt | 8.19.2 (transitiva) | 8.19.2 (transitiva) |
| System.Security.Cryptography.Pkcs | 10.0.15 (direta) | 10.0.15 (transitiva) |
| xunit | — | 2.9.3 (direta) |
| xunit.abstractions | — | 2.0.3 (transitiva) |
| xunit.analyzers | — | 1.18.0 (transitiva) |
| xunit.assert | — | 2.9.3 (transitiva) |
| xunit.core | — | 2.9.3 (transitiva) |
| xunit.extensibility.core | — | 2.9.3 (transitiva) |
| xunit.extensibility.execution | — | 2.9.3 (transitiva) |
| xunit.runner.visualstudio | — | 3.1.4 (direta) |

