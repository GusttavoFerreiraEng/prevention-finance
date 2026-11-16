# Prevention Finance — fechamento da 1.0

Atualizado em **16/11/2026** para preparação de release. Estado: **candidata à revisão
final do GitHub**, sem tag nem deploy. Este mapa substitui as antigas listas de
sprints por concluir; o histórico técnico permanece em [MVP_STATUS.md](MVP_STATUS.md)
e nos relatórios. A lista única de pendências está em
[PENDENCIAS_MVP_1_0.md](PENDENCIAS_MVP_1_0.md).

## Concluído

| Área | Resultado e fonte |
|---|---|
| Contas e categorias | Criar, editar, arquivar, preservar histórico e saldos |
| Receitas e despesas | Criar, editar, excluir logicamente; valores em centavos |
| Transferências | Atomicidade, saldo suficiente, isolamento e idempotência |
| Histórico e dashboard | Filtros, pesquisa, paginação, indicadores e recálculo reais |
| Homologação financeira | **39/39**, dois usuários, 24 recusas cruzadas, persistência após reinício; [relatório](docs/relatorios/HOMOLOGACAO_FINANCEIRA_1_0.md) |
| Segurança integrada | **17/17**; correções comprovadas e revalidadas; [auditoria](docs/relatorios/SECURITY_AUDIT_V1.md) |
| Auth C#/MySQL | **64/64**, sessões/revogação, OIDC controlado e integridade de identidade; [revisão](docs/relatorios/REVISAO_AUTENTICACAO_V1.md) |
| Frontend | **19/19**, TypeScript/build e validações de navegador já registrados |
| Go e operação | Suítes, auditorias, migrações, privilégios e restauração isolada aprovados |
| JWT de desenvolvimento | Rotação autorizada/aplicada em 16/11; backup privado, sem reutilização histórica; regressão específica **1/1** |
| Google | Homologação informada como concluída pelo proprietário nesta tarefa; não repetida pelo agente |
| R4 anterior | Cinco jobs aprovados na revisão publicada `51d757b`, Auth `e792c8b`; [relatório R4](docs/relatorios/R4_AUTH_DEPENDENCIAS.md) |

FIN-01/02/03 e SEC-01/02/03/06/07/08/09 estão corrigidos e retestados. SEC-04 foi
tratada no desenvolvimento pela rotação autorizada. Não há bloqueador financeiro
ou alto de segurança local conhecido ainda aberto nas evidências registradas.
Isso não constitui garantia de segurança absoluta nem certificação de produção.

## O que falta nesta preparação de release

| ID | Ação | Critério |
|---|---|---|
| L01 | Revisão manual das alterações locais e dos arquivos novos | Diff aprovado, sem arquivos privados; não usar staging indiscriminado |
| L02 | Commit/publicação manual da Auth API | Alterações/testes/ignore revisados e commit acessível no remoto do submódulo |
| L03 | Atualizar o ponteiro e registrar o monorepo | Ponteiro corresponde ao commit Auth publicado; mudanças raiz integralmente registradas |
| L04 | GitHub Actions da nova revisão | Cinco jobs `web`, `auth`, `finance`, `configuration`, `operations` aprovados no SHA final |
| L05 | Identificação final e árvore limpa | Metadados alinhados em 1.0.0; `--require-clean` após commits e decisão explícita posterior sobre tag |

Inventário e comandos exatos em [SUAS_ETAPAS.md](SUAS_ETAPAS.md). Nenhum commit,
push, merge, rebase ou tag foi executado automaticamente. Não presumir que o CI
anterior cobre a árvore atual, que ainda contém mudanças internas no submódulo.

## Versões

O changelog identifica a candidata **1.0.0 ainda não lançada**. Os metadados antes
em `0.1.0` foram alinhados em `1.0.0`, sem criar tag ou publicar pacotes:

- [package.json](apps/web/package.json) e raiz do [package-lock.json](apps/web/package-lock.json).
- [OpenAPI estático](apps/web/public/openapi-finance.yaml).
- [OpenAPI gerado pelo Go](services/finance-api/cmd/api/swagger.go).

Esses valores são metadados de pacote/documentação; `/api/v1` é a versão do contrato
HTTP e não deve ser renomeada. Nenhuma dependência foi atualizada por causa dessa
identificação. Os quatro arquivos integram a revisão que passará pelo CI antes de
eventual tag; isso não exige publicar a aplicação.

## Fora desta tarefa

Google já foi homologado; não executar novamente. Teste em celular/aparelho físico
foi explicitamente excluído desta tarefa, sem afirmar uma validação nova.

Domínio, servidor, TLS público, callback do destino, corte definitivo para GoogleOnly,
agenda/cópia externa de backup, alertas e deploy permanecem aceites operacionais
futuros do proprietário, descritos em [DEPLOY.md](DEPLOY.md) e [OPS.md](OPS.md).
Não são funcionalidades financeiras por implementar nem bloqueios para revisar o código.

## Riscos residuais e melhorias opcionais

- deepmerge: três ocorrências baixas de um advisory no último resultado registrado;
  sem alerta moderado/alto/crítico no critério do CI. [Decisão](docs/decisoes/002-swagger-dependencies.md).
  Nenhuma nova consulta ou auditoria extensa foi executada nesta preparação.
- E2E de navegador no CI, saudação com nome fornecido pela API, documentação OpenAPI
  ampliada e rate limit distribuído são melhorias, não novos requisitos da release.
- O falso positivo estático da ação nativa `popoverTarget` permanece documentado;
  não suprimir verificações ou alterar comportamento para ocultá-lo.

Cartões/faturas/parcelamentos, Open Finance, investimentos, metas, IA e equipes
seguem fora. SMTP e 2FA próprio continuam excluídos por decisão do proprietário.
