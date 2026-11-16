# Prevention Finance

Controle financeiro pessoal com contas, categorias, receitas, despesas, transferências,
histórico e dashboard. Next.js/BFF, API financeira Go/PostgreSQL e Auth API
C#/.NET 10/MySQL, mantida como submódulo Git.

## Estado da versão

**1.0 candidata à revisão final do código; ainda sem tag ou publicação da aplicação.**
Auditoria local e rotação JWT concluídas. Google homologado conforme confirmação do
proprietário em 16/11/2026. Os resultados existentes foram preservados, sem repetir
as homologações nesta preparação: 17/17 segurança, 64/64 Auth, 39/39 financeiros e
19/19 frontend. O CI da nova revisão está **pendente de publicação manual**; os cinco
jobs aprovados anteriormente pertencem à revisão `51d757b`.

- [Estado e critérios da 1.0](MVP_1_0.md).
- [Pendências consolidadas](PENDENCIAS_MVP_1_0.md).
- [Inventário e comandos de publicação manual](SUAS_ETAPAS.md).
- [Changelog](CHANGELOG.md) e [histórico de entregas](MVP_STATUS.md).

## Estrutura

| Caminho | Responsabilidade |
|---|---|
| [apps/web](apps/web/) | Next.js, interface e BFF; navegador usa a origem do frontend |
| [services/finance-api](services/finance-api/) | Regras financeiras em Go; PostgreSQL e migrações versionadas |
| [services/auth-api](services/auth-api/) | Submódulo ApiAutenticacao: JWT, sessões e Google OIDC; MySQL |
| [ops](ops/) | Verificações, testes isolados, backup/restauração e operação |
| [.devcontainer](.devcontainer/) | Ambiente Codespaces e Dockerfiles de desenvolvimento |
| [.agents/skills](.agents/skills/) | Instruções de desenvolvimento; manter no repositório |

Navegador → Next/BFF → APIs → bancos. Tokens permanecem em cookies HttpOnly;
a API financeira valida a sessão na Auth e aplica propriedade dos recursos.

## Desenvolvimento local

Requisitos: Git, Docker com Compose e acesso ao repositório do submódulo.

```sh
git submodule update --init --recursive
```

Em uma instalação nova, copie [.env.example](.env.example) para um arquivo privado
`.env` e preencha as variáveis localmente. **Não sobrescreva ambientes existentes**:
alterar senhas no arquivo não altera usuários em volumes já inicializados. Nunca
publique o ambiente, tokens, cookies ou backups.

```sh
docker compose -f compose.yaml up -d --build
```

Aplicação em `http://localhost:3000`. Use `localhost` de forma consistente no OAuth.
Bancos e APIs comunicam-se pela rede interna. O modo local é Hybrid; Google exige
as credenciais privadas do proprietário e o callback
`http://localhost:3000/api/v1/auth/google/callback`. A produção prevista usa
GoogleOnly, sem exigir SMTP ou 2FA próprio. [Configuração de acesso](DEPLOY.md).

## Verificações

A preparação de release usa a checagem leve, sem iniciar serviços:

```sh
bash ops/check-release-tree.sh --worktree
```

Após os commits manuais, usar `--require-clean`. A suíte existente está no
[workflow com cinco jobs](.github/workflows/ci.yml); os testes integrados locais
estão documentados nos relatórios e não precisam ser repetidos para ler este guia.

- [Homologação financeira](docs/relatorios/HOMOLOGACAO_FINANCEIRA_1_0.md).
- [Auditoria de segurança](docs/relatorios/SECURITY_AUDIT_V1.md).
- [Revisão de autenticação](docs/relatorios/REVISAO_AUTENTICACAO_V1.md).
- [Identidade visual](DESIGN.md) e [contratos de interação](UX-CONTRACT.md).
- [Operação e recuperação](OPS.md); [deploy manual futuro](DEPLOY.md).

Publicar código no GitHub não publica a aplicação. Commit, push, tag e deploy
continuam ações manuais e dependem de autorização do proprietário.
