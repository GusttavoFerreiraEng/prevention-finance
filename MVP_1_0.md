# Mapa de conclusão da versão 1.0

Atualizado em 15/11/2026. Este documento acompanha a execução das etapas: distingue
o que passou localmente do aceite que depende do Google real, do GitHub e do servidor final.

## Objetivo da versão

Entregar controle financeiro pessoal com acesso Google, contas, categorias,
receitas, despesas, transferências, histórico e dashboard, com dados isolados por
usuário e operação recuperável. O deploy continua manual pelo responsável.

O núcleo funcional e a preparação técnica local desse escopo estão implementados.
O trabalho restante se concentra no aceite com Google real, publicação dos fontes/CI,
configuração do destino, operação e liberação manual.

**Implementado** significa encontrado no código. **Validado localmente** refere-se
aos testes já realizados ou à checagem atual indicada. Configurações externas sem
evidência neste ambiente ficam **a confirmar**, mesmo que já tenham sido feitas fora dele.

## O que está entregue

| Área | Implementação existente | Evidência |
| --- | --- | --- |
| Contas | Criação, listagem, edição, arquivamento, saldo inicial e saldo atualizado | [accounts.go](services/finance-api/cmd/api/accounts.go) |
| Categorias | Categorias padrão, criação, edição e arquivamento | [categories.go](services/finance-api/cmd/api/categories.go) |
| Receitas/despesas | Criação, edição e exclusão lógica, com valores em centavos | [transactions.go](services/finance-api/cmd/api/transactions.go) |
| Transferências | Operação atômica, contas do mesmo usuário, saldo suficiente e idempotência | [transfers.go](services/finance-api/cmd/api/transfers.go), [main.go](services/finance-api/cmd/api/main.go) |
| Histórico/dashboard | Filtros, pesquisa, paginação, indicadores, gráfico e categorias | [summary.go](services/finance-api/cmd/api/summary.go), [dashboard](apps/web/src/app/dashboard/page.tsx) |
| Sessões | JWT em cookie HttpOnly, refresh, expiração, logout e revogação | [SessionService.cs](services/auth-api/Services/SessionService.cs), [api.ts](apps/web/src/lib/api.ts) |
| Google | Login OIDC e vinculação preservando a identidade financeira | [GoogleAccountService.cs](services/auth-api/Authentication/GoogleAccountService.cs) |
| Interface | Navegação por seções, configurações, calendário, responsividade e avisos flutuantes | [DESIGN.md](DESIGN.md), [UX-CONTRACT.md](UX-CONTRACT.md) |
| Qualidade/operação | Testes de frontend e backends, migrações, composição de produção, backup e restauração | [workflow](.github/workflows/ci.yml), [OPS.md](OPS.md) |

TypeScript, os 19 testes do frontend, build, 37 testes C#/MySQL e testes Go/PostgreSQL
passaram na preparação atual. As auditorias Go e NuGet passaram. O ensaio operacional
confirmou privilégios mínimos e restauração dos dois bancos com identidade, ID e saldo
preservados. A imagem standalone também passou no navegador: CSP de produção,
acessibilidade, conta/lançamento/histórico, arquivamento, logout, responsividade e
Swagger indisponível (404). A revisão exata ainda precisa ser registrada/publicada
para que esses resultados sejam confirmados também no GitHub.

## Progresso da execução

| Etapa | Situação atual | O que ainda depende do responsável |
| --- | --- | --- |
| R1 | Concluída no critério do CI: Swagger 5.35.0, minimatch 11.0.8, instalação limpa, 19 testes, build e navegador passaram | Acompanhar os três alertas baixos residuais de deepmerge; não há correção upstream publicada na consulta |
| R2 | Matriz técnica passou: dez novos cenários, 37 testes totais; hash/ID preservados, normalização, tickets, bloqueio e revogação conferidos | Aceitar o vínculo com Google real e o acesso ao histórico; definir atendimento de usuários antigos sem prova de acesso antes do corte |
| R3 | Candidata f41ac57 e API 7586112 registradas/publicadas pelo responsável; correção R4 preparada localmente | Publicar a correção no submódulo e depois atualizar/publicar o ponteiro do monorepo |
| R4 | Run da candidata: web/finance/configuration verdes, auth/operations falharam após a integração das dependências; correção revalidada com 37/37, build sem warnings, auditoria e restauração aprovados | Conferir os cinco jobs na nova revisão após publicar a correção; ver relatório R4 |
| R5 | Composição e scripts de produção validados, sem publicar serviços | Domínio, servidor, segredos privados, consentimento/callback e HTTPS reais |
| R6 | Backup/restauração e permissões ensaiados em bancos descartáveis | Instalar agenda, cópia externa, alertas e definir RPO/RTO no destino |
| R7 | Imagem standalone construída e executada sem root; testes de navegador com CSP, integração financeira, acessibilidade e Swagger 404 passaram | Aceite no domínio/aparelho físico e deploy manual; versão final/tag somente após os critérios |

