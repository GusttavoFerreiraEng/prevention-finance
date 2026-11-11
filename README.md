# Prevention Finance — MVP executável 0.1.0

Projeto real com frontend Next.js/TypeScript/Tailwind, API financeira Go, PostgreSQL e integração com `GusttavoFerreiraEng/ApiAutenticacao` (.NET).

## Entregue neste pacote

- Login web via API C# (cookies HttpOnly, BFF no Next.js)
- Go: `GET/POST /api/v1/accounts` (banco real, saldo calculado)
- Go: `GET/POST /api/v1/transactions` (receitas/despesas efetivadas)
- Go: proteção de rotas via endpoint **interno** da sua Auth API
- PostgreSQL com migrations iniciais e índices
- Dashboard Next.js com criação de contas, lançamentos e histórico
- Testes de regras financeiras (`go test`)

## Requisitos

Docker Compose, Node.js 20.9+ (ideal 22 LTS), npm, Go 1.23+ para desenvolvimento local, sua Auth API .NET 10 em execução e MySQL dessa Auth API conforme README original.

## 1. Adapte a Auth API C# (projeto separado)

Copie `auth-patch/Controllers/InternalAuthController.cs` para a pasta `Controllers/` do projeto **ApiAutenticacao** (não dentro do projeto Go!).
Configure o segredo por variável de ambiente, sem comitar segredo:

```bash
# Execute no shell onde iniciará a Auth API (Linux/WSL):
export InternalAuth__ServiceKey='COLOQUE_O_MESMO_SEGREDO_DO_ENV_DO_FINANCE'
```

O endpoint final deve ser `GET /internal/auth/validate` e requer JWT Bearer e `X-Internal-Service-Key`.
Valide se `Program.cs` registra o esquema `Bearer`, `UseAuthentication()`, `UseAuthorization()` e `MapControllers()`, e se o middleware atual continua conferindo `SecurityStamp`.
**Atenção:** não exponha esse endpoint na internet; restrinja-o à rede privada ou proxy interno. HTTPS/mTLS em produção.

### Testar endpoint interno isoladamente

Com um access token real obtido de uma **conta de teste**, chame `GET /internal/auth/validate` com `Authorization: Bearer <TOKEN>` e cabeçalho interno. O resultado esperado é `{ "active": true, "sub": "<id>" }`. Nenhum token válido foi incluído no projeto.

## 2. Configure o PostgreSQL/Go

Copie a configuração e troque os segredos:

```bash
cp .env.example .env
```

No WSL/Windows usando Docker Desktop, `host.docker.internal` normalmente alcança o host, mas é necessário que a API C# **escute em endereço acessível ao container**. Confirme porta e binding. Se estiver em Docker no mesmo network, use o nome do serviço C#.

```bash
docker compose up --build -d
docker compose logs -f finance-api
curl http://localhost:8081/health
```

Resposta: `{"status":"ok"}`. A migração `001_init.sql` é executada automaticamente **apenas na primeira inicialização do volume PostgreSQL**. Para migrações posteriores, use uma ferramenta de migration; não apague um volume que contenha dados reais.

## 3. Rode o frontend Next.js

```bash
cd apps/web
cp .env.local.example .env.local
npm install
npm run dev
```

Acesse http://localhost:3000. Configure `AUTH_API_URL` para a URL da Auth API acessível **pelo processo Node** e `FINANCE_API_URL=http://localhost:8081` (se Go estiver no Docker da sua máquina).

O login usa `POST /api/v1/Auth/login` com `{email,password}`. Caso o DTO C# utilize nomes diferentes, adapte `src/app/api/auth/login/route.ts` e `src/app/page.tsx` após testar contrato real.

## 4. Testes e verificações

```bash
cd services/finance-api
go mod tidy
go test ./...
```

```bash
cd apps/web
npm run lint
npm run build
```

Sem a Auth API e suas credenciais reais o dashboard não pode completar o login. Não existem usuários falsos nem bypass de autenticação.

## Limitações conscientes deste Sprint 01

- Só entradas/saídas **efetivadas** no MVP inicial; sem cartões, pendentes, categorias na UI, transferências, orçamentos ou metas.
- A primeira API Go ainda precisa de idempotência, paginação por cursor, trilha de auditoria, edição/exclusão e erros padronizados antes de produção pública.
- Importação de dinheiro e saldos exige política de data, conciliação e concorrência antes de movimentações complexas.
- O BFF ainda precisa de renovação automática de access token e proteção CSRF para ações autenticadas por cookie antes de produção; cookies `SameSite=Strict` ajudam mas não substituem CSRF.
- Os totais de receitas e despesas exibidos somam o histórico recuperado (últimas 100 transações), não representam necessariamente um período ou todo o histórico. O saldo das contas é calculado em SQL sobre todas as movimentações efetivadas.
- O logout limpa cookies no BFF e tenta chamar o logout C#. A semântica de revogação imediata do access token depende da Auth API.
- Banco local sem TLS **somente** dentro da rede de desenvolvimento Docker.

## Próximo Sprint

1. Conferir formato exato de login/logout na `AuthController`.
2. Testar comunicação real C# -> Go com dois usuários de teste.
3. Adicionar migração formal e corrigir condições de concorrência.
4. Criar categorias, edição, exclusão lógica, filtros, testes de integração e idempotência.
5. Adicionar endpoint agregado de dashboard, transferências atômicas e CSRF.
# prevention-finance
