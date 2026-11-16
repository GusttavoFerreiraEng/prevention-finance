# Contrato de interação — Prevention Finance

Fontes: decisões do responsável, [MVP_STATUS.md](MVP_STATUS.md), contratos das APIs
em Go/C# e identidade em [DESIGN.md](DESIGN.md). Escopo desta atualização: refinamento
visual dos formulários, calendário e layout responsivo; a identidade visual aprovada
e os fluxos existentes de autenticação permanecem.

## Canonical UI Map

| Capability | Canonical owner | Source of truth | Allowed variants | Verification |
| --- | --- | --- | --- | --- |
| Form | apps/web/src/components/ui/app-form.tsx e components/auth/password-field.tsx | API C#/Go e contrato abaixo | restrições semânticas; validação específica de login/vinculação | testes OIDC e navegador |
| Scrollbar | apps/web/src/app/globals.css | DESIGN.md/runtime CSS | normal/forced colors | CSS e viewport |
| Toast | apps/web/src/components/ui/toast.tsx | resultados dos estados existentes | erro/sucesso no canto superior direito | deduplicação, fechar, teclado, pausa e layout estável |
| Authentication | API C# + proxy Next | autenticação OIDC/session service | Hybrid/GoogleOnly | GoogleIntegrationTests |
| Select/Listbox | select nativo nos formulários financeiros | APIs Go e geometria do SO | native | seleção em desktop/mobile |
| Date | apps/web/src/components/ui/date-field.tsx e date-calendar.tsx | datas YYYY-MM-DD da API Go | authored com digitação dd/mm/aaaa e calendário React DayPicker | locale pt-BR, intervalo, teclado, touch, fuso e limites de viewport |
| Confirmation | apps/web/src/components/ui/confirmation.tsx | arquivamento/exclusão lógica da API Go | conta/categoria/lançamento | cancelamento, Escape e foco no navegador |
| Workspace | apps/web/src/components/layout/workspace-shell.tsx | seção ativa e sessão existente | dashboard/configurações | navegação desktop/mobile e sidebar em tela baixa |
| Header popover | apps/web/src/components/ui/header-popover.tsx | Popover API nativa e limites do viewport | período/menu do usuário/calendário aninhado | sobreposição, exclusividade, Escape e retorno de foco |
| Auth feedback | apps/web/src/components/auth/auth-feedback.tsx encaminha a ToastProvider | resultados dos endpoints existentes | erro/sucesso sem ocupar espaço no formulário | erro recuperável, quebra de texto e live region |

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

Na política de segurança Hybrid, cadastro e reenvio confirmam a solicitação sem
revelar existência/estado da conta: HTTP 200 e mensagem genérica. Cadastro continua
em /confirmar-email, cuja orientação também oferece voltar para entrar. Confirmação
e senha corretas continuam necessárias para autenticar. Conta bloqueada e credencial
inválida usam a mesma resposta pública 401, preservando bloqueio e registros internos.
Troca de senha tem limite específico por identidade (5/minuto); 429 não altera senha,
sessões nem bloqueia outros usuários. AuthForm/AuthFeedback/ToastProvider continuam
os responsáveis compartilhados pelas mensagens; sem mudança de identidade visual.
Fonte da política e evidência: [SEC-07/08](docs/relatorios/SECURITY_AUDIT_V1.md),
[FinalSecurityAuditTests.cs](services/auth-api/ApiAutenticacao.Tests/FinalSecurityAuditTests.cs)
e S15 de [security-e2e.cjs](ops/security-e2e.cjs).

## Compatibilidade existente

Formulários financeiros, cookies HttpOnly, paginação no servidor e índices de
propriedade permanecem. Filtros financeiros transitórios ficam em memória por decisão
do fluxo existente: podem conter descrições pessoais e não são compartilhados na URL.
Selects continuam nativos, com geometria do SO aceita. Por decisão explícita do
responsável, o calendário de datas passa a ser authored em período, lançamento e
transferência, por meio do mesmo DateField. React DayPicker mantém navegação por
teclado e locale pt-BR; o popover é não modal, limitado ao viewport e fecha com
Escape ou clique externo. O calendário aninhado fecha antes do período.
O parâmetro secao seleciona apenas uma seção conhecida ao voltar das configurações;
não contém dados pessoais. Períodos inválidos, invertidos ou maiores que 732 dias
são recusados antes da requisição, com mensagem junto ao campo e foco recuperável.

Na edição de lançamentos, TransactionForm conserva as referências históricas
permitidas por [updateTransaction](services/finance-api/cmd/api/transactions.go).
O botão de salvar permanece disponível sem contas ativas quando há um lançamento
em edição; busy continua bloqueando o envio. Na criação, é necessária uma conta
ativa. Contas/categorias arquivadas continuam identificadas no formulário e no
histórico, sem reativação implícita. Validação e feedback permanecem nos componentes
AppForm e ToastProvider existentes. A regressão está em
[financial-e2e.cjs](ops/financial-e2e.cjs), cenários F23–F27 e F35.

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
baixo e celular. As datas mantêm strings civis sem conversão de fuso no payload.
Digitação inválida mostra mensagem do aplicativo; seleção não aplica o filtro até
Aplicar período. Cancelar restaura as datas comprometidas. Hoje usa o dia local;
intervalos são inclusivos, ordenados e limitados a 732 dias pela regra existente.

## Revisão de qualidade

Resultados de ações usam o mesmo ToastProvider em acesso, painel e configurações.
O viewport fica no canto superior direito, na top layer nativa, sem roubar foco;
quando há um diálogo modal, permanece dentro dele para continuar interativo.
Há até três avisos, com deduplicação de texto/tom, fechar e Escape quando focado.
Sucesso desaparece após seis segundos; o prazo pausa com hover, foco ou aba oculta.
Erros permanecem até fechar, resolver ou sair da tela. Validação de campos continua
inline com aria-describedby e foco. Falhas de carregamento e instruções essenciais
têm estado persistente com recuperação na própria tela, além da notificação.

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
