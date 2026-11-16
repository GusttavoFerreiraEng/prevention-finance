# Homologação financeira integrada — Prevention Finance 1.0

**Preparação de release — 16/11/2026:** 39/39 e evidências preservados, sem nova
execução. A pendência local SEC-04 citada no histórico foi tratada pela rotação
autorizada e regressão específica; [registro final](SECURITY_AUDIT_V1.md).
Homologação Google confirmada pelo proprietário. Celular e ambiente hospedado
permanecem fora desta tarefa; CI do próximo SHA ainda depende da publicação manual.

Data: 15/11/2026. **Resultado final: aprovado no escopo financeiro local.**
Foram executados **39 cenários: 39 aprovados, 0 reprovados na regressão final**.
Três defeitos de gravidade média foram reproduzidos, corrigidos e revalidados.

Base publicada do monorepo: `51d757be4c6fbe3bec7d7a1de6c906cc6a558474`.
HEAD da Auth API: `e792c8b88d9993109687b9b15493cae3fe2303d6`. Na rodada inicial
não houve mudança Auth; a revalidação final abaixo usa também as correções locais
de segurança do submódulo. Tudo permanece sem commit/push.

**Revalidação após segurança: 39/39 novamente aprovados**, com as fontes finais,
64 testes C#, 17 integrados de segurança, 19 web e ensaio operacional aprovados.
O aceite financeiro é independente da pendência de rotação da chave local exposta,
descrita em [SECURITY_AUDIT_V1.md](SECURITY_AUDIT_V1.md).

## Ambiente e limites da execução

- Next.js em imagem standalone de produção, BFF real, API Go real e Auth API C# real.
- MySQL 8.4 e PostgreSQL 16 próprios do projeto de teste.
- Dois usuários novos @example.test, senhas aleatórias e sessões JWT emitidas pela API.
- Cadastro/confirmacão/login reais. O código de confirmação foi consultado somente
  no MySQL descartável para preparar as contas; SMTP não foi homologado.
- Auth em Development/Hybrid nesse ambiente. Não houve alteração nem automação do Google.
- Sem page.route, resposta financeira interceptada, autenticação financeira simulada
  ou dados fictícios inseridos no ambiente principal.
- Projeto Docker exclusivo, sem portas publicadas, com volumes próprios; os cinco
  serviços e os dois bancos foram reiniciados de forma controlada.
- IDs e instantes de inicialização dos contêineres principais comparados: iguais.
  A execução inicial descartou seus recursos; a rodada final usou
  AUDIT_KEEP_RESOURCES=1, parou os serviços próprios e preservou todos os volumes.

Os registros são dados de teste realmente persistidos. Descrições QA e valores abaixo
não representam o banco do responsável. Cookies, senhas, códigos e chaves permanecem
em arquivos privados ignorados pelo Git; não são reproduzidos neste relatório.

## Cobertura anterior e lacunas fechadas

| Fluxo | Cobertura anterior | Cobertura integrada adicionada |
| --- | --- | --- |
| Contas | Criar/arquivar no navegador; edição coberta na API | Criar, editar nome/tipo, saldo inicial, arquivar e histórico, inclusive zero contas ativas |
| Categorias | Backend; percurso visual parcial | Categorias padrão sem duplicar, criar receita/despesa, editar nome, arquivar e conservar referências |
| Receitas/despesas | Despesa básica pela interface; regras no Go | Receita, centavos, edição de valor/conta/categoria/data/tipo, exclusão lógica e recálculo |
| Histórico | Backend e listagem básica | Pesquisa, filtros combinados, período, destino de transferência, vazio, ordenação e paginação |
| Transferências | Backend e operação básica pela interface | Saldo insuficiente, replay sequencial/concorrente, conflito de payload e competição por saldo |
| Isolamento | Go com validador de autenticação controlado | Dois usuários autenticados pelo C# real, BFF e Go, 24 tentativas cruzadas recusadas |
| Persistência | Logout básico e ensaio operacional anterior | Logout/relogin, revogação do cookie antigo, reinício dos cinco serviços e comparação dos dois bancos |

## Bugs reproduzidos e correções

### FIN-01 — Categoria arquivada bloqueava edição de lançamento existente

**Gravidade: média.**