O roteiro específico das ações manuais está em [SUAS_ETAPAS.md](SUAS_ETAPAS.md).
`bash ops/check-release-tree.sh --worktree` passou; o modo `--require-clean`
recusa corretamente a revisão enquanto houver alterações sem registro.

## Verificações atuais e correções do diagnóstico antigo

- `GET http://localhost:3000/api/health`: **200**.
- `GET http://localhost:3000/api/auth/providers`: **200**, `google=true`, `local=true`.
  O ambiente local está em acesso híbrido; o sucesso do login Google real já foi
  informado pelo responsável. A configuração inicial local não é uma pendência nova.
- A composição de produção prevê GoogleOnly. O vínculo e a passagem dos usuários
  antigos para esse modo ainda precisam de aceite antes do corte.
- Existem alterações locais e arquivos novos ainda fora do commit atual. A Auth API
  é um submódulo separado; a revisão final precisa ser recuperável nos dois repositórios.
- O [run 43687013428](https://github.com/GusttavoFerreiraEng/prevention-finance/actions/runs/43687013428)
  da candidata f41ac57 falhou em auth e operations: o submódulo integrado tinha
  Pomelo 9 com EF 10 e referências duplicadas ao driver. A correção local usa
  Microting 10.0.14, EF 10.0.15 e MySqlConnector 2.6.2. Restore/build, 37 testes e
  ensaio operacional passaram novamente; o novo CI remoto depende da publicação.
  [Relatório R4 e inventário NuGet](docs/relatorios/R4_AUTH_DEPENDENCIAS.md).
- A auditoria npm inicial apontava cinco alertas e bloqueava o job web. Após R1,
  **não há alertas moderados, altos ou críticos**; restam três baixos relacionados
  a deepmerge. `npm audit --audit-level=moderate` passou, sem reduzir o nível do CI.
  A decisão e o residual estão em [002-swagger-dependencies.md](docs/decisoes/002-swagger-dependencies.md).

| Dependência apontada pela auditoria | Nível |
| --- | --- |
| `swagger-client` | Baixo, por deepmerge |
| `deepmerge` | Baixo |
| `swagger-ui-react` | Baixo |

O bloqueio moderado do CI foi resolvido; os avisos baixos permanecem registrados.
Não considerar a auditoria zerada nem aplicar o downgrade principal sugerido pelo npm.

## Critérios e pendências para liberar a 1.0

As linhas abaixo são critérios de fechamento. **Técnico** é trabalho que pode ser
preparado no repositório; **responsável** envolve suas contas, escolhas ou ambiente final.

| ID | Prioridade | O que falta | Responsável | Critério de conclusão |
| --- | --- | --- | --- | --- |
| R1 | P0 | Critério local concluído; acompanhar os três alertas baixos residuais | Técnico | Instalação limpa, TypeScript, testes, build e auditoria no nível exigido pelo CI passaram |
| R2 | P0 | Aceitar vínculo/histórico no Google real e resolver o acesso dos usuários antigos antes do corte | Responsável; matriz técnica passou | Casos controlados passaram; aceite real abaixo registrado e nenhum problema de perda/duplicação de identidade aberto |
| R3 | P0 | Registrar/publicar a correção R4 e o novo ponteiro do submódulo | Responsável; preparação técnica concluída | Checkout limpo recupera todos os arquivos necessários e o commit da Auth API; a revisão corresponde à testada |
| R4 | P0 | Obter CI verde para a revisão final nos jobs web, auth, finance, configuration e operations | Técnico + responsável pelas permissões do GitHub | Todos os jobs passam no GitHub, incluindo acesso ao submódulo quando privado |
| R5 | P0 | Preparar servidor, domínio, HTTPS, segredos privados e cliente Google do domínio final | Responsável; guias já disponíveis | Preflight passa; origem/callback corretos; apenas portas públicas planejadas; acesso no domínio HTTPS funciona |
| R6 | P0 | Ativar backup, cópia externa, restauração verificada e acompanhamento da operação | Responsável; scripts já disponíveis | Backup agendado e recente, cópia externa conferida, restauração testada, responsáveis e alertas definidos |
| R7 | P0 | Homologar a composição de produção e realizar o lançamento manual | Técnico apoia testes; responsável publica | Fluxo completo passa no domínio final, com versão identificada, plano de retorno e nenhum bug bloqueador conhecido |

### R2 — Casos de acesso que precisam de aceite

O relato de senha recusada exige distinguir dois tipos de conta:

- Uma conta criada só pelo Google tem senha nula por projeto; tentar entrar por
  senha deve ser recusado. Isso já está previsto no código.
- Uma conta local vinculada deve conservar seu hash de senha enquanto Hybrid estiver
  habilitado. A implementação do vínculo não substitui esse hash.

Critérios para fechar a homologação:

- [x] Conta local descartável entra antes de vincular, inclusive com caixa diferente e espaços no login.
- [x] Senha incorreta é recusada; a correta conclui a vinculação no provedor controlado.
- [x] ID interno e hash da senha permanecem após vincular.
- [ ] Contas, histórico e saldos conferidos após o vínculo com Google real.
- [x] Login pelo provedor controlado reutiliza a mesma conta, sem duplicação.
- [x] Login local continua aceitando a senha anterior em Hybrid.
- [x] Conta só Google é recusada no login local com mensagem genérica e sem sessão.
- [x] Ticket ausente/expirado/reutilizado, state inválido, bloqueio de tentativas e revogação da sessão conferidos em testes.
- [ ] Cancelamento e retorno pelo cliente Google real aceitos na revisão candidata.
- [ ] Usuários antigos sem senha lembrada nem sessão válida têm uma solução de acesso
  definida antes de encerrar Hybrid.
- [x] Backend GoogleOnly encerra os fluxos locais sem depender de SMTP; aceite visual no domínio final continua em R7.

Os testes automatizados de protocolo e as checagens de hash existem. O login e o
consentimento reais do Google dependem do responsável no navegador. Os relatos
anteriores ainda não devem ser classificados automaticamente como bug confirmado.

### R7 — Aceite integrado de produção

O frontend foi exercitado em `NODE_ENV=production`, usando os backends locais em
Hybrid. Separadamente, o ensaio operacional validou a Auth API em Production com
GoogleOnly e sem SMTP. Isso não equivale ao aceite completo no domínio HTTPS final.
As caixas abaixo pertencem a esse aceite final, por isso permanecem abertas.

- [ ] Usuário A cria conta, categoria, receita e despesa; saldo e histórico conferem.
- [ ] Editar/excluir logicamente um lançamento recalcula o saldo sem perder integridade.
- [ ] Transferência entre contas próprias não altera o total nem vira receita/despesa.
- [ ] Repetir uma requisição com a mesma chave não duplica lançamento/transferência.
- [ ] Usuário B não consegue consultar/alterar dados de A mudando IDs.
- [ ] Expiração, renovação, logout e encerramento de sessões funcionam.
- [ ] Períodos, calendário, valores grandes, erros e estados vazios funcionam.
- [ ] Notebook e aparelho físico têm controles alcançáveis; conferir Chrome/Safari
  e teclado virtual além da emulação já exercitada.
- [ ] Recriar os serviços preserva dados e chaves necessárias à operação.
- [ ] Backup/restauração e retorno da versão têm procedimento ensaiado no destino.

## Ordem proposta para o fechamento

1. **Qualidade técnica:** R1, preparação de R3 e reprodução dos casos de R2.
2. **Homologação da revisão candidata:** concluir R2/R3, executar R4 e preparar R5/R6.
3. **Liberação:** concluir R5/R6, executar R7, registrar changelog e versão/tag `1.0.0`
   e publicar manualmente após o aceite.

As versões e os documentos ainda mencionam `0.1.0`/`0.1` em alguns pontos. O
[CHANGELOG.md](CHANGELOG.md) identifica a candidata, sem antecipar o lançamento.
Padronizar a versão final e publicar a tag faz parte de R3/R7, após seus critérios.

## Melhorias que não bloqueiam o escopo funcional atual

- Automatizar os testes Playwright no CI: os scripts existem, mas o workflow atual
  não possui um job de navegador. Isso melhora a proteção das próximas mudanças.
- Exibir o primeiro nome real: o frontend está preparado, mas o perfil C# atual não
  fornece esse campo. A saudação genérica é o fallback previsto.
- Consolidar a documentação Swagger/OpenAPI. Corrigir os alertas de dependências
  é R1; ampliar a documentação de endpoints é uma melhoria separada.
- Definir como próximos requisitos exportação de dados, exclusão da conta pela
  interface e eventual edição/estorno de transferências. Não são critérios
  financeiros adicionados implicitamente a este escopo.

Cartões/faturas/parcelamento, Open Finance, investimentos, metas, IA e equipes
continuam fora. SMTP e 2FA próprio permanecem fora por decisão do responsável.

## Referências de execução

- [MVP_STATUS.md](MVP_STATUS.md): histórico das entregas e testes.
- [DEPLOY.md](DEPLOY.md): preparação e publicação manual.
- [SUAS_ETAPAS.md](SUAS_ETAPAS.md): ações nas suas contas e no servidor.
- [OPS.md](OPS.md): backup, restauração, saúde, logs e retorno de versão.
- [R4_AUTH_DEPENDENCIAS.md](docs/relatorios/R4_AUTH_DEPENDENCIAS.md): correção de compatibilidade NuGet, resultados e publicação ordenada.

O documento histórico [ARQUITETURA.md](ARQUITETURA.md) não deve ser usado para
reabrir pendências já resolvidas. Este mapeamento registra a revisão local atual;
o aceite de CI/produção deve ser anexado à revisão final da release.
