# Operação e recuperação

## Limites desta entrega

Não houve deploy público. [DEPLOY.md](DEPLOY.md) descreve a publicação manual e as
pendências externas. Os ensaios descartáveis não substituem uma validação no servidor
final. O responsável define RPO/RTO, agenda, destino externo e responsável por incidentes.

## Backup dos dois bancos

Execute na raiz do repositório. Desenvolvimento usa compose.yaml/.env por padrão.
Em produção:

```sh
COMPOSE_FILE=compose.production.yaml COMPOSE_ENV_FILE=.env.production bash ops/backup.sh
```

Por padrão, o script interrompe temporariamente web, auth-api e finance-api que
estiverem em execução, espera até 30 segundos pelo encerramento, gera os dois dumps
e reativa esses mesmos serviços por um trap. Essa janela evita um backup financeiro
mais novo que o de identidades. Agende em horário de baixa utilização. Se ocorrer
SIGKILL ou falha do host, confira e inicie os serviços manualmente.

BACKUP_MAINTENANCE=0 produz snapshots independentes, sem interromper serviços; use
apenas quando aceitar essa diferença temporal. O metadata registra essa escolha.
Não há transação distribuída entre MySQL e PostgreSQL. Escritas administrativas
externas também precisam ser suspensas para um ponto consistente.

Arquivos em .ops-backups/AAAAMMDDTHHMMSSZ: auth.sql, finance.dump, metadata,
SHA256SUMS e COMPLETE. Arquivo sem COMPLETE não é backup concluído. Diretório e
arquivos nascem privados pelo umask 077. Copie o conjunto para armazenamento privado
criptografado fora do host e verifique o checksum após a cópia. O script não envia
dados automaticamente a serviço externo. Guarde .env.production e as chaves do
volume auth_keys criptografados, com acesso separado dos dumps.

Exemplo de agenda a ser instalada manualmente, ajustando diretório e destino de log:

```cron
0 3 * * * cd /opt/prevention-finance && COMPOSE_FILE=compose.production.yaml COMPOSE_ENV_FILE=.env.production bash ops/backup.sh >> /var/log/prevention-backup.log 2>&1
```

A pasta /opt é somente um exemplo da instalação final. A agenda não foi instalada.
Monitore o horário do último COMPLETE e a cópia externa; não confie apenas na presença
de arquivos antigos. Política operacional inicial sugerida: backup diário, antes de
cada migração e ensaio de restauração mensal. Não é uma política legal de retenção.

## Retenção protegida

```sh
bash ops/prune-backups.sh
BACKUP_RETENTION_DAYS=30 bash ops/prune-backups.sh --apply
```

O primeiro comando simula. O segundo remove somente pastas concluídas, com nome de
timestamp, antigas além da retenção, dentro de um diretório marcado pelo backup.
Não exclui volumes ou arquivos sem marcador. Mantenha pelo menos uma cópia externa
verificada antes da limpeza. Proteção, simulação e remoção seletiva são testadas em
diretórios temporários por [ops/test-scripts.sh](ops/test-scripts.sh).

## Ensaio seguro de restauração

```sh
bash ops/restore-check.sh .ops-backups/SEU_TIMESTAMP
```

O script verifica checksums, cria MySQL/PostgreSQL sem portas públicas em um projeto
Docker próprio e restaura os dumps. Confere sessões, relacionamentos financeiros e
se os proprietários financeiros existem no banco de autenticação. Qualquer órfão
faz a verificação falhar. Ao terminar, remove somente o projeto descartável criado
pelo próprio script; não altera a instalação ativa.

```sh
VERIFY_BACKUP=1 bash ops/permissions-check.sh
```

Este ensaio integral cria bancos novos com permissões de produção, executa migrações,
prova que os usuários das aplicações não têm DDL, inclui dados identificados como teste
e verifica identidade Google, ID interno e saldo exato de R$ 124,45 após restauração.
É executado também pelo job operations do CI.
O ensaio ainda inicia a Auth API no modo Production com GoogleOnly e sem SMTP,
confere o encerramento dos endpoints legados e testa a retomada dos contêineres
originais após o backup, mesmo sem jobs de migração permanentes.

## Restaurar uma instalação real

Esta é uma ação administrativa manual, diferente do ensaio. Coloque a aplicação em
manutenção, guarde um backup do estado atual e restaure os dois dumps do mesmo ponto.
Inicialize previamente os usuários de migração/execução e confira os grants.
No PostgreSQL, restaure com `pg_restore --no-owner --no-acl --exit-on-error` conectado
como finance_migrator para preservar os donos e privilégios padrão de novos objetos.
No MySQL, importe no banco apiautenticacao com uma credencial administrativa.

