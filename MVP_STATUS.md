# Estado do MVP — 13/11/2026

## Entrega atual

As sete frentes posteriores ao redesign receberam implementação. O sistema ainda
precisa das credenciais OAuth e da validação com Google real, da ativação remota do
CI e da configuração do servidor final antes da liberação pública.
Deploy continua manual pelo responsável. Nenhum commit, push ou deploy foi feito.
O roteiro somente das suas ações está em [SUAS_ETAPAS.md](SUAS_ETAPAS.md).

| Sprint | Implementação e evidência | Pendência para liberação |
| --- | --- | --- |
| 1 — Google | OIDC com authorization code, PKCE, state, nonce, e-mail verificado e sessão JWT existente; protocolo exercitado em MySQL com provedor controlado | Client ID/secret, origem pública e acesso real ao Google |
| 2 — Migração de acesso | ExternalLogins por provedor/sub; vínculo com prova de posse preserva Users.Id; GoogleOnly encerra fluxos locais e suas telas; sessões anteriores são revogadas | Validar migração dos usuários reais antes do corte definitivo |
| 3 — Segurança | CSP com nonce, Origin, limites de acesso, IP do proxy autenticado, processos sem root e pacotes corrigidos; EF Core 10 LTS + Microting compatível | Monitorar atualizações pelo CI; suporte EF 9 resolvido |
| 4 — Configuração | Composes consolidados; MySQL 8.4 LTS em produção/testes; segredos externos e usuários distintos de migração/execução | Configurar domínio e segredos privados do destino |
| 5 — CI | Workflow para frontend, C#/MySQL, Go/PostgreSQL, auditorias e ensaio operacional | Salvar/publicar submódulo e repositório; configurar acesso ao submódulo privado se necessário e executar no GitHub |
| 6 — Backup | Dumps dos dois bancos, janela consistente, checksum, retenção protegida e restauração descartável testada, inclusive identidade Google e saldo | Instalar agenda e cópia externa criptografada no servidor final |
| 7 — Publicação | Imagem Next standalone, Caddy/HTTPS, health, métricas internas, logs limitados, ensaio de carga e documentação de operação/retorno | Homologação final e deploy manual |

Guias: [DEPLOY.md](DEPLOY.md) e [OPS.md](OPS.md). Contratos visuais e de interação:
[DESIGN.md](DESIGN.md), [UX-CONTRACT.md](UX-CONTRACT.md) e
[apps/web/REDESIGN.md](apps/web/REDESIGN.md).

## Funcionalidades financeiras preservadas

| Módulo | Situação |
| --- | --- |
| Contas | Criar, listar, editar nome/tipo, arquivar, saldo inicial e saldo calculado |
| Categorias | Padrões por usuário; criar, editar nome e arquivar sem perder histórico |
| Lançamentos | Receita/despesa com conta, categoria opcional, data e descrição; edição e exclusão lógica |
| Transferências | Operação atômica entre contas próprias/ativas, saldo suficiente e idempotência |
| Histórico | Filtros por tipo, conta, categoria, datas e pesquisa, ordenação e paginação |
| Dashboard | Saldo, receitas, despesas, resultado, gráfico e distribuição por categoria com dados reais |
| Sessões | JWT HttpOnly, refresh concorrente, revogação por sessão/global e coordenação entre abas |
| Navegação | Seções independentes, menu móvel e identidade mauve/grafite preservada |

A revisão operacional também substituiu window.confirm por confirmação compartilhada
com foco e Escape; formulários usam validação do aplicativo, mensagens e foco no erro.
Senhas e token de recuperação ficam mascarados com mostrar/ocultar. O desenho visual
permanece o aprovado; nenhuma API financeira foi substituída por mocks.

## Google e integridade das identidades

`GET /api/v1/auth/providers` informa as opções habilitadas. O BFF usa o mesmo caminho
público de callback da Auth API: `/api/v1/auth/google/callback`. Cookies transitórios
OIDC são repassados preservando atributos; os tokens Google não chegam ao JavaScript.

Google é identificado pelo sub estável, não pelo e-mail. Uma conta nova é salva antes
de assinar o JWT com seu ID interno, na mesma transação que cria vínculo e sessão.
Colisão de e-mail abre `/vincular-google` e exige senha anterior ou sessão válida do
mesmo usuário. Não há união automática apenas por e-mail. O ID financeiro não muda.

A migração `20261113003003_AddExternalLogins` permite senha nula e cria os índices
únicos de identidade. Não renomeia usuários nem finanças. Downgrade automático é
recusado para não apagar vínculos ou bloquear contas sem senha.

Produção usa GoogleOnly, sem SMTP e sem 2FA próprio. Os endpoints de senha/cadastro/
confirmação/recuperação/troca ficam encerrados; perfil, refresh e logout permanecem.
Hybrid existe para a transição e testes. No ambiente local ele permanece ativo enquanto
as credenciais Google não forem configuradas, para preservar o acesso existente.

## Contrato financeiro

API Go em `/api/v1`; BFF em `/api/finance`. Rotas antigas de contas/transações
continuam compatíveis.

| Recurso | Métodos |
| --- | --- |
| `/accounts` | GET, POST |
| `/accounts/{id}` | PATCH de name/type; saldo inicial imutável |
| `/accounts/{id}/archive` | PATCH |
| `/categories` | GET, POST |
| `/categories/{id}` | PATCH de nome, DELETE arquiva |
| `/transactions` | GET, POST |
| `/transactions/{id}` | PATCH parcial, DELETE lógico/repetível |
| `/transfers` | POST |
| `/dashboard/summary` | GET |

