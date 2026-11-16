# Estado do MVP — 16/11/2026

**Atualização de release:** rotação JWT concluída e Google homologado conforme
confirmação do proprietário em 16/11/2026. Auditoria e homologação locais encerradas
nos limites registrados. Restam revisão/commits manuais, identificação final e CI
do novo SHA; nada foi publicado automaticamente. Celular fora desta tarefa.

## Entrega atual

A homologação financeira local foi concluída com **39/39 cenários reais**: Next.js,
BFF, Go, C#, PostgreSQL e MySQL, dois usuários descartáveis e reinicialização dos
cinco serviços. Três bugs de edição do histórico arquivado foram reproduzidos e
corrigidos. A regressão final não encontrou perda, duplicação indevida, divergência
de saldo ou acesso cruzado nos cenários executados.

A R4 da revisão publicada **51d757b** passou nos cinco jobs. A rodada final local
passou em **39/39 financeiros, 17/17 segurança, 64/64 C#/MySQL, 19/19 web**, além de
Go/PostgreSQL, builds, auditorias de dependências, configuração e backup/restauração.
As novas correções incluem Auth e permanecem sem commit/push; não estão cobertas
pelo run remoto anterior. O agente não acessou Google real; o aceite manual foi
confirmado pelo proprietário na preparação de release, sem repetir o fluxo.

**Aceite local de segurança concluído:** SEC-04 tratada por rotação autorizada de
desenvolvimento, backup privado e comparação histórica negativa. Regressão
direcionada 1/1 aprovada; somente a Auth API foi recriada. Os registros históricos
abaixo de autorização pendente antecedem esse tratamento.
[Relatório final](docs/relatorios/SECURITY_AUDIT_V1.md).

Resultado, valores e evidências:
[HOMOLOGACAO_FINANCEIRA_1_0.md](docs/relatorios/HOMOLOGACAO_FINANCEIRA_1_0.md).
O [mapa da 1.0](MVP_1_0.md) separa o fechamento local da publicação futura;
[SUAS_ETAPAS.md](SUAS_ETAPAS.md) registra inventário e comandos manuais. Não houve
deploy nem criação de tag; teste em aparelho físico está fora desta tarefa.

| Sprint | Implementação e evidência | Pendência para liberação |
| --- | --- | --- |
| 1 — Google | OIDC com authorization code, PKCE, state, nonce, e-mail verificado e sessão JWT; protocolo local testado e homologação real confirmada pelo proprietário | Somente configuração/aceite do destino quando houver publicação |
| 2 — Migração de acesso | ExternalLogins por provedor/sub; vínculo com prova de posse preserva Users.Id; GoogleOnly encerra fluxos locais e suas telas; sessões anteriores são revogadas | Validar migração dos usuários reais antes do corte definitivo |
| 3 — Segurança | CSP com nonce, Origin, limites de acesso, IP do proxy autenticado, processos sem root e pacotes corrigidos; EF Core 10 LTS + Microting compatível | Monitorar atualizações pelo CI; suporte EF 9 resolvido |
| 4 — Configuração | Composes consolidados; MySQL 8.4 LTS em produção/testes; segredos externos e usuários distintos de migração/execução | Configurar domínio e segredos privados do destino |
| 5 — CI | Os cinco jobs passaram no run 43716980303 de 51d757b | Reexecutar CI para a próxima revisão; a R4 publicada está concluída |
| 6 — Backup | Dumps dos dois bancos, janela consistente, checksum, retenção protegida e restauração descartável testada, inclusive identidade Google e saldo | Instalar agenda e cópia externa criptografada no servidor final |
| 7 — Publicação | Imagem standalone e homologação financeira local real 39/39; persistência e isolamento conferidos | Revisão/CI da nova candidata; hospedagem e aparelho físico fora desta tarefa |

Guias: [DEPLOY.md](DEPLOY.md) e [OPS.md](OPS.md). Contratos visuais e de interação:
[DESIGN.md](DESIGN.md) e [UX-CONTRACT.md](UX-CONTRACT.md).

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

Na Auth API, `GET /api/v1/auth/providers` informa as opções habilitadas; no frontend,
o caminho existente é `/api/auth/providers`. O BFF usa o mesmo caminho público de
callback da Auth API: `/api/v1/auth/google/callback`. Cookies transitórios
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
Hybrid existe para a transição e testes. A checagem de 13/11/2026 confirmou Google e
login local habilitados no ambiente atual, preservando o acesso durante a transição.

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

## Verificações da entrega inicial — histórico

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

## Refinamento de UI/UX — 13/11/2026

Esta etapa altera a interface e os testes do frontend. As rotas, os contratos das
APIs, os cookies e o protocolo de autenticação permanecem. Nenhum deploy foi feito.

- Login mantém a composição em duas colunas e cabe em 1366×768 e 1440×900;
  telas menores têm rolagem natural, sem contêineres de rolagem aninhados.