Preserve a chave JWT para continuidade das sessões ou revogue as sessões restauradas
e exija novo login ao trocar essa chave. Preserve auth_keys quando possível; sem elas,
confirmações Google em andamento expiram e devem ser reiniciadas. Antes de reabrir,
verifique migrações, saúde, vínculos externos, saldos, isolamento por usuário e login.
Restaurar um ponto antigo perde alterações posteriores a ele; essa decisão pertence
ao responsável pela operação. Não há restauração automática em volume ativo.

## Saúde, logs e limites

`GET /api/health` no frontend retorna apenas ok/unavailable e 200/503, consultando
os dois backends. Go expõe `/health` e `/metrics` somente na rede interna; as métricas
são contadores de requisições e erros 5xx. Não há dados financeiros em métricas.

Go registra JSON com método, caminho sem query string, status, duração e request ID.
C# usa console JSON e omite comandos SQL em produção. Não habilite logs de corpo,
Authorization, Set-Cookie ou query strings de callbacks OAuth. A configuração de
produção limita logs Docker a três arquivos de 10 MB por serviço. Defina retenção
central e alarmes antes de usuários reais; nenhum SaaS de monitoramento foi conectado.

```sh
docker compose --env-file .env.production -f compose.production.yaml ps
docker compose --env-file .env.production -f compose.production.yaml logs --since 10m auth-api finance-api web
```

Limites atuais da Auth API: 100 requisições/minuto por usuário autenticado; para
anônimos, por IP. Login local: 5/minuto; início Google: 30/minuto; vinculação: 5/minuto.
Troca de senha: 5/minuto por identidade, sem bloquear outras identidades do mesmo IP
nem alterar senha/sessão por tentativa incorreta; resposta 429 exige aguardar.
A vinculação bloqueia a conta por 15 minutos após cinco senhas incorretas. Contadores
de IP são locais à instância; múltiplas réplicas exigem limite distribuído no gateway.
Health não consome o limite. Caddy limita corpos de requisições a 1 MB.

O Caddy sobrescreve X-Forwarded-For. Somente o BFF transmite esse IP à Auth API com
BFF_PROXY_KEY; cabeçalhos enviados sem essa prova não alteram o limite. Não publique
web diretamente nem habilite TRUST_PROXY_HEADERS em outra topologia sem verificar
quem pode fornecer os cabeçalhos. Produção também valida Origin contra PUBLIC_BASE_URL.

401 exige reautenticação após uma tentativa de refresh; 429 exige aguardar a janela;
503 exige verificar saúde e conectividade dos serviços. Falhas de logout preservam
cookies para permitir tentar novamente, em vez de anunciar saída sem revogação.

## Carga e interface

Para homologação financeira completa, priorizar o ambiente isolado:

```sh
bash ops/test-financial-e2e.sh
```

O comando reutiliza compose.test.yaml com a sobreposição compose.e2e.yaml, cria
Next.js/BFF, Go, C#, MySQL e PostgreSQL próprios, dois usuários @example.test e
volumes exclusivos sem portas publicadas. Não usa o arquivo .env principal.
O código de confirmação das fixtures é lido somente no MySQL descartável e
confirmado pela API real; SMTP e Google não fazem parte desse ensaio financeiro.

A suíte cobre CRUD, arquivamento/histórico, referências arquivadas, filtros,
paginação, recálculo, idempotência, concorrência, dois usuários e autorização pelo
BFF e Go. Compara as linhas dos bancos com um modelo financeiro independente e
reinicia os cinco serviços. Ao sair, remove somente o projeto/volumes que criou.
Confere também que os contêineres principais não foram reiniciados.

As evidências ficam em .local-backups/financial-e2e/PROJETO. results.json e as
capturas contêm apenas dados descartáveis; fixture.json, environment.env,
confirmations.json e session-*.json são privados e não devem ser compartilhados.
Não há gravação de HAR/trace com cabeçalhos de autenticação.

Para repetir apenas a regressão de edição com todas as contas arquivadas:

```sh
E2E_SCENARIO=archived-only bash ops/test-financial-e2e.sh
```

Esse modo direcionado não substitui o aceite completo. A execução de 15/11/2026
passou nos 39 cenários completos, conforme
[HOMOLOGACAO_FINANCEIRA_1_0.md](docs/relatorios/HOMOLOGACAO_FINANCEIRA_1_0.md).

Na auditoria final, conservar inclusive os volumes de teste:

```sh
AUDIT_KEEP_RESOURCES=1 E2E_SCENARIO=security bash ops/test-financial-e2e.sh
AUDIT_KEEP_RESOURCES=1 bash ops/test-financial-e2e.sh
AUDIT_KEEP_RESOURCES=1 VERIFY_BACKUP=1 bash ops/permissions-check.sh
```