Reprodução: criar categoria/despesa, arquivar a categoria, abrir Editar lançamento
e alterar somente a descrição. Esperado: salvar conservando a categoria histórica.
Obtido antes: PATCH retornava **404 Registro não encontrado** no cenário F23.

Causa: lockCategory exigia archived_at nulo inclusive quando o lançamento
mantinha a categoria original. Correção em
[transactions.go](../../services/finance-api/cmd/api/transactions.go):
a categoria histórica pode ser conservada quando ID e tipo permanecem iguais.
A atribuição de outra categoria arquivada e a criação de novos movimentos com ela
continuam recusadas. O valor original do ID é copiado antes de aplicar o PATCH
para que a comparação não dependa de um ponteiro alterado pelo JSON.

Evidência anterior: pasta privada
.local-backups/financial-e2e/prevention-e2e-20261115141550-67415,
results.json/F23 e failure-F23-A.png. F23/F27 passaram na regressão final.

### FIN-02 — Conta arquivada bloqueava edição do histórico

**Gravidade: média.**

Reprodução: registrar despesa em uma conta, arquivá-la e editar a descrição
mantendo a mesma conta. Esperado: 200 com saldo preservado. Obtido antes:
**404**, reproduzido em TestFinancialIntegration antes da correção.

Causa: lockAccount exigia conta ativa em toda edição. Correção:
[transactions.go](../../services/finance-api/cmd/api/transactions.go) aceita conservar
a conta original do lançamento. Novas referências arquivadas continuam proibidas;
[transfers.go](../../services/finance-api/cmd/api/transfers.go) exige contas ativas.
A condição de usuário permanece em todas as consultas.

Evidências: .local-backups/financial-e2e/regression-before.log,
regression-after.log e cenários F24–F27/F29 finais.
A regressão também move o lançamento para conta ativa e confirma que não é possível
reatribuí-lo à conta arquivada, além de recusar a edição por outro usuário.

### FIN-03 — Formulário impedia salvar histórico sem nenhuma conta ativa

**Gravidade: média.**

Reprodução: arquivar todas as contas de um usuário, abrir um lançamento existente
e editar a descrição. Esperado: Salvar alterações habilitado. Obtido antes:
botão desabilitado, **false != true**, no ensaio direcionado F35.

Causa: o botão usava a ausência de contas ativas como bloqueio tanto de criação
quanto de edição. Correção em
[finance-forms.tsx](../../apps/web/src/components/finance-forms.tsx):
esse bloqueio aplica-se à criação; busy continua bloqueando os dois fluxos.
O componente, validação, feedback, layout e tokens existentes foram preservados.

Evidência anterior: pasta privada
.local-backups/financial-e2e/prevention-e2e-20261115143704-107152,
results.json/F35 e failure-F35-B.png.
Na execução final F35 salvou o histórico com todas as contas de B arquivadas;
o saldo disponível permaneceu zero e os valores das contas foram conservados.

## Matriz executada — regressão final

Valores monetários dos resultados estão em centavos quando a chave termina com
_cents; resumos em texto que indicam R$ estão em reais. “Conforme esperado” significa
que as asserções do cenário foram executadas e passaram, não apenas inspeção estática.

