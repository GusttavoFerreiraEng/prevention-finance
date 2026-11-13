# Contrato de interação — Prevention Finance

Fontes: decisões do responsável, [MVP_STATUS.md](MVP_STATUS.md), contratos das APIs
em Go/C# e identidade em [DESIGN.md](DESIGN.md). Escopo desta atualização: acesso Google,
vinculação segura, layout responsivo e configurações; a identidade visual aprovada permanece.

## Canonical UI Map

| Capability | Canonical owner | Source of truth | Allowed variants | Verification |
| --- | --- | --- | --- | --- |
| Form | apps/web/src/components/ui/app-form.tsx e components/auth/password-field.tsx | API C#/Go e contrato abaixo | restrições semânticas; validação específica de login/vinculação | testes OIDC e navegador |
| Scrollbar | apps/web/src/app/globals.css | DESIGN.md/runtime CSS | normal/forced colors | CSS e viewport |
| Toast | .notice, alert/status | erros da API | erro/sucesso | browser |
| Authentication | API C# + proxy Next | autenticação OIDC/session service | Hybrid/GoogleOnly | GoogleIntegrationTests |
| Select/Listbox | select nativo nos formulários financeiros | APIs Go e geometria do SO | native | seleção em desktop/mobile |
| Date | input date nativo | datas YYYY-MM-DD da API Go | native | período e lançamento em pt-BR |
| Confirmation | apps/web/src/components/ui/confirmation.tsx | arquivamento/exclusão lógica da API Go | conta/categoria/lançamento | cancelamento, Escape e foco no navegador |
| Workspace | apps/web/src/components/layout/workspace-shell.tsx | seção ativa e sessão existente | dashboard/configurações | navegação desktop/mobile e sidebar em tela baixa |
| Header popover | apps/web/src/components/ui/header-popover.tsx | Popover API nativa e limites do viewport | período/menu do usuário | sobreposição, exclusividade, Escape e retorno de foco |

## Acesso e migração

Entrar com Google é uma escolha explícita. Erros de retorno do provedor usam códigos
fixos sem tokens ou e-mails na URL. Ações de senha continuam visíveis somente em Hybrid.
GoogleOnly encerra cadastro/recuperação/troca/login locais com 410, sem remover usuários.
Vinculação exige ticket temporário protegido e senha antiga ou sessão local válida;
o ID financeiro não muda. Erros mantêm o formulário recuperável e a senha nunca é registrada.
Formulários novos usam noValidate, mensagens em texto e foco no primeiro campo inválido.
Senha é mascarada por padrão, com mostrar/ocultar; colagem e gerenciadores são permitidos.
Durante envio impedir duplicidade e manter espaço do botão. Sucesso vai para /dashboard.
Não redirecionar automaticamente para Google nem permitir returnUrl arbitrário.

## Compatibilidade existente

Formulários financeiros, cookies HttpOnly, paginação no servidor e índices de
propriedade permanecem. Filtros financeiros transitórios ficam em memória por decisão
do fluxo existente: podem conter descrições pessoais e não são compartilhados na URL.
Native selects/date atuais são controles de plataforma, com geometria do SO aceita;
esta sprint não introduz seletores novos.
O parâmetro secao seleciona apenas uma seção conhecida ao voltar das configurações;
não contém dados pessoais. Períodos inválidos, invertidos ou maiores que 732 dias
são recusados antes da requisição, com mensagem junto ao campo e foco recuperável.

## Configurações e recuperação

Perfil e provedores vêm das APIs existentes, com skeleton, erro e opção de tentar
novamente. O modo GoogleOnly não oferece troca de senha local. Em Hybrid, a troca
valida confirmação e tamanho antes do envio, impede duplicidade e informa quando
é necessário entrar novamente após a revogação das sessões.
Campos de senha preenchidos exigem confirmação antes de navegação ou saída pelos
controles do aplicativo; o evento beforeunload cobre fechamento/recarregamento.
Limpar descarta os campos e erros locais. Encerrar todas as sessões exige confirmação
com foco inicial em cancelar; falhas mantêm a ação disponível para nova tentativa.
Valores extensos, nomes e ações não podem ultrapassar os cartões. Menu e seletor
de período abrem acima do conteúdo e permanecem dentro da tela, inclusive em notebook
baixo e celular. Datas e selects continuam sendo controles nativos do sistema.

## Revisão de qualidade

Confirmações financeiras usam diálogo modal nativo compartilhado, com título,
consequência, cancelar com foco inicial e retorno de foco. AppForm valida as
restrições semânticas sem bolhas nativas, associa o erro ao campo e foca o primeiro
erro. Login e vinculação acrescentam validação específica de identidade. Erros
de regras financeiras continuam sendo validados pela API e exibidos em texto.
Esta revisão não equivale a uma certificação WCAG completa.

O auditor estático premium 1.4.0 identifica o botão de HeaderPopover como
affordance.actionless-button: ele reconhece onClick, mas não popoverTarget.
Trata-se de uma ação declarativa nativa, com abertura, exclusividade e Escape
verificados por [ui-layout-smoke.cjs](ops/ui-layout-smoke.cjs). O achado é um falso
positivo revisado; não adicionar um handler vazio nem duplicar a abertura nativa
para satisfazer a heurística. O relatório bruto permanece nas evidências locais.