Dinheiro usa centavos inteiros; limite por lançamento: R$ 100 milhões. Saldo é
inicial + receitas − despesas + transferências recebidas − enviadas, considerando
movimentações válidas. Despesas podem deixar saldo negativo; transferências exigem
saldo suficiente e não contam como receitas/despesas. Não são editáveis/excluíveis
nesta versão. Contas/categorias arquivadas preservam o histórico.

POST de transações/transferências exige Idempotency-Key de 8 a 128 caracteres.
A mesma chave/usuário/recurso/conteúdo retorna o resultado original; conteúdo diferente
retorna 409. Reserva, movimentação e resposta são confirmadas na mesma transação.
Falha não reserva a chave; reenvio do formulário conserva a chave até sucesso.

Histórico: from/to inclusivos (YYYY-MM-DD), kind, account_id, category_id, search,
sort, page e page_size (1–100, padrão 20). O filtro de conta inclui o destino da
transferência. Resposta: transactions, total, page e page_size. Resumo aceita período
de até dois anos; saldo disponível considera todas as datas das contas ativas;
indicadores do período incluem contas posteriormente arquivadas, sem transferências.

## Verificações desta entrega

- 27 testes C# passaram: cadastro legado, sessão/expiração/revogação/concorrência,
  Google OIDC, identidade sem senha, vínculo sem perda de ID, state/nonce/e-mail
  inválidos, encerramento GoogleOnly e prova do proxy.
- Testes financeiros passaram em PostgreSQL descartável com os módulos atualizados:
  isolamento, migrações, edição/exclusão, filtros, saldo, transferências e idempotência.
- Auditoria Go após correções: nenhuma vulnerabilidade encontrada. NuGet restaurou
  com todos os avisos tratados como erro e auditoria de dependências transitivas.
- Separação de privilégios passou em MySQL e PostgreSQL: leitura/DML autorizados e
  CREATE TABLE recusado aos usuários das APIs.
- Auth API Production iniciou com o usuário limitado, GoogleOnly e sem SMTP;
  endpoints locais encerrados e retomada após backup foram verificados.
- Restauração passou em volumes descartáveis: identidade Google sem senha, ID interno,
  conta e saldo exato de R$ 124,45 preservados. Checagens de órfãos cruzam os dois bancos.
- Scripts de segredos, não sobrescrita, permissões privadas, preflight e retenção protegida passaram.
- Composições consolidadas e sintaxe do Caddy validadas sem publicação.
- Auditoria estática premium passou sem erros; documento de design passou sem erros.

TypeScript, os 13 testes do frontend e a imagem standalone de produção passaram.
No Chromium, login, foco/validação, confirmação, criação/arquivamento, transação,
histórico e logout passaram. Axe não encontrou violações nos cenários de login e
dashboard desktop/mobile; não é certificação WCAG completa. Foram verificadas
seis larguras de 320 a 1440px, movimento reduzido e CSP de produção com nonce, sem
unsafe-eval. Trinta leituras financeiras concorrentes na imagem de produção
terminaram sem falhas (concorrência 3, p95 local 60ms); não é capacidade máxima.

A dependência EF 9 foi substituída por EF Core 10.0.15 com Microting 10.0.14.
A justificativa está em [docs/decisoes/001-ef-core-10-mysql.md](docs/decisoes/001-ef-core-10-mysql.md).
Os 27 testes C# passaram com EF 10/MySQL 8.4. A API local já executa EF 10;
uma sessão emitida antes da atualização continuou válida, e o logout invalidou
esse mesmo JWT na API Go. O fluxo integrado real voltou a passar após a atualização.
O transporte lógico de um backup MySQL 8.0 para MySQL 8.4 foi ensaiado sem órfãos;
o volume MySQL local foi preservado e não sofreu upgrade de versão.
Nenhum teste com provedor controlado equivale a um login real no cliente Google final.

## Correções da interface após revisão visual

- Menus de período e usuário usam a top layer nativa, acima dos cartões animados,
  com limites de viewport, rolagem, exclusividade, Escape e retorno de foco.
- Indicadores acomodam valores extensos completos em reais, ajustando tipografia
  e colunas. Listas, nomes e ações podem quebrar linha sem sobreposição.
- Sidebar tem rolagem em telas baixas, mantendo Ajuda e Sair alcançáveis.
- Configurações compartilha o layout do painel, com perfil real, troca de senha
  quando habilitada, erros recuperáveis e confirmação de descarte/saída global.
- Períodos inválidos ou maiores que 732 dias são rejeitados no formulário.
- A migração financeira 003 corrige a exclusão lógica de lançamentos legados acima
  do limite atual. Foi aplicada localmente após backup dos dois bancos; os dois
  registros existentes continuam preservados. O teste PostgreSQL reproduziu o erro
  anterior e passou com a correção, incluindo propriedade, repetição e recálculo.

O teste [ui-layout-smoke.cjs](ops/ui-layout-smoke.cjs) verifica sete viewports de
320 a 1536px, valores em bilhões e menus abertos. Axe não encontrou violações nos
cenários de dashboard e configurações desktop/mobile. Capturas foram inspecionadas.
Não foram adicionadas dependências de produção nesta correção. O auditor estático
premium mantém um falso positivo revisado sobre a ação nativa popoverTarget, descrito
em [UX-CONTRACT.md](UX-CONTRACT.md); o lint do documento de design tem zero erros e
sete avisos de tokens descritivos sem referência no próprio documento.

## O que fica fora do MVP

Cartões/faturas/parcelamentos, Open Finance, investimentos, metas, IA e equipes
continuam fora desta versão. Não implementar SMTP ou 2FA próprio por decisão do
responsável. Não declarar a aplicação publicada ou pronta para usuários reais
com as pendências externas acima ainda abertas.
