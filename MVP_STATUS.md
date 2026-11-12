# Estado do MVP — 12/11/2026

## Prioridade atual: redesign do frontend

Redesign premium implementado a partir da referência fornecida: moldura grafite,
sidebar preta, painéis mauve/lavanda, Manrope local, indicadores animados, gráfico
interativo com dados reais, navegação móvel e telas de acesso com a mesma identidade.
Detalhes, componentes e validação em [apps/web/REDESIGN.md](apps/web/REDESIGN.md).

Esta entrega preserva os fluxos existentes e não implementa Google ou mudanças de
backend. As sete sprints abaixo ficam para depois do frontend, por decisão do responsável.

## Entrega funcional local

| Módulo | Situação verificada |
| --- | --- |
| Autenticação | Fluxos integrados; sessões por login, revogação após logout e renovação concorrente verificadas |
| Contas | Criação, listagem, PATCH de nome/tipo, arquivamento e saldo atualizado |
| Categorias | Categorias iniciais por usuário, criação, edição de nome e arquivamento |
| Lançamentos | Receita/despesa com conta, categoria opcional, data e descrição; PATCH e exclusão lógica |
| Transferências | Operação atômica, saldo suficiente na origem, contas próprias e ativas, idempotência |
| Histórico | Receitas, despesas e transferências; filtros por tipo, conta, categoria, datas e pesquisa; ordenação e paginação |
| Dashboard | Indicadores, resultado mensal em gráfico interativo, distribuição por categoria e movimentações reais |
| Banco financeiro | Migrações versionadas na inicialização para volumes novos e existentes; controle de checksum e execução serializada |
| Frontend | Redesign premium responsivo, com navegação independente, menu móvel e integrações preservadas |
| Publicação | Não realizada; deploy será manual pelo responsável |

A navegação financeira abre uma seção por vez (Visão geral, Contas, Lançamentos,
Categorias, Transferências, Análises e Histórico), em vez de rolar uma página única. A opção
ativa fica destacada e os formulários e filtros são preservados ao alternar seções.
Editar um lançamento no histórico abre diretamente a seção Lançamentos.

## Contrato financeiro

As rotas estão em `/api/v1` na API Go e `/api/finance` no frontend.

| Recurso | Métodos |
| --- | --- |
| `/accounts` | GET, POST |
| `/accounts/{id}` | PATCH: `name` e/ou `type`; saldo inicial é imutável |
| `/accounts/{id}/archive` | PATCH |
| `/categories` | GET, POST |
| `/categories/{id}` | PATCH de `name`; DELETE arquiva e preserva o histórico |
| `/transactions` | GET, POST |
| `/transactions/{id}` | PATCH parcial; DELETE lógico e repetível |
| `/transfers` | POST |
| `/dashboard/summary` | GET |

POST de transações e transferências exige `Idempotency-Key` de 8 a 128 caracteres.
A mesma chave, usuário, recurso e conteúdo retorna o resultado original. Conteúdo
diferente com a mesma chave retorna 409. A chave é gravada junto da operação na
mesma transação; falhas não reservam a chave. O frontend preserva a chave em
reenvios do mesmo formulário e gera outra após sucesso.

Contas e categorias aceitam `include_archived=true` na listagem. Arquivar impede
novos lançamentos usando o recurso, preservando os anteriores. O tipo de categoria
não muda depois da criação. Transações podem ficar sem categoria.

Histórico: `from`, `to` (inclusive, formato YYYY-MM-DD), `kind` (income, expense,
transfer), `account_id`, `category_id`, `search`, `sort` (asc/desc), `page` e
`page_size` (1 a 100, padrão 20). A resposta contém `transactions`, `total`,
`page` e `page_size`. O filtro de conta também considera o destino da transferência.

Resumo: `from` e `to`, padrão mês atual, limite de dois anos. Os demais filtros
afetam somente o histórico. Saldo disponível considera todas as datas das contas
ativas; o resultado do período inclui apenas receitas e despesas, inclusive das
contas posteriormente arquivadas. Transferências não entram nesses indicadores.

Dinheiro usa centavos inteiros; limite por lançamento de R$ 100 milhões. O saldo
é calculado a partir do saldo inicial e das movimentações válidas, sem cache de
saldo desatualizado. Despesas podem deixar uma conta negativa; transferências
exigem saldo suficiente. Transferências não são editáveis/excluíveis nesta versão.

## Testes e ambiente

Testes financeiros usam PostgreSQL descartável, com banco separado e schema
exclusivo para cada execução. Há cobertura de atualização de schema existente,
reexecução de migrações, isolamento entre usuários, categorias, edição, exclusão,
filtros, paginação, indicadores, transferências e idempotência concorrente.

```sh
docker compose -f compose.test.yaml --profile test run --build --rm finance-tests
docker compose -f compose.test.yaml --profile test run --build --rm auth-tests
docker compose -f compose.yaml exec web npm run lint
docker compose -f compose.yaml exec web npm test
docker compose -f compose.yaml exec -T -e RUN_INTEGRATION=1 web node --input-type=module < scripts/integration.mjs
```

O teste integrado usa Mailpit e cria dados identificados como teste no ambiente
local. O frontend tem nove testes de sessão e conversão monetária; o build de
produção também foi verificado. Os testes de API usam tokens de um validador
simulado; os testes com os serviços reais cobrem a autenticação JWT existente.