| ID | Cenário | Esperado | Obtido | Resultado |
| --- | --- | --- | --- | --- |
| F01 | Duas sessões reais e estado financeiro inicial | Usuários distintos; zero contas e saldos | {"users":2,"balance_A":0,"balance_B":0} | ✅ |
| F02 | Criar contas e saldos iniciais pela interface | A: 100000 + 20000 + 0; B: 50000 + 10000 centavos | {"A":{"balance_cents":120000,"income_cents":0,"expense_cents":0,"net_cents":0},"B":{"balance_cents":60000,"income_cents":0,"expense_cents":0,"net_cents":0}} | ✅ |
| F03 | Editar nome e tipo de conta | Saldo inicial e saldo atual preservados | Saldo 1200.00; receitas 0.00; despesas 0.00 (R$) | ✅ |
| F04 | Categorias padrão e personalizadas pela interface | Padrões sem duplicar; categorias de receita/despesa e proprietários distintos | {"defaults":7,"custom_A":3,"custom_B":1} | ✅ |
| F05 | Editar categoria | Nome atualizado, tipo e vínculos preservados | Conforme esperado | ✅ |
| F06 | Criar receita pela interface | 250000 centavos adicionados à conta A Principal | Saldo 3700.00; receitas 2500.00; despesas 0.00 (R$) | ✅ |
| F07 | Criar despesa com centavos pela interface | 12345 centavos subtraídos sem arredondamento indevido | Saldo 3576.55; receitas 2500.00; despesas 123.45 (R$) | ✅ |
| F08 | Editar valor e descrição | Despesa substituída por 15001 centavos; sem novo lançamento | Saldo 3549.99; receitas 2500.00; despesas 150.01 (R$) | ✅ |
| F09 | Editar conta, categoria e data de lançamento | Origem devolve o valor; destino recebe a despesa; data civil dia 07 | Saldo 3549.99; receitas 2500.00; despesas 150.01 (R$) | ✅ |
| F10 | Trocar tipo de lançamento | Despesa passa a receita e depois volta; totais recalculados | Saldo 3549.99; receitas 2500.00; despesas 150.01 (R$) | ✅ |
| F11 | Exclusão lógica pela interface e repetição pela API | Saldo recomposto uma única vez; registro deixa o histórico | Saldo 3700.00; receitas 2500.00; despesas 0.00 (R$) | ✅ |
| F12 | Despesas independentes dos dois usuários | A e B mantêm seus próprios saldos e categorias | {"A":{"balance_cents":350000,"income_cents":250000,"expense_cents":20000,"net_cents":230000},"B":{"balance_cents":58889,"income_cents":0,"expense_cents":1111,"net_cents":-1111}} | ✅ |
| F13 | Transferência pela interface | 50000 centavos entre contas próprias; total/receitas/despesas invariáveis | Saldo 3500.00; receitas 2500.00; despesas 200.00 (R$) | ✅ |
| F14 | Transferência sem saldo pela interface | 409 com feedback; nenhuma retirada/adicional parcial | Saldo 3500.00; receitas 2500.00; despesas 200.00 (R$) | ✅ |
| F15 | Idempotência de lançamento e transferência no BFF | Repetições sequenciais/concorrentes retornam o mesmo ID; payload diferente retorna 409 | Saldo 3500.00; receitas 2500.00; despesas 200.00 (R$) | ✅ |
| F16 | Isolamento da chave de idempotência por usuário | B pode usar a mesma chave de A em uma operação própria sem compartilhar registros | Saldo 588.88; receitas 0.00; despesas 11.12 (R$) | ✅ |
| F17 | Lançamento fora do período corrente | Saldo disponível inclui todas as datas; indicadores mensais não incluem o mês anterior | Saldo 3507.77; receitas 2500.00; despesas 200.00 (R$) | ✅ |
| F18 | Filtro de período e indicadores pela interface | Período anterior mostra receita de 777 centavos sem alterar saldo disponível | Saldo 3507.77; receitas 2500.00; despesas 200.00 (R$) | ✅ |
| F19 | Filtros combinados de histórico | Tipo/conta/categoria/pesquisa retornam somente a despesa mantida | {"total":1} | ✅ |
| F20 | Filtro de transferência por conta de destino | Transferência encontrada pela conta recebedora; despesa não é misturada | {"total":1} | ✅ |
| F21 | Busca sem resultados | Estado vazio real e sem erros | Conforme esperado | ✅ |
| F22 | Arquivar categoria com histórico | Não aparece nas novas escolhas; referências e despesas anteriores são preservadas | Conforme esperado | ✅ |
| F23 | Editar lançamento mantendo categoria arquivada | Edição de descrição permitida sem trocar a categoria histórica | Saldo 3507.77; receitas 2500.00; despesas 200.00 (R$) | ✅ |
| F24 | Arquivar conta com histórico | Saldo sai do disponível, mas receitas e histórico anteriores permanecem | Saldo 3507.77; receitas 2550.00; despesas 200.00 (R$) | ✅ |
| F25 | Editar lançamento mantendo conta arquivada | Descrição editável sem transferir o lançamento para outra conta | Saldo 3507.77; receitas 2550.00; despesas 200.00 (R$) | ✅ |
| F26 | Excluir lançamento de conta arquivada | Exclusão lógica e recálculo sem alterar o total das contas ativas | Saldo 3507.77; receitas 2500.00; despesas 200.00 (R$) | ✅ |
| F27 | Proibir novos movimentos em recursos arquivados | Novas operações e troca para referência arquivada recusadas sem reservar chave | Saldo 3507.77; receitas 2500.00; despesas 200.00 (R$) | ✅ |
| F28 | Paginação e ordenação pela interface | Duas páginas sem repetição/omissão; ordenação crescente e decrescente | {"first":10,"second":5,"total":15} | ✅ |
| F28b | Transferências concorrentes com chaves distintas | Uma transferência aprovada e outra recusada por saldo; nenhuma retirada parcial | Saldo 3507.89; receitas 2500.12; despesas 200.00 (R$) | ✅ |
| F29 | Autorização cruzada no BFF e diretamente na API Go | IDs de A recusados para B com 404; saldos dos dois usuários inalterados | {"denied":24,"A":{"balance_cents":350789,"income_cents":250012,"expense_cents":20000,"net_cents":230012},"B":{"balance_cents":58888,"income_cents":0,"expense_cents":1112,"net_cents":-1112}} | ✅ |
| F30 | BFF sem sessão e origem cruzada | Leitura anônima retorna 401; escrita cross-site retorna 403 | {"anonymous":401,"cross_origin":403} | ✅ |
| F31 | Validações financeiras e chave obrigatória | Sem chave: 400; valor negativo: 422; sem modificação parcial | Saldo 3507.89; receitas 2500.12; despesas 200.00 (R$) | ✅ |
| F32 | Dashboard real, análises e isolamento visual | Valores do modelo exibidos completos; nenhum dado A na interface B | {"A":{"balance_cents":350789,"income_cents":250012,"expense_cents":20000,"net_cents":230012},"B":{"balance_cents":58888,"income_cents":0,"expense_cents":1112,"net_cents":-1112}} | ✅ |
| F33 | Logout, rejeição da sessão antiga e novo login | Dados persistidos e cookie antigo recusado pelo BFF/Go | {"users":2,"revoked_sessions":2} | ✅ |
| F34 | Interface financeira móvel com dados reais | Indicadores e histórico alcançáveis, sem overflow horizontal | Conforme esperado | ✅ |
| F35 | Editar histórico com todas as contas arquivadas | Zero contas ativas; lançamento histórico continua editável sem novo vínculo | Saldo 0.00; receitas 0.00; despesas 11.12 (R$) | ✅ |
| D01 | Conciliação independente dos dois bancos (before) | Sem órfãos; exclusão lógica e saldos iguais ao modelo | {"users":2,"accounts":5,"transactions":20,"soft_deleted":3,"transfers":2,"keys":22,"orphan_owners":0} | ✅ |
| P01 | Persistência após reiniciar Next, Go, C#, MySQL e PostgreSQL | Sessões emitidas anteriormente e todos os dados financeiros preservados | {"A":{"balance_cents":350789,"income_cents":250012,"expense_cents":20000,"net_cents":230012},"B":{"balance_cents":0,"income_cents":0,"expense_cents":1112,"net_cents":-1112},"valid_sessions":2} | ✅ |
| D02 | Conciliação independente dos dois bancos (after) | Sem órfãos; exclusão lógica e saldos iguais ao modelo | {"users":2,"accounts":5,"transactions":20,"soft_deleted":3,"transfers":2,"keys":22,"orphan_owners":0} | ✅ |