Com essa opção, o ensaio apenas interrompe os próprios serviços e conserva os volumes.
Sem a opção, a limpeza normal do CI continua restrita ao projeto descartável.
Projetos de permissões/restauração têm timestamp e PID para evitar reutilizar
fixtures preservadas. Não foi feita limpeza Docker nesta auditoria.
Resultados: 17/17, 39/39 e operação aprovados; 64 testes Auth, 19 web e Go passaram.
SEC-04 ainda requer confirmação para a rotação descrita abaixo. Evidências e riscos:
[SECURITY_AUDIT_V1.md](docs/relatorios/SECURITY_AUDIT_V1.md).

Os scripts visuais anteriores continuam disponíveis abaixo; o fluxo completo
isolado passou a ser o comando canônico em premium-ui.json.

```sh
docker compose exec -T web node --input-type=module < ops/smoke-load.mjs
E2E_EMAIL=conta-de-teste@example.test E2E_PASSWORD='senha-de-teste' bash ops/test-ui.sh
```

O primeiro comando faz 50 leituras de saúde com concorrência 5. O segundo exige uma
conta local identificada como teste, cria uma conta financeira e despesa, verifica
validação, confirmação/cancelamento, arquivamento e histórico, telas móveis, axe e
logout. Executa também 30 leituras financeiras autenticadas com concorrência 3.
Dados criados são de teste e não são apagados fisicamente. Não use contas de usuários.
Capturas e logs ficam em .local-backups/, ignorados pelo Git. Os estados GoogleOnly
e falha de vinculação no teste visual usam respostas controladas no navegador;
a validação do protocolo real é coberta pelo teste C#/MySQL com provedor controlado.
Esses ensaios locais não demonstram a capacidade máxima de produção nem substituem
um acesso real ao Google com o cliente OAuth final.

Para verificar especificamente o layout sem criar movimentações financeiras:

```sh
E2E_EMAIL=conta-de-teste@example.test E2E_PASSWORD='senha-de-teste' E2E_SCRIPT=ui-layout-smoke.cjs bash ops/test-ui.sh
```

O teste percorre sete viewports de 320 a 1536px, verifica valores extensos sem cortes,
menus acima dos cartões, Escape/foco, sidebar em notebook baixo, configurações,
validação de senha e cancelamento da saída global. Valores extremos são respostas
controladas somente no navegador do teste, sem gravar no banco. Screenshots ficam
no mesmo diretório ignorado. O teste padrão continua cobrindo criação e arquivamento reais.

O refinamento de autenticação e calendário tem dois cenários adicionais, usando
as mesmas variáveis E2E_EMAIL/E2E_PASSWORD da conta identificada como teste:

```sh
E2E_SCRIPT=ui-refinement.cjs E2E_STAGE=auth bash ops/test-ui.sh
E2E_SCRIPT=ui-refinement.cjs E2E_STAGE=dashboard bash ops/test-ui.sh
```

Eles verificam as nove resoluções de 320×568 a 1920×1080, reflow equivalente a
125%/150%, erros, navegação por teclado, popovers aninhados e seleção touch emulada.
O cenário dashboard cria contas QA UI somente no usuário de teste quando necessário
e realiza uma transferência de teste. Nomes opcionais e falhas usam respostas
controladas apenas no navegador; o perfil real atual não fornece nome.
Para a aplicação publicada localmente em outra porta, definir E2E_BASE_URL.
O login real com Google e o consentimento continuam sendo verificações manuais.

Para os avisos flutuantes, usar `E2E_SCRIPT=ui-toast.cjs bash ops/test-ui.sh` com as
variáveis da conta de teste já configuradas. Este cenário usa apenas respostas
controladas no navegador, sem gravar dados: verifica Chromium/WebKit, botões próximos
dos campos, links nas extremidades, mensagens sem deslocamento, fechar/foco, pausa
do prazo por hover/teclado, recuperação e notificação sobre um modal.

## Lançamentos anteriores ao limite monetário

A migração financeira 003 permite a exclusão lógica de lançamentos antigos acima
do teto atual. A restrição anterior, mesmo NOT VALID, era aplicada a todo UPDATE e
impedia marcar esses registros como excluídos. A correção mantém o teto para novos
lançamentos ativos e preserva valor e histórico dos antigos. Não há exclusão ou
alteração automática dos valores existentes. Aplique pelo fluxo normal de migrações,
após backup; não edite os checksums das migrações anteriores. Os testes PostgreSQL
cobrem saldo após exclusão, repetição, propriedade e rejeição de novos valores acima do teto.

## Verificação da candidata 1.0

