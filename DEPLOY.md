# Publicação manual — Prevention Finance

## Estado da entrega

A implementação das sete sprints e as verificações locais estão registradas em
[MVP_STATUS.md](MVP_STATUS.md). Este documento não significa que houve publicação.
O responsável realiza o deploy e configura as contas externas.
Seu roteiro de execução está em [SUAS_ETAPAS.md](SUAS_ETAPAS.md).

Antes de liberar para usuários, conferir a homologação de acesso, o cliente Google
do domínio final, HTTPS e o CI da revisão publicada. O Google local já está habilitado;
o mapa de fechamento está em [MVP_1_0.md](MVP_1_0.md). A dependência EF 9 foi substituída
por EF Core 10.0.15 + Microting 10.0.14, mantendo os contratos e as migrações.
A decisão e as verificações estão em [docs/decisoes/001-ef-core-10-mysql.md](docs/decisoes/001-ef-core-10-mysql.md).

## Google e migração dos usuários

Crie um cliente OAuth **Web application** no Google Cloud. Use somente os escopos
openid, email e profile. Registre o callback exato para cada ambiente:

- Desenvolvimento: `http://localhost:3000/api/v1/auth/google/callback`.
- Codespaces: `https://SEU-ENDERECO-3000.app.github.dev/api/v1/auth/google/callback`.
- Publicação: `https://SEU-DOMINIO/api/v1/auth/google/callback`.

A origem deve ser estável e igual a PUBLIC_BASE_URL, sem caminho nem barra final.
Cadastre os usuários de teste enquanto o consentimento estiver em modo de teste.
Client ID e client secret são configurados no arquivo privado do ambiente; nunca
em NEXT_PUBLIC, repositório, URL, captura de tela ou chat.

Para validar localmente, preencha GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET em .env,
configure PUBLIC_BASE_URL e GOOGLE_ENABLED=true. AUTHENTICATION_MODE=Hybrid permite
validar o Google antes de desativar as senhas. Recrie auth-api e web depois da mudança.
A checagem de 13/11/2026 confirmou Google e login local habilitados no ambiente atual.
O responsável já informou sucesso no login Google; validar a vinculação e o domínio
de produção continua fazendo parte da homologação final.

A conta externa é identificada por `(google, sub)`. O e-mail é verificado pelo OIDC,
mas **não causa união automática** com uma conta existente. Uma colisão abre
`/vincular-google`: senha anterior ou sessão interna válida comprova a posse da
conta. O vínculo conserva Users.Id; contas e lançamentos financeiros conservam o
mesmo proprietário. A vinculação revoga as sessões anteriores e emite outra sessão.
Usuários novos Google têm PasswordHash nulo; usuário, vínculo e sessão são atômicos.

Valide com um usuário novo e outro local que tenha dados financeiros. Confira
cancelamento, senha incorreta, novo login, renovação, logout e acesso aos dados após
vincular. Um usuário antigo sem senha lembrada nem sessão válida precisa concluir
um procedimento de recuperação com prova de posse antes do corte; não vincule
identidades manualmente apenas por terem o mesmo e-mail.

A composição de produção usa GoogleOnly: cadastro, login, confirmação, recuperação
e troca de senha locais retornam 410, inclusive variantes equivalentes das rotas.
As telas antigas mostram a opção Google. Refresh, perfil e logout permanecem.
SMTP, Mailpit e 2FA próprio não fazem parte de produção. O código legado fica
restrito ao modo Hybrid durante a transição e aos testes de compatibilidade.

## Preparar os arquivos privados

Na máquina de destino, após obter o repositório com o submódulo de autenticação:

```sh
git submodule update --init --recursive
bash ops/generate-production-env.sh
```

Edite .env.production: APP_DOMAIN, PUBLIC_BASE_URL e credenciais Google. O gerador
cria segredos independentes de 256 bits, aplica permissão 600 e recusa sobrescrever
um arquivo existente. Guarde uma cópia criptografada em armazenamento privado,
separada dos dumps. Não reutilize a chave JWT ou senhas de desenvolvimento.

```sh
bash ops/preflight.sh .env.production
docker compose --env-file .env.production -f compose.production.yaml build --pull
```

O preflight recusa placeholders, chaves curtas e origem diferente do domínio HTTPS.
Build não abre portas. Faça os testes e o ensaio de restauração antes de publicar.
A execução de preflight com placeholders é uma falha esperada, não motivo para
remover suas verificações.

