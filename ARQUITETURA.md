# Revisão do banco e autenticação

## Estado atual do MVP financeiro

A implementação posterior desta revisão adicionou edição/arquivamento de contas,
categorias, edição/exclusão lógica de lançamentos, histórico filtrado e paginado,
transferências atômicas com idempotência e indicadores por período. As migrações
financeiras agora são executadas na inicialização, inclusive em volumes existentes.
O frontend usa o visual existente. Não houve publicação externa.

O contrato, os testes e o ponto de continuidade estão em [MVP_STATUS.md](MVP_STATUS.md).
O diagnóstico inicial abaixo é histórico; não deve ser usado como lista atual de
pendências. A sprint de sessões também foi concluída: revogação por login,
rotação concorrente de refresh e coordenação entre abas foram verificadas.
A atualização de 13/11/2026 implementa Google OIDC, vínculo seguro preservando IDs,
GoogleOnly, configuração de produção com privilégios separados, CI, backups e
observabilidade. Acesso Google real depende das credenciais externas. SMTP e 2FA
próprio ficam fora de produção. O estado atualizado, incluindo EF Core 10 e
MySQL 8.4 LTS, está em [MVP_STATUS.md](MVP_STATUS.md). Publicação manual em
[DEPLOY.md](DEPLOY.md) e operação em [OPS.md](OPS.md).

## Integração implementada em 12/11/2026

O frontend usa as rotas Next.js como intermediário. O navegador não acessa os
bancos ou as URLs internas dos contêineres. A Auth API usa MySQL; a Finance API
usa PostgreSQL e valida o JWT na Auth API antes de acessar dados do usuário.
Foram mantidos os bancos e os usuários de conexão existentes.

| Tela | Rota web | API intermediária | API de destino |
| --- | --- | --- | --- |
| Entrar | `/` | POST `/api/auth/login` | POST `/api/v1/Auth/login` |
| Cadastro | `/cadastro` | POST `/api/auth/register` | POST `/api/v1/Auth/register` |
| Confirmar e-mail | `/confirmar-email` | POST `/api/auth/confirm-email` | POST `/api/v1/Auth/confirm-email` |
| Reenviar código | `/confirmar-email` | POST `/api/auth/resend-confirmation` | POST `/api/v1/Auth/resend-confirmation` |
| Recuperar acesso | `/recuperar-senha` | POST `/api/auth/forgot-password` | POST `/api/v1/Auth/forgot-password` |
| Redefinir senha | `/redefinir-senha` | POST `/api/auth/reset-password` | POST `/api/v1/Auth/reset-password` |
| Perfil | `/configuracoes` | GET `/api/auth/profile` | GET `/api/v1/Auth/perfil` |
| Alterar senha | `/configuracoes` | POST `/api/auth/change-password` | POST `/api/v1/Auth/change-password` |
| Encerrar sessões | `/configuracoes` | POST `/api/auth/logout-all` | POST `/api/v1/Auth/logout-all` |
| Renovação automática | painel e configurações | POST `/api/auth/refresh` | POST `/api/v1/Auth/refresh` |
| Sair | `/dashboard` | POST `/api/auth/logout` | POST `/api/v1/Auth/logout` |
| Contas | `/dashboard` | GET/POST `/api/accounts` | GET/POST `/api/v1/accounts` |
| Transações | `/dashboard` | GET/POST `/api/transactions` | GET/POST `/api/v1/transactions` |

JWT e refresh token ficam em cookies HttpOnly. O cliente renova uma vez quando
uma requisição protegida recebe 401 e repete a requisição. Requisições paralelas
compartilham a renovação. Sessão inválida retorna ao login; indisponibilidade
dos serviços apresenta uma mensagem e permite tentar novamente.