- A revisão mobile mantém marca e título completos em duas linhas, alinha o
  conteúdo ao topo com margens seguras e usa campos de 16px. O fundo de acesso
  tem iluminação mauve/lavanda perceptível e contornos elípticos estáticos em CSS.
  Chromium passou nas nove resoluções; WebKit com emulação de iPhone passou em
  320, 360, 375 e 390px e em paisagem, além de toque/teclado em viewport de 390×400.
  Esses testes não substituem a verificação em um aparelho físico com teclado virtual.
- As seis telas de acesso compartilham espaçamentos e feedback; o erro comum de
  login não deslocou o botão no teste. Fundo e superfícies preservam Manrope e mauve.
- A reserva de 60px para mensagens foi removida: os botões ficam próximos aos campos
  no celular e notebook. Na recuperação, Voltar fica à esquerda e o link do token à direita.
- Resultados de ações agora usam um único sistema de avisos no canto superior direito
  em acesso, painel e configurações. Erros têm botão de fechar; sucessos duram seis
  segundos, com pausa por hover/foco/aba oculta. Validação de campo continua inline.
  O teste [ui-toast.cjs](ops/ui-toast.cjs) passou em Chromium e WebKit em 1366×768,
  390×844 e 320×568, incluindo foco, modal, deduplicação, recuperação e axe. As falhas
  desse ensaio usam respostas controladas no navegador. Login e operações financeiras
  reais voltaram a passar com a conta descartável; TypeScript, 16 testes e build passaram.
  Não foi adicionada dependência para os avisos.
- O calendário visual substitui o popup nativo nos filtros e formulários financeiros.
  Digitação em dd/mm/aaaa, teclado, toque, Escape, Aplicar/Cancelar e intervalo
  permanecem compatíveis com payloads YYYY-MM-DD, sem converter a data pelo fuso.
- A sidebar compacta espaços decorativos em notebooks baixos. Transferências têm
  distância entre o aviso e o botão; valores financeiros extensos permanecem completos.
- A saudação usa primeiro nome quando fornecido pelo perfil. O perfil atual entrega
  apenas os dados existentes, sem nome; portanto a saudação real continua genérica.
  Não houve alteração na API para acrescentar esse campo.
- React DayPicker 10.0.2 é a única dependência direta adicionada nesta etapa.
  Seu JavaScript é carregado ao abrir o calendário; o recurso medido no build local
  transferiu aproximadamente 23 KB. Gráficos ocultos deixam de buscar dados, e o
  brilho dos cartões limita medidas e atualizações a um quadro de animação.

TypeScript, os 16 testes do frontend e o build de produção passaram. Chromium
verificou nove resoluções de 320×568 a 1920×1080, incluindo 1280×720 e 1366×768.
Também passou o reflow equivalente a zoom de 125% e 150% (redução do viewport CSS,
sem simular o zoom da interface do navegador) e o toque emulado. Datas foram
verificadas em diferentes fusos, incluindo seleção touch em Pacific/Auckland.

Login local, criação/arquivamento de conta, lançamento, histórico, transferência
e logout passaram com uma conta descartável. Os testes de layout verificaram
valores em bilhões, configurações e navegação em telas baixas; capturas foram
inspecionadas. Axe não encontrou violações nos estados exercitados de acesso,
calendário, dashboard, transferências e configurações; isso não é certificação WCAG.
O consentimento e o login real no Google continuam sendo uma verificação manual.
Não foram usados dados de contas pessoais nos testes.

Os comandos reproduzíveis estão em [OPS.md](OPS.md). O auditor estático mantém o
falso positivo de popoverTarget já descrito em [UX-CONTRACT.md](UX-CONTRACT.md).
A auditoria dessa revisão visual apontava cinco avisos na cadeia Swagger. A correção
posterior de R1 eliminou os moderados; o resultado atual está descrito abaixo.

## Fechamento técnico da candidata — 14 e 15/11/2026

- R1: Swagger UI 5.35.0 e override restrito de minimatch 11.0.8. Instalação limpa,
  TypeScript, 19 testes, build e `npm audit --audit-level=moderate` passaram. Restam
  três avisos baixos de deepmerge sem correção upstream publicada na consulta.
  [Decisão e residual](docs/decisoes/002-swagger-dependencies.md).
- Swagger abre a especificação e executa leitura pelo BFF com 401 controlado quando
  não há sessão; a tela de acesso continua funcional.
- R2: dez novos cenários e 37 testes totais C#/MySQL passaram. Preservação de hash/ID,
  normalização, tickets ausentes/expirados/reutilizados, tentativas, cookies e logout
  foram verificados em dados descartáveis. O aceite com Google real permanece manual.
- R3: verificador confere arquivos necessários e submódulo, protege arquivos privados
  e recusa release com alterações não registradas. Metadados do Windows e cache
  incremental foram removidos da candidata e ignorados.