## Bancos e publicação

Produção usa volumes próprios; não reutiliza os volumes locais implicitamente.
Os bancos são apiautenticacao (MySQL 8.4 LTS) e prevention_finance (PostgreSQL 16).
Somente o proxy Caddy publica 80/443; APIs, web e bancos ficam nas redes Docker.
Configure DNS para o servidor e libere essas duas portas. Não publique web:3000,
as APIs ou as portas dos bancos diretamente na internet.

```sh
docker compose --env-file .env.production -f compose.production.yaml up -d db postgres
docker compose --env-file .env.production -f compose.production.yaml run --rm auth-migrate
docker compose --env-file .env.production -f compose.production.yaml run --rm finance-migrate
docker compose --env-file .env.production -f compose.production.yaml up -d auth-api finance-api web proxy
```

Esses comandos publicam a aplicação; não foram executados nesta entrega.
Caddy obtém certificados automaticamente quando domínio/DNS/portas estão corretos.
JWT e refresh usam HttpOnly, SameSite=Strict e Secure em produção. Os cookies
transitórios de OIDC usam Lax, Secure e validade limitada. State, nonce e PKCE são
validados pelo middleware padrão; tokens Google não são enviados ao JavaScript.
As chaves de Data Protection ficam no volume auth_keys para sobreviver a recriações.

auth_migrator e finance_migrator executam DDL; auth_app e finance_app têm somente
permissões de dados necessárias às aplicações. Migrações não rodam na inicialização
das APIs de produção. Scripts de usuários/permissões só executam com volumes vazios;
restaurar um banco existente exige verificar grants e donos dos objetos.

Para transportar dados existentes, faça backup consistente **dos dois bancos**,
restaure primeiro em ambiente isolado, confira os IDs e somente depois importe no
destino em manutenção. Alterar variáveis .env não muda senhas nem nomes de volumes
existentes. Não execute `down -v` na instalação ativa.

## CI e testes

[.github/workflows/ci.yml](.github/workflows/ci.yml) executa frontend, autenticação
com MySQL, finanças com PostgreSQL, auditorias e ensaio operacional. O serviço C# é
um submódulo Git: o responsável deve salvar/publicar suas alterações no repositório
do submódulo e depois registrar o ponteiro no repositório principal. Não foi feito
commit nem push automaticamente.

Na revisão de 15/11/2026, o repositório da Auth API foi confirmado como público;
não é necessário SUBMODULES_TOKEN para seu checkout atual. Se passar a ser privado,
configure esse secret no GitHub com acesso de leitura ao submódulo. Os equivalentes
locais dos cinco jobs passaram; a execução no GitHub depende da publicação dos
fontes e do novo commit do submódulo.

Antes de registrar as alterações, `bash ops/check-release-tree.sh --worktree`
confere arquivos necessários, configurações privadas ignoradas e sintaxe dos
scripts. Depois de registrar os dois repositórios, executar
`bash ops/check-release-tree.sh --require-clean`. Nenhum desses comandos publica
serviços. Conferir também o CI verde para os SHAs que serão publicados.

```sh
docker compose -p ci-auth -f compose.test.yaml --profile test run --build --rm auth-tests
docker compose -p ci-finance -f compose.test.yaml --profile test run --build --rm finance-tests
VERIFY_BACKUP=1 bash ops/permissions-check.sh
```

O ensaio operacional cria e remove somente seu próprio projeto Docker descartável.
Cria uma identidade externa e saldo de teste e verifica sua preservação na restauração.

## Backup, restauração e incidentes

Use [OPS.md](OPS.md) para rotina, retenção, restauração, saúde e retorno de versão.
Antes de alterar schemas ou releases, faça backup e guarde as referências dos commits
e imagens publicados. Não execute downgrade automático da migração Google: ele
apagaria vínculos e deixaria usuários sem acesso. A migração recusa esse downgrade.

## Fontes de compatibilidade

- [Google OpenID Connect](https://developers.google.com/identity/openid-connect/openid-connect).
- [Suporte das versões EF Core](https://learn.microsoft.com/en-us/ef/core/what-is-new/).
- [Provedor Microting compatível com EF Core 10](https://github.com/microting/Pomelo.EntityFrameworkCore.MySql).
- [Ciclo de suporte MySQL](https://www.mysql.com/support/eol-notice.html).
- [Política e releases Go](https://go.dev/doc/devel/release).