Correções incluídas: validar saldo antes do INSERT, valores brasileiros no
lançamento, SMTP local sem TLS/autenticação somente em Development com
`SMTP_DEV_MODE=true`, código de confirmação com dez minutos de validade,
hash do token de recuperação e limite de 8 caracteres mínimos/72 bytes máximos
para senhas novas. Senhas antigas continuam aceitas no login. Tokens antigos
de recuperação precisam ser solicitados novamente após a mudança para hash.

### Executar localmente

```sh
docker compose -f compose.yaml -f compose.dev.local.yaml up -d --build
```

Frontend na porta 3000; Mailpit na porta 8025, com acesso local. No ambiente
remoto, encaminhe também 8025 para consultar os e-mails de desenvolvimento.
A confirmação usa o código da mensagem; a redefinição usa o token recebido.
O Mailpit não entrega mensagens para caixas de e-mail externas.

### Verificação

```sh
docker compose -f compose.yaml exec web npm run lint
docker compose -f compose.yaml exec web npm test
docker compose -f compose.yaml exec -T -e RUN_INTEGRATION=1 web node --input-type=module < scripts/integration.mjs
docker compose -f compose.yaml exec -T -e RUN_INTEGRATION=1 -e TEST_FLOW=settings web node --input-type=module < scripts/integration.mjs
```

O build financeiro executa `go test ./...`. O teste de integração cria uma
conta `integration.*@example.test`, uma conta financeira e uma transação de
teste; não apaga contas existentes. Execute somente no ambiente local com Mailpit.

Validação realizada: build de produção Next.js, TypeScript, cinco testes de
sessão do frontend e testes Go passaram. O fluxo integrado passou por cadastro,
confirmação com e-mail real no Mailpit, login, perfil, conta, transação e saldo,
rejeição de saldo inválido sem INSERT, expiração do cookie JWT, refresh,
recuperação de senha, revogação do JWT anterior e logout. No navegador, foram
verificados o formulário de cadastro e o retorno ao login sem sessão válida.
O fluxo de configurações também passou: alteração de senha, novo login,
encerramento de todas as sessões e rejeição da renovação sem sessão.
Foram criadas duas contas de integração; nenhuma conta existente foi alterada.

### Continuidade

A revisão abaixo registra a situação inicial. Os itens de validação antes da
gravação, renovação e telas de autenticação já foram implementados acima.
Próximas evoluções: username (ainda depende da escolha do identificador),
migrações financeiras versionadas, usuários de banco com privilégios mínimos,
tratamento de falha de entrega SMTP e rotação simultânea em múltiplas abas.
Não foram implementadas telas administrativas de promoção de usuários ou
exclusão de conta.

## Diagnóstico inicial

Revisão de código, configurações e estrutura dos bancos em execução em 12/11/2026.
Foram consultados tabelas, índices e restrições, sem ler credenciais dos usuários.
Não houve renomeação de bancos, alteração de senhas existentes ou migração de dados.

## Nomes e responsabilidades

| Componente | Atual | Proposta para futura migração |
| --- | --- | --- |
| Banco MySQL | `apiautenticacao` | `prevention_auth` |
| Banco PostgreSQL | `prevention_finance` | `prevention_finance` |
| Usuário MySQL | `auth_api` | `auth_api` |
| Usuário PostgreSQL | `finance` | `finance_api` |
| Administrador MySQL | `root` | `root`, somente administração |

Os nomes atuais funcionam. Renomear exige migrar dados e permissões, atualizar
conexões e testar restauração. Variáveis Docker de inicialização não renomeiam
bancos nem atualizam senhas de volumes existentes.

Use [compose.yaml](compose.yaml) para a instalação integrada e adicione
[compose.dev.local.yaml](compose.dev.local.yaml) para ferramentas locais.
Os composes legados da raiz e de autenticação agora incluem a composição
canônica. Em produção, [compose.production.yaml](compose.production.yaml) separa
auth_migrator/auth_app e finance_migrator/finance_app e não publica portas dos bancos.

## Login curto

Hoje o identificador é o e-mail, normalizado com trim e letras minúsculas.
O cadastro exige confirmação por e-mail; a interface web oferece somente login.
As senhas dos bancos não são credenciais para entrar na plataforma.