## Conciliação e persistência

- 2 usuários, 5 contas, 20 lançamentos brutos, 3 exclusões lógicas, 2 transferências
  e 22 registros concluídos de idempotência.
- Zero proprietários financeiros órfãos; contas, categorias, lançamentos e
  transferências conferidos contra o proprietário correspondente.
- Valores, tipo, descrição, data civil, conta, categoria e exclusão conferidos
  entre modelo dos cenários e linhas reais do PostgreSQL.
- Saldos calculados independentemente em JavaScript a partir das linhas brutas,
  comparados com account_balances, respostas das APIs e indicadores na interface.
- A: disponível **R$ 3.507,89**, receitas do período **R$ 2.500,12**, despesas
  **R$ 200,00**, resultado **R$ 2.300,12**.
- B: **R$ 588,88** nas contas antes de arquivá-las; disponível **R$ 0,00** após
  arquivar ambas, preservando os saldos arquivados e despesas de **R$ 11,12**.
- Dois logouts invalidaram as sessões antigas no BFF e no Go; novo login preservou
  o conteúdo. Depois do reinício, as duas sessões emitidas anteriormente continuaram válidas.
- Os snapshots financeiros antes/depois do reinício têm o mesmo SHA-256:

```text
3da2b5d4d0cf7a204b41299d0a37a2826139b98b7e887379c02b505b71817862
```

