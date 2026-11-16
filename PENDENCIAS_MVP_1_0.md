# Prevention Finance 1.0 — pendências consolidadas

Atualizado em **16/11/2026**, após a confirmação do proprietário sobre a homologação
Google. Estado: **fechamento local concluído; preparação para revisão final do GitHub**.
Não houve commit, push, tag ou deploy. Esta atualização é documental e de proteção
de arquivos privados; não repetiu auditoria, E2E ou teste em celular.

## Concluído

- [x] Núcleo financeiro implementado e **39/39** cenários homologados.
- [x] Isolamento: **24** tentativas cruzadas recusadas com dados descartáveis.
- [x] Segurança integrada **17/17**, Auth **64/64**, frontend **19/19**.
- [x] Go, builds, TypeScript, dependências no critério do CI e operação isolada.
- [x] FIN-01/02/03 e SEC-01/02/03/06/07/08/09 corrigidos e retestados.
- [x] SEC-04: chave JWT de desenvolvimento rotacionada com autorização, backup
  privado, comparação histórica negativa e regressão direcionada **1/1**.
- [x] Homologação Google concluída, conforme declaração do proprietário nesta tarefa.
- [x] R4 anterior: cinco jobs aprovados em `51d757b`/Auth `e792c8b`.

Fontes: [homologação financeira](docs/relatorios/HOMOLOGACAO_FINANCEIRA_1_0.md),
[auditoria](docs/relatorios/SECURITY_AUDIT_V1.md),
[autenticação](docs/relatorios/REVISAO_AUTENTICACAO_V1.md) e
[R4](docs/relatorios/R4_AUTH_DEPENDENCIAS.md). Não há bloqueador financeiro ou alto
local conhecido ainda aberto nas evidências registradas; isso não é certificação
de produção nem garantia de ausência de vulnerabilidades.

## O que falta para registrar a candidata

| ID | Pendência | Responsável e aceite |
|---|---|---|
| L01 | Revisar o diff e arquivos novos | Proprietário aprova; segredos/evidências privadas fora do índice |
| L02 | Registrar/publicar a Auth API | Commit manual com correções, testes e ignores; SHA disponível no remoto |
| L03 | Registrar ponteiro e alterações raiz | Auth primeiro; ponteiro correto e árvore correspondente ao candidato |
| L04 | CI da nova revisão | Cinco jobs aprovados no SHA final, sem usar o run anterior como substituto |
| L05 | Identificação final | Metadados alinhados em `1.0.0`; revisar no CI e conferir árvore limpa após commits; tag somente com autorização posterior |

Inventário, decisões de organização e comandos exatos:
[SUAS_ETAPAS.md](SUAS_ETAPAS.md). Mapa funcional e locais das versões:
[MVP_1_0.md](MVP_1_0.md).

## Fora desta tarefa: publicação e operação hospedada

Mapeado para execução futura do proprietário; não executar agora e não contar
como desenvolvimento financeiro pendente:

- Servidor/domínio/DNS/HTTPS, callback e segredos privados do destino.
- Corte definitivo Hybrid → GoogleOnly e acesso dos usuários antigos antes do corte.
- Deploy manual e aceite do ambiente hospedado.
- Agenda, cópia externa criptografada e retenção de backups; restauração no destino.
- Alertas, responsáveis, RPO/RTO, gestão das chaves e plano de retorno.
- Teste em celular/aparelho físico, explicitamente fora desta preparação.

Guias existentes: [DEPLOY.md](DEPLOY.md), [OPS.md](OPS.md). O ensaio operacional
local já passou; instalar a operação real é outro aceite.

## Residuais e melhorias opcionais

- deepmerge: três ocorrências baixas de um advisory no último resultado; monitorar
  atualização compatível. [Decisão](docs/decisoes/002-swagger-dependencies.md).
- E2E de navegador no CI, saudação com primeiro nome no perfil, OpenAPI ampliado,
  rate limit distribuído e manutenção futura de pacotes/imagens.
- Política atual de refresh concorrente e rejeição de replay preservada; não há
  correção adicional comprovada para revogar toda a família automaticamente.
- Falso positivo estático de `popoverTarget` documentado; não ocultar verificações.
- Fontes antigas em backup/patch mantidas para revisão opcional: já versionadas,
  diferentes do código atual e sem referências de execução encontradas.

Não criar requisitos novos para fechar o MVP. Cartões/faturas/parcelamentos,
Open Finance, investimentos, metas, IA e equipes seguem fora. SMTP e 2FA próprio
continuam excluídos pelo proprietário.

## Documentação que permanece útil

[README](README.md): entrada e execução local;
[mapa](MVP_1_0.md): critérios atuais;
[estado](MVP_STATUS.md): histórico;
[changelog](CHANGELOG.md): candidata ainda não lançada;
[roteiro manual](SUAS_ETAPAS.md): revisão/commits;
[design](DESIGN.md) e [contratos](UX-CONTRACT.md): identidade/comportamento;
[decisão EF/MySQL](docs/decisoes/001-ef-core-10-mysql.md),
[decisão Swagger](docs/decisoes/002-swagger-dependencies.md) e relatórios: evidências.
O diagnóstico antigo de arquitetura e o relatório antigo do redesign já foram
removidos com autorização, mantendo informações úteis e sem apagar relatórios.