Em 14 e 15/11/2026, passaram os equivalentes locais dos cinco jobs do CI: frontend
(TypeScript, 19 testes, build e auditoria no nível moderado), Auth API (37 testes
MySQL e auditoria NuGet), API financeira (testes PostgreSQL e govulncheck),
configuração/scripts e ensaio operacional com restauração.

A imagem standalone do frontend foi construída e executada sem root em uma porta
local temporária. O teste de navegador passou com CSP de produção, criação de conta
e lançamento, histórico, arquivamento, logout, axe e responsividade. As 30 leituras
financeiras com concorrência 3 não tiveram falhas. O Swagger retornou 404 nessa imagem.
O frontend usou os backends locais Hybrid; GoogleOnly foi validado separadamente no
ensaio operacional. O domínio HTTPS e o Google real continuam sendo aceites do destino.

Antes de registrar a candidata e após registrar os dois repositórios, respectivamente:

```sh
bash ops/check-release-tree.sh --worktree
bash ops/check-release-tree.sh --require-clean
```

O segundo comando deve falhar enquanto houver mudanças locais. O verificador não
faz commit, push ou deploy e não substitui o CI da revisão publicada.

Para repetir somente a regressão Swagger no ambiente local em execução, sem senha
ou escrita de dados:

```sh
ui_web=$(docker compose -f compose.yaml ps -q web)
mkdir -p .local-backups/ui-review
docker run --rm --network "container:$ui_web" \
  -e E2E_BASE_URL=http://localhost:3000 \
  -e PLAYWRIGHT_BROWSERS_PATH=/ms-playwright \
  -v "$PWD/ops:/review:ro" -v "$PWD/.local-backups/ui-review:/evidence" \
  mcr.microsoft.com/playwright:v1.56.1-noble \
  bash -c 'npm install --prefix /tmp/ui-review playwright@1.56.1 > /tmp/install.log 2>&1 && node /review/ui-swagger.cjs'
```

Para testar uma imagem de produção acessível pela mesma rede, ajuste E2E_BASE_URL e
acrescente `-e E2E_PRODUCTION=1` ao docker run; o resultado esperado é 404.
Os testes de compatibilidade do resolvedor OpenAPI também fazem parte de `npm test`.
O residual baixo de dependências está em
[002-swagger-dependencies.md](docs/decisoes/002-swagger-dependencies.md).

## Rotação de JWT após exposição de chave

Uma comparação privada confirmou reutilização local de um literal do histórico.
Não há validação de ambiente hospedado nesta auditoria. A rotação do ambiente
persistente depende de confirmação explícita do responsável, conforme AUTH-04.

Procedimento preparado, sem alterar banco/volume nem configurações Google:

1. Validar primeiro a versão de SessionService que verifica o HMAC do refresh com
   a chave atual. O teste de rotação deve recusar tanto o JWT quanto o refresh antigos.
   Trocar somente a chave com a implementação anterior não encerrava o refresh.
2. Com aprovação, salvar uma cópia privada do arquivo local de ambiente (0600,
   dentro de diretório 0700 ignorado pelo Git), sem exibir valores.
3. Gerar 64 bytes criptograficamente aleatórios e substituir atomicamente somente
   JWT_KEY no arquivo privado. Preservar todas as demais linhas, credenciais e dados.
4. Validar a composição silenciosamente e reconstruir/recriar somente auth-api,
   usando as mesmas configurações e o mesmo volume MySQL. Não executar DELETE de
   usuários/sessões nem remover volumes; os tokens antigos tornam-se inválidos
   criptograficamente. Os usuários precisarão entrar novamente.
5. Verificar saúde, versões, ausência de reutilização histórica (apenas booleano)
   e logs sanitizados. Não chamar Google nem testar contas reais automaticamente.

Não imprimir chaves, tokens, cookies ou fingerprints. Não enviar o backup privado
ao Git/issue. Se houver falha de inicialização, corrigir mantendo a nova chave;
não restaurar automaticamente uma chave exposta. Qualquer retorno que reative
credenciais antigas exige decisão de segurança do responsável.

## Retorno de versão

Guarde hashes dos dois repositórios, imagens e backup antes da publicação. Prefira
retornar somente o aplicativo quando o schema continuar compatível. A migração
AddExternalLogins é aditiva, preserva IDs e permite PasswordHash nulo; uma versão
antiga que presume senha obrigatória não é um retorno seguro para usuários Google.
O downgrade automático dessa migração é recusado. Use uma versão compatível com
Hybrid/GoogleOnly ou prepare retorno coordenado dos dois bancos em manutenção.
Nunca remova ExternalLogins para tentar corrigir login nem gere novas identidades
financeiras para usuários existentes.
