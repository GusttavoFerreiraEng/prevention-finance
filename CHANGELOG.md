# Changelog

## 1.0.0 — Candidata em homologação, ainda não publicada

### Funcionalidades

- Contas, categorias, receitas/despesas, transferências, histórico e dashboard.
- Acesso Google, vínculo com conta local e sessões JWT com renovação/revogação.
- Interface responsiva mauve/grafite, calendário brasileiro e avisos compartilhados.

### Qualidade e operação

- Swagger UI 5.35.0 e minimatch 11.0.8; auditoria passa no nível moderado do CI.
- Especificação financeira no diretório público correto.
- Matriz de acesso verifica hash/ID preservados, mensagens genéricas, tickets,
  bloqueio de tentativas, cookies e revogação de sessão.
- Verificador de arquivos da release e proteção de configurações privadas.
- Privilégios mínimos e restauração dos dois bancos ensaiados em ambiente descartável.
- Imagem standalone executada sem root, com CSP de produção, integração financeira,
  acessibilidade e Swagger indisponível conferidos no navegador.

### Aceites pendentes

- Três alertas baixos de deepmerge permanecem documentados, sem correção upstream
  publicada na consulta de 14/11/2026.
- Google real/vinculação, publicação dos dois repositórios e CI da revisão final.
- Domínio HTTPS, segredos, backup externo, acompanhamento e deploy manual.

Estado: [MVP_1_0.md](MVP_1_0.md). Tag e data de lançamento serão registradas após
o aceite descrito em [SUAS_ETAPAS.md](SUAS_ETAPAS.md).