Antes da migração local foi salvo um backup em `.local-backups/`, ignorado pelo
Git. As migrações 001 e 002 estão registradas no banco local. Nenhuma conta
existente foi apagada ou renomeada; os testes adicionaram usuários e dados de teste.

## Sprint de sessões — concluída

- Cada login cria uma sessão independente em `RefreshTokens`, identificada pelo
  claim `sid` do JWT. A validação confere sessão ativa, validade e SecurityStamp.
- Logout remove a sessão no MySQL: JWTs já copiados dessa sessão deixam de ser
  aceitos também pela API financeira. Outros dispositivos continuam conectados.
- Logout de todos os dispositivos, alteração/recuperação de senha e mudança de
  permissão revogam os registros de sessão, além da alteração de SecurityStamp.
- A rotação de refresh usa bloqueio de linha no MySQL. Requisições concorrentes
  recebem o mesmo token durante uma tolerância de 30 segundos; depois disso,
  o token anterior é rejeitado. O token atual continua disponível para renovar.
  O banco guarda hashes; o valor atual é reconstruído por HMAC com separação de domínio.
- Web Locks coordena a renovação entre abas. Antes de renovar, a aba verifica se
  outra já atualizou os cookies. Navegadores sem esse recurso usam a tolerância
  concorrente do servidor. Tokens não são expostos ao JavaScript.
- Logout só informa sucesso no frontend depois da confirmação do servidor.
  Em indisponibilidade, os cookies são preservados para permitir nova tentativa.

Validação: 16 testes de autenticação passaram, incluindo nove cenários de sessão
em MySQL descartável e os testes existentes de cadastro e validação. Há cobertura
de oito renovações simultâneas, expiração de JWT assinado, expiração da sessão,
tokens adulterados/legados, revogação por dispositivo e global e troca de senha.
Os nove testes do frontend incluem duas abas independentes e falhas de infraestrutura.
TypeScript e build de produção passaram. O teste nos serviços locais confirmou
quatro renovações concorrentes e rejeição de JWT copiado após logout pela API Go.

A migração `20261112020933_AddSessionRevocation` foi aplicada no MySQL local.
Foi salvo um backup antes da alteração. Contas, senhas e finanças foram preservadas;
sessões anteriores à migração exigem um novo login. Não houve publicação externa.

## Decisão de escopo: login com Google

O responsável decidiu substituir a autenticação local por login com Google.
SMTP para confirmação e recuperação de senha deixa de ser requisito do MVP.
Não será implementado 2FA próprio nesta etapa. A integração com Google ainda
não foi implementada; os fluxos atuais continuam ativos até a substituição.

Limites de requisição e proteção dos endpoints continuam pertinentes e serão
reavaliados para o novo fluxo; eles não equivalem a 2FA.

## Sete sprints após o frontend

| Ordem | Sprint | Entrega prevista |
| --- | --- | --- |
| 1 | Login com Google | OpenID Connect, credenciais e callbacks de desenvolvimento/produção |
| 2 | Migração de acesso | Vincular contas com segurança, preservar IDs financeiros e retirar fluxos locais/SMTP após validação |
| 3 | Segurança e dependências | Revisar pacotes sinalizados, limites do novo login e testes de autorização |
| 4 | Configuração operacional | Consolidar configurações e separar permissões de migração/execução dos bancos |
| 5 | Integração contínua | Automatizar builds e testes do frontend, Go/PostgreSQL e C#/MySQL |
| 6 | Backup e restauração | Rotina para os dois bancos, retenção e restauração testada |
| 7 | Preparação da publicação | Revisão de carga, observabilidade, checklist de HTTPS/segredos e guia para o deploy manual |

Nenhuma dessas sete sprints foi iniciada como parte do redesign. SMTP de
autenticação e 2FA próprio continuam fora do escopo futuro definido pelo responsável.

### Detalhes das sprints de integração com Google

1. Integrar autenticação com Google (OpenID Connect) e conectar o usuário autenticado
   às sessões existentes da aplicação.
2. Identificar a conta externa pelo provedor e identificador estável, preservando
   o ID interno usado nas contas e transações financeiras. Definir a vinculação
   segura de contas existentes, sem uni-las automaticamente apenas pelo e-mail.
3. Substituir as telas de acesso e retirar os fluxos locais de cadastro, confirmação,
   recuperação e troca de senha após validar a nova entrada e a migração dos usuários.
4. Remover SMTP/Mailpit e suas configurações se não houver outro uso; adaptar os
   testes para a autenticação externa e manter os testes de sessão e isolamento.
5. Configurar credenciais Google e URLs de retorno para desenvolvimento e para o
   deploy manual, sem versionar segredos. Revisar dependências vulneráveis.

## Sprints posteriores: preparação operacional

1. Separar usuários de migração e execução dos bancos, consolidar composes legados
   e configurar HTTPS, cookies Secure e credenciais do provedor no ambiente final.
2. Automatizar CI dos testes Go/PostgreSQL, frontend e autenticação. Fazer uma
   revisão adicional de concorrência, limites monetários e tratamento de erros.
3. Definir rotina de backup dos dois bancos e testar restauração. O backup local
   desta alteração não substitui uma política de backup para usuários reais.
4. Revisar responsividade e acessibilidade com o design escolhido pelo responsável.

O MVP financeiro local avançou até a integração das operações acima. Não declarar
o produto pronto para usuários reais antes de concluir essa revisão. O próximo
trabalho deve começar pela integração com Google, preservando as finanças e o
controle de sessões existentes.
