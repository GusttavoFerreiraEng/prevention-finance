# Prevention Finance no GitHub Codespaces (sem Docker local)

## 1. Preparar os dois repositórios

A pasta `services/auth-api` precisa conter a sua API C# REAL, incluindo o
`InternalAuthController.cs` corrigido e as mudanças de JWT testadas.
Preferência: comitar as mudanças no repositório ApiAutenticacao e adicioná-lo
como submódulo ao Prevention Finance:

```bash
cd ~/projetos/ApiAutenticacao
git status --short
# Revise e faça commit/push APENAS do código; NUNCA de segredos/appsettings com senhas.
cd ~/projetos/prevention-finance
git submodule add https://github.com/GusttavoFerreiraEng/ApiAutenticacao.git services/auth-api
git add .gitmodules services/auth-api
git commit -m 'chore: include auth api submodule'
```

Se o repositório da Auth API for privado, o Codespace também precisa de permissão
para cloná-lo. Use um submódulo com acesso autorizado, nunca um token no Dockerfile.

## 2. Arquivos

Copie `compose.yaml` e `.devcontainer/` para a raiz do Prevention Finance. O arquivo
`.env.codespaces.example` é um modelo. Crie `.env` dentro do Codespace e nunca
comite `.env`, segredos, arquivos `appsettings` com senhas nem dados pessoais.

Adicione ao `.gitignore`:

```
.env
.env.*
!.env.example
!.env.codespaces.example
```

Se `apps/web` tem scripts `dev` com `--hostname 0.0.0.0`, mantenha.
O Next.js usa `AUTH_API_URL=http://auth-api:5000` e
`FINANCE_API_URL=http://finance-api:8081` dentro do Docker.

## 3. Iniciar no Codespace

```
cp .env.codespaces.example .env
# Edite senhas aleatórias no .env usando editor, não suba ao Git.
docker compose up --build -d
docker compose ps
docker compose logs -f --tail=80
```

Abra a porta 3000 na aba Ports do Codespaces (visibilidade Private).

## 4. Cuidados com o banco e JWT

* O banco MySQL do Codespace COMEÇA VAZIO, NÃO importa usuários do WSL.
* Verifique se a API C# aplica migrações EF na inicialização. Caso não aplique,
  será necessário executar `dotnet ef database update` num ambiente SDK
  conectado ao serviço `db`, antes de cadastrar usuários.
* A API C# pode precisar de suas configurações JWT (Key, Issuer, Audience), e
  eventuais SMTP/Email, que devem ir nas variáveis de ambiente ou secrets
  do Codespaces. Confira o `Program.cs` e `appsettings` do seu repo.
* Esta configuração NÃO substitui os bancos do seu WSL. Para preservar dados,
  exporte com ferramentas do banco e importe explicitamente, com backup.
* PostgreSQL executa `001_init.sql` somente na primeira criação do volume.
  Para evoluções, use migrations próprias. Não rode `down -v` com dados úteis.
* O endpoint de validação JWT deve ficar interno (não mapeado à porta pública).
* Se a Auth API estiver usando correção que dispensa a chave interna, a variável
  AUTH_SERVICE_KEY é ignorada. Se sua versão ainda exigir a chave interna, será
  necessário configurar a MESMA chave no C# e no Go (não desligue essa proteção
  unilateralmente).
* Portas 5000, 8081, 3306 e 5432 são acessíveis apenas dentro da rede Compose.
  Exponha publicamente só o frontend em 3000, e mantenha o forwarded port PRIVATE.

## 5. Comandos

```bash
docker compose up --build -d
docker compose logs -f --tail=100
docker compose ps
docker compose restart web
docker compose down      # mantém os dados
docker compose down -v   # APAGA os dados dos volumes! Não use sem backup.
```

## Observação importante
Este overlay fornece a infraestrutura, NÃO inclui sua API C# atual nem suas
alterações do frontend/Go no WSL. Não substitua seu código por uma versão antiga
presente no ZIP inicial.