SHA-256 do results.json final:

```text
726441b3614fc80404f390d39022f349f19b3ab64b55bda21ee95bf58c8eeb06
```

## Comandos e evidências

```sh
# Homologação completa, executada com exit code 0:
bash ops/test-financial-e2e.sh

# Reprodução direcionada de FIN-03 antes da correção, exit code 1 esperado:
E2E_SCENARIO=archived-only bash ops/test-financial-e2e.sh

# Regressão Go/PostgreSQL, exit code 0 depois das correções:
docker compose -p prevention-e2e-regression -f compose.test.yaml --profile test run --build --rm finance-tests

# Verificação web isolada, exit code 0:
docker build --target build -t prevention-financial-web-check -f apps/web/Dockerfile apps/web
docker run --rm prevention-financial-web-check sh -c 'npm run lint && npm test'
```

A execução final está em
.local-backups/financial-e2e/prevention-e2e-20261115144005-112121:

- results.json: 39 resultados esperados/obtidos e duração de cada cenário.
- ledger-before.json e ledger-after.json: razão financeiro reconciliado.
- users-before.json e users-after.json: IDs das duas identidades descartáveis.
- main-before.txt e main-after.txt: proteção dos serviços principais.
- restart.log, build-*.log e exit-code.txt (0).
- dashboard-A.png, dashboard-mobile-A.png, analises-A.png,
  transferencia-recusada.png, historico-arquivado-editavel.png e apos-reinicio-A.png.

Inspecionei as capturas do dashboard móvel e da edição com todas as contas arquivadas.
Atalhos locais para as evidências desta execução:

- [Resultados dos 39 cenários](../../.local-backups/financial-e2e/prevention-e2e-20261115144005-112121/results.json).
- [Dashboard móvel com dados reais de teste](../../.local-backups/financial-e2e/prevention-e2e-20261115144005-112121/dashboard-mobile-A.png).
- [Edição histórica sem contas ativas](../../.local-backups/financial-e2e/prevention-e2e-20261115144005-112121/historico-arquivado-editavel.png).
- [Razão antes](../../.local-backups/financial-e2e/prevention-e2e-20261115144005-112121/ledger-before.json) e [depois do reinício](../../.local-backups/financial-e2e/prevention-e2e-20261115144005-112121/ledger-after.json).

Esses links apontam para evidências locais ignoradas pelo Git. Arquivos de sessão, fixture e environment
contêm material privado de teste e não devem ser anexados a issues ou commits.

Uma tentativa inicial falhou por seletor do teste, ajustado na suíte. Ela não foi
contabilizada como bug do produto. Houve ainda uma execução intermediária de
38 cenários aprovada antes de acrescentar a condição de todas as contas arquivadas.

## Regressão, CI e auditoria

| Verificação | Resultado real |
| --- | --- |
| Nova suíte financeira integrada | 39/39, exit 0 |
| Go/PostgreSQL após correções | cmd/api, internal/auth e internal/finance aprovados |
| TypeScript | Aprovado |
| Testes frontend | 19/19 |
| Build standalone | Aprovado |
| Composição E2E e sintaxe shell | Aprovadas |
| Serviços principais | Identidade/início preservados |
| Auditoria UI estática strict | Exit 1 apenas pelo falso positivo conhecido de popoverTarget |

O achado estático é affordance.actionless-button em HeaderPopover, já descrito em
[UX-CONTRACT.md](../../UX-CONTRACT.md). Não houve novo achado. A ação nativa de
período foi exercitada de verdade no F18. O relatório bruto permanece em
.local-backups/financial-e2e/premium-audit.json; não foi ocultado nem suprimido.

