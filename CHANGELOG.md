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
- Homologação financeira 39/39, segurança integrada 17/17, Auth 64/64 e frontend
  19/19; correções do histórico arquivado, validação de texto e autorização.
- Recuperação anterior invalidada após mudança de identidade; respostas Hybrid
  genéricas, limite específico de troca de senha e refresh inválido após rotação.
- Chave JWT de desenvolvimento rotacionada com autorização e backup privado;
  regressão específica aprovada, sem alteração dos dados existentes.
- Google homologado conforme confirmação do proprietário em 16/11/2026.
- README raiz, roteiro manual Auth → ponteiro → monorepo e proteção ampliada
  para variantes privadas `.env*`, preservando os modelos de ambiente.

### Revisão final pendente

- Revisão/commits manuais dos dois repositórios e CI dos cinco jobs no novo SHA.
- Metadados de pacote/lock e OpenAPI alinhados em `1.0.0` para revisão; a versão
  continua não lançada. `/api/v1` permanece como contrato HTTP.
- Nenhuma tag `1.0.0` foi criada. Teste em celular fora desta preparação.

### Residual conhecido e operação futura

- Três alertas baixos de deepmerge permanecem documentados, sem correção upstream
  publicada na consulta de 14/11/2026.
- Domínio HTTPS, segredos, backup externo, acompanhamento e deploy manual.

Estado: [MVP_1_0.md](MVP_1_0.md). Tag e data de lançamento serão registradas após
o aceite descrito em [SUAS_ETAPAS.md](SUAS_ETAPAS.md).