- R4/R6: testes Go/PostgreSQL, auditorias Go/NuGet, configuração e scripts passaram;
  o ensaio confirmou usuários sem DDL, GoogleOnly sem SMTP e restauração de
  identidade, ID e saldo de R$ 124,45 em bancos descartáveis.
- A Auth API foi confirmada como pública para leitura do CI. A candidata foi
  publicada pelo responsável depois desta preparação; a revalidação R4 está abaixo.

A execução está em [MVP_1_0.md](MVP_1_0.md). Os passos manuais atualizados ficam em
[SUAS_ETAPAS.md](SUAS_ETAPAS.md), incluindo a publicação ordenada da correção do
submódulo antes do monorepo. O changelog é de candidata, sem tag final nem deploy.

## Revalidação R4 após integração — 15/11/2026

O run 43687013428 de f41ac57 confirmou web, finance e configuration aprovados;
auth teve 12 testes aprovados/25 falhas e operations terminou em 139. A integração
trouxe Pomelo 9 para EF Core 10 e duplicou MySqlConnector. A tentativa local de
Pomelo 10.0.14 também foi reproduzida com NU1102, pois esse pacote não está publicado.

A configuração final usa Microting.EntityFrameworkCore.MySql 10.0.14, EF Core
10.0.15, health check 10.0.15 e uma referência MySqlConnector 2.6.2. NU1504/NU1608
agora são tratados como erros; quatro asserções xUnit foram ajustadas sem mudar
as verificações de cookies. Restore estrito, build com zero warnings/erros, 37/37
testes e auditoria de pacotes diretos/transitivos passaram. O ensaio operacional
também passou, preservando identidade, ID e saldo na restauração descartável.

Os cinco jobs foram revisados, sem alteração do workflow. O responsável publicou
a correção, e o run 43716980303 de 51d757b terminou com os cinco jobs aprovados.
Essa R4 está concluída; as novas correções financeiras desta homologação ainda
estão sem commit/push e não fazem parte daquele run.
O agente não fez commit, push, merge ou deploy. Evidências, inventário e comandos:
[R4_AUTH_DEPENDENCIAS.md](docs/relatorios/R4_AUTH_DEPENDENCIAS.md).

## Homologação financeira local — 15/11/2026

FIN-01/FIN-02 corrigem o 404 ao editar lançamentos que conservam categoria/conta
arquivada. FIN-03 corrige Salvar alterações desabilitado quando não há contas ativas.
Criar com recurso arquivado, reatribuir para ele e acessar dados de outro usuário
continuam recusados. As regressões cobrem esses limites, incluindo 24 ataques por
IDs entre os dois usuários, replay concorrente e disputa por saldo.

Os 39 cenários passaram com dados reais descartáveis. Os 20 lançamentos brutos
(3 excluídos logicamente), 2 transferências, 5 contas e 22 chaves concluídas foram
conciliados independentemente. O razão financeiro permaneceu idêntico após reiniciar
Next.js, Go, C#, MySQL e PostgreSQL; os dois usuários mantiveram suas sessões e dados.
Os serviços e volumes principais não foram modificados.

O frontend mantém o design aprovado. A alteração visual está restrita ao estado
habilitado do botão em edição; TypeScript, 19 testes web e build passaram. O auditor
estático UI conserva apenas o falso positivo conhecido do popoverTarget, registrado
no contrato. Evidências e matriz completa:
[HOMOLOGACAO_FINANCEIRA_1_0.md](docs/relatorios/HOMOLOGACAO_FINANCEIRA_1_0.md).

## Auditoria final de segurança — 15/11/2026

FIN-01/02/03 e SEC-01/02/03 revalidados. Corrigidos corpo/status de respostas Hybrid,
limite de troca de senha por identidade, refresh após troca de chave e erro 500 no
recadastro de identidade excluída. ID/hash, unicidade, sessões legítimas e dados
financeiros preservados; token inventado não revoga outra sessão. OIDC só com
provedor de teste; nenhum login real automatizado.

Os 17 cenários passaram com cinco serviços reais, e os 39 financeiros foram
reexecutados com conciliação antes/depois de reiniciar os serviços. A restauração
isolada conservou identidade, ID e R$ 124,45; usuários de execução sem DDL. Nenhum
volume removido e serviços principais sem reinício durante os testes.

Permanece um advisory baixo de deepmerge propagado por três pacotes; sem moderados,
altos ou críticos nos feeds de dependências consultados. O achado alto de segredo
ativo é separado dos resultados desses scanners. Ver
[REVISAO_AUTENTICACAO_V1.md](docs/relatorios/REVISAO_AUTENTICACAO_V1.md) e
[SECURITY_AUDIT_V1.md](docs/relatorios/SECURITY_AUDIT_V1.md).

## O que fica fora do MVP

Cartões/faturas/parcelamentos, Open Finance, investimentos, metas, IA e equipes
continuam fora desta versão. Não implementar SMTP ou 2FA próprio por decisão do
responsável. Não declarar a aplicação publicada ou pronta para usuários reais
com as pendências externas acima ainda abertas.