A **R4 da revisão publicada foi aprovada nos cinco jobs**:
[run 43716980303](https://github.com/GusttavoFerreiraEng/prevention-finance/actions/runs/43716980303),
SHA 51d757b: web, auth, finance, configuration e operations, todos success.
Esse run não inclui as novas correções financeiras ainda sem commit.

Na homologação inicial não foram repetidos os testes C#/backup então inalterados.
Na rodada final de segurança, a Auth foi alterada e revalidada em **64/64**; também
passaram novamente auditorias, Go/PostgreSQL, web/build e backup/restauração.
Depois de registrar manualmente as alterações, o CI poderá validar a nova revisão.

## Arquivos e arquitetura

- Novos: [compose.e2e.yaml](../../compose.e2e.yaml),
  [test-financial-e2e.sh](../../ops/test-financial-e2e.sh) e
  [financial-e2e.cjs](../../ops/financial-e2e.cjs).
- Produção: transactions.go, transfers.go e uma condição de botão em finance-forms.tsx.
- Regressão: [integration_test.go](../../services/finance-api/cmd/api/integration_test.go).
- Contrato/manifests: UX-CONTRACT.md e premium-ui.json apontam para a validação isolada.
- Documentação: este relatório, MVP_1_0.md, MVP_STATUS.md, OPS.md e SUAS_ETAPAS.md.

A sobreposição reutiliza compose.test.yaml. Volumes exclusivos substituem tmpfs
somente no E2E para reiniciar os bancos sem perder fixtures. Na execução final,
AUDIT_KEEP_RESOURCES=1 preservou inclusive os volumes de teste. Nenhum volume
principal é anexado ao ambiente de teste ou removido.
Nas correções financeiras não houve mudança de arquitetura, contrato financeiro,
dependência, Google, schema ou migração. As respostas genéricas da Auth na rodada
de segurança são uma mudança explícita de contrato descrita no relatório próprio.

## Revalidação final após as correções de segurança

Execução de 15/11/2026:
`.local-backups/financial-e2e/prevention-e2e-20261115233937-119902/`, exit **0**.
Os **39 casos da matriz acima foram reexecutados e passaram**, incluindo F23–F27/F35,
24 recusas cruzadas de F29, replay/concorrência, dois logouts e novo login,
persistência das duas sessões após reiniciar os cinco serviços e conciliação dos bancos.

- 2 usuários, 5 contas, 20 lançamentos, 3 exclusões lógicas, 2 transferências,
  22 chaves concluídas e zero proprietários órfãos.
- A: disponível 350789, receitas 250012, despesas 20000, resultado 230012 centavos.
- B: disponível zero após arquivar as contas, despesas históricas 1112 centavos;
  os saldos arquivados permanecem preservados.
- SHA-256 do razão antes/depois: `7d7675bb27f60623a615066baf083c503ccc0454bbc214260a0b5659e14c310b`.
- SHA-256 do results.json: `8866d1514ccde60716cd675ba8d4dfcde701236caa13b85bc109714356bd9355`.
- IDs/inícios dos serviços principais iguais antes/depois; **nenhum volume removido**.

Comando desta rodada:

```sh
AUDIT_KEEP_RESOURCES=1 bash ops/test-financial-e2e.sh
```

[Resultados finais](../../.local-backups/financial-e2e/prevention-e2e-20261115233937-119902/results.json)
e [razão após reinício](../../.local-backups/financial-e2e/prevention-e2e-20261115233937-119902/ledger-after.json).
Segredos/arquivos de sessão continuam privados. Nenhum fluxo financeiro final usa mocks.
O novo contrato público de cadastro/reenvio é genérico; os endpoints, IDs e contratos
financeiros foram preservados. A pendência alta SEC-04 impede o aceite global de
segurança enquanto a rotação local não for confirmada e verificada.

## Veredito e pendências

**Sem bloqueador financeiro local conhecido ao final desta execução.**
O critério financeiro passou nas evidências acima: sem perda de dados, duplicação
indevida, inconsistência de saldo ou acesso entre usuários nos cenários exercitados.

Ficam fora deste aceite: cliente Google real, dispositivo físico/teclado virtual,
outras condições de carga, ambiente externo e publicação. A emulação não é teste de
aparelho físico; este relatório não declara o MVP publicado nem uma certificação
geral de segurança/acessibilidade. Não foi criada a tag 1.0.0 nem feito commit/push/deploy.