Para aceitar um identificador como `joao`, a proposta é adicionar `Username`
e `NormalizedUsername`, com índice único no segundo. Usar 3 a 30 caracteres
ASCII: letras, números, ponto e sublinhado. Manter o e-mail para confirmação
e recuperação. O login pode aceitar usuário ou e-mail, reservando `@` para e-mails.
Migrar usuários existentes e tratar colisões antes de tornar o campo obrigatório.
Essa proposta ainda não altera o cadastro nem as credenciais existentes.

## Estrutura confirmada

MySQL: `Users`, `RefreshTokens` e histórico do Entity Framework. Há unicidade
no e-mail e no hash de refresh token, FK para usuário e índice de expiração.
A senha usa BCrypt; o middleware JWT verifica assinatura, expiração e SecurityStamp.

PostgreSQL: `accounts`, `categories`, `transactions`. Dinheiro usa centavos
inteiros; há restrições de valor positivo, tipos e moeda. As FKs compostas
incluem o usuário e impedem referenciar contas ou categorias de outro usuário.

Os nomes de tabelas descrevem o domínio. Não é necessário renomear PascalCase
do EF para imitar o snake_case do PostgreSQL. Novas migrações devem ter nomes
descritivos, como `AddUsernames`, em vez de `Atualizacao`.

## Problemas encontrados e prioridades

1. **Gravação antes da validação.** Em [main.go](services/finance-api/cmd/api/main.go),
   o INSERT de conta ocorre antes de validar saldo negativo e limite máximo.
   Uma resposta 422 pode já ter criado uma conta. Validar antes do INSERT e
   definir restrição no banco se a proibição de saldo negativo for a regra desejada.
2. **Sessão não renovada no frontend.** O JWT expira em 15 minutos. Há endpoint
   de refresh no C#, mas o proxy web não o usa. Implementar renovação e tratar
   401 separadamente de indisponibilidade dos serviços no dashboard.
3. **Cadastro incompleto na interface.** Faltam telas de cadastro, confirmação,
   reenvio e recuperação. O código de confirmação dura 60 segundos e uma falha
   de envio ainda retorna sucesso de cadastro. A configuração local declara
   `SMTP_DEV_MODE`, mas o serviço de e-mail não lê essa opção e exige STARTTLS
   e autenticação. Validar entrega no Mailpit antes de disponibilizar o cadastro.
4. **Limites inconsistentes.** Validar o máximo de 256 caracteres do e-mail.
   O cadastro permite senha com seis caracteres e não estabelece limite em bytes
   compatível com BCrypt. Uniformizar cadastro, troca e recuperação com testes
   de limites e Unicode.
5. **Recuperação de senha.** Armazenar hash do token de recuperação, como já
   ocorre com refresh tokens; limitar tentativas do código de confirmação.
6. **Migrações financeiras.** O SQL inicial do Docker só roda em volume vazio;
   adotar migrações versionadas para alterações em bancos existentes.
7. **Contrato de identidade.** MySQL usa BIGINT e o financeiro usa TEXT em
   `user_id`. Documentar como o `sub` estável da autenticação; não relacionar
   dados por e-mail nem criar FK entre bancos separados.
8. **Permissões.** Separar usuário de execução e usuário de migração. O usuário
   criado por `POSTGRES_USER` possui privilégios administrativos; a aplicação
   deve usar um usuário limitado ao necessário.

## Alterações desta revisão

Os exemplos de ambiente usam placeholders em vez de senhas fixas. A exigência
de `AUTH_SERVICE_KEY` foi removida dos dois composes da raiz, pois o validador
atual usa JWT e SecurityStamp. As credenciais reais não foram alteradas.

## Sequência proposta

Corrigir validação antes da gravação; completar cadastro e renovação de sessão;
adicionar username se esse for o identificador desejado; depois migrar nomes
de bancos e usuários com backup, restauração verificada e plano de retorno.
