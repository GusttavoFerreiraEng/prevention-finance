# Dependências do Swagger — 14/11/2026

## Contexto

A auditoria do frontend apontou três alertas moderados e dois baixos na cadeia
`swagger-ui-react` → `swagger-client`. O job web exige
`npm audit --audit-level=moderate`. O downgrade sugerido automaticamente pela
auditoria levaria o Swagger para outra versão principal antiga.

## Decisão

- Atualizar e fixar `swagger-ui-react` em `5.35.0`, compatível com a versão React
  do projeto segundo o manifesto publicado do pacote.
- Aplicar override somente ao `minimatch` de `@swagger-api/apidom-reference`, em
  `11.0.8`. O aviso GHSA-g3hv-75wg-m249 exige versão corrigida a partir de 11.0.1.
  Node 24 atende ao requisito do pacote. A API usada pelo resolvedor é coberta por
  testes de allowlist e de resolução de referências OpenAPI.
- Preservar o nível da auditoria do CI e as versões das ferramentas do projeto.
- Corrigir a localização da especificação financeira para o diretório público
  servido pelo Next, conservando o caminho `/openapi-finance.yaml` usado pelo Swagger.

## Alerta baixo residual

O aviso GHSA-gcqx-w48m-w2h4 afeta `deepmerge` até 4.3.1 e não tem versão corrigida
publicada na consulta de 14/11/2026. Ele também aparece nos pacotes que dependem
dessa biblioteca. A atualização não deve ser anunciada como auditoria zerada.

O Swagger web permanece restrito a Development; a página retorna 404 em produção.
Sua especificação padrão vem do próprio projeto. Essa restrição não corrige a
biblioteca: o alerta residual deve ser reavaliado quando houver uma atualização
compatível do upstream. A política de CI existente aceita o nível baixo.

## Validação executada

Em 14 e 15/11/2026, passaram instalação limpa, TypeScript, 19 testes, build e
auditoria no nível do CI. No Chromium em Development, a documentação carregou as
quatro operações GET e o Try it out recebeu JSON 401 controlado do BFF sem sessão,
sem Failed to fetch. Na imagem standalone de produção, a página retornou 404.
O navegador também validou login local, conta, lançamento, histórico e logout.

Os testes de regressão estão em
[swagger-dependencies.test.mjs](../../apps/web/tests/swagger-dependencies.test.mjs)
e [ui-swagger.cjs](../../ops/ui-swagger.cjs). Nenhuma mudança de contrato, cookie
ou lógica de autenticação foi necessária para esta atualização.

## Fontes

- [Swagger UI 5.35.0](https://github.com/swagger-api/swagger-ui/releases/tag/v5.35.0).
- [Aviso minimatch](https://github.com/advisories/GHSA-g3hv-75wg-m249).
- [Aviso deepmerge sem correção publicada](https://github.com/advisories/GHSA-gcqx-w48m-w2h4).
