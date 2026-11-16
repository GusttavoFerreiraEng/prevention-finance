---
version: alpha
name: Prevention Finance
description: Controle financeiro pessoal em grafite, preto e mauve, com dados reais.
colors:
  primary: "#86536F"
  primaryLight: "#C79AB8"
  background: "#09070B"
  sidebar: "#0E0B11"
  surface: "#141016"
  elevated: "#2B252D"
  border: "#453A46"
  text: "#F5F1F4"
  muted: "#A8A0AA"
  success: "#65C79A"
  danger: "#E68C9C"
typography:
  sans:
    fontFamily: "Manrope Variable, sans-serif"
rounded:
  control: "10px"
  card: "19px"
  shell: "25px"
spacing:
  sidebar: "224px"
  pageMax: "1490px"
components:
  button:
    rounded: "10px"
    backgroundColor: "{colors.primary}"
    textColor: "{colors.text}"
  field:
    rounded: "9px"
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
---
# Prevention Finance

## Overview

Produto de finanças pessoais em português brasileiro e BRL. O painel grafite,
sidebar preta e mauve discreto seguem a referência aprovada pelo responsável.
A entrega atual preserva a autenticação externa e consolida o painel e as configurações,
sem rebrand ou finanças fictícias.
Registro: produto/formulários. Não há escopo japonês.
Os valores acima espelham a fonte canônica em [globals.css](apps/web/src/app/globals.css);
não há outro exportador de tokens. Este documento registra o visual aprovado;
os comportamentos compartilhados estão em [UX-CONTRACT.md](UX-CONTRACT.md).

## Colors

Mauve indica ação/seleção, verde entrada/resultado positivo, rosa saída/erro.
Nenhum estado é comunicado apenas por cor. Texto principal claro e texto auxiliar
suave; Google é identificado pelo nome do provedor, sem inventar dados pessoais.

## Typography

Manrope variável local. Números tabulares nos saldos e Intl em pt-BR/BRL.
Rótulos e mensagens usam linguagem simples, sem expor detalhes técnicos ao usuário.
A saudação só usa primeiro nome recebido no perfil. E-mail não é fonte de nome;
sem esse dado, a mensagem permanece genérica. Nomes extensos podem quebrar linha.

## Layout

Shell central com sidebar de 224px e conteúdo flexível. Em até 959px há drawer
móvel; formulários seguem a altura natural do documento. Login e vinculação usam
os painéis existentes e não acrescentam navegação concorrente.
Painel e configurações compartilham WorkspaceShell, navegação e cabeçalho. A sidebar
rola internamente quando a altura da tela é insuficiente, mantendo Ajuda e Sair acessíveis.
Configurações usa a mesma superfície grafite, cartões, campos e iluminação do painel;
o formulário de senha e as informações da conta se empilham conforme o espaço disponível.
Valores monetários permanecem completos em BRL: a tipografia responde ao comprimento
e à largura do cartão, e as grades reduzem colunas antes de perder legibilidade.
Listas permitem quebra de nomes e valores; não abreviar, truncar ou ocultar saldos.
Autenticação usa altura natural, com espaço mínimo baseado em 100svh e gutters
menores em telas baixas. Login mantém duas colunas no notebook e empilha até 760px.
Não somar uma altura fixa de formulário ao viewport; a rolagem do documento preserva
todos os controles quando o conteúdo ou o zoom exigem mais espaço. Em notebooks
baixos, a sidebar reduz espaços decorativos antes de precisar de rolagem; Ajuda e
Sair continuam acessíveis. Só há rolagem quando a navegação ultrapassa a altura
disponível, sem esconder a barra.
No celular, as telas de acesso começam no topo com margens que respeitam safe areas.
O título do login mantém duas linhas; campos têm fonte de 16px para evitar zoom
automático ao receber foco em iPhones. Em telas curtas, o documento rola naturalmente.

## Elevation & Depth

Bordas sutis, sombras difusas e iluminação mauve. Overlays não deslocam conteúdo.
Respeitar movimento reduzido e manter feedback previsível.
O fundo das telas de acesso tem iluminação mauve/lavanda visível e grandes contornos
elípticos estáticos. Esses detalhes usam CSS, ficam atrás dos painéis e não criam
rolagem extra. A presença do fundo deve ser perceptível também no celular.
Período e menu do usuário usam o popover nativo na top layer, acima dos cartões
animados. A posição e a altura são limitadas à área visível; o conteúdo pode rolar.
Escape e clique externo fecham o menu, e apenas um desses popovers fica aberto.

## Shapes

Shell 25px, cards 19px, controles 9–10px. Não introduzir novo kit de componentes.

## Components

Marca em components/ui/brand.tsx; botões e campos usam .btn/.field; resultados das
ações usam o ToastProvider compartilhado no canto superior direito. O botão Google é navegação
explícita para o provedor, nunca um redirecionamento automático.
Novos formulários têm validação própria, senha mascarada e mostrar/ocultar.
As telas secundárias usam AuthCard; AuthFeedback encaminha resultados ao mesmo
toast global, sem reservar espaço vazio antes do botão. Erros de preenchimento
permanecem associados ao campo. Links secundários da recuperação ocupam os lados
esquerdo e direito. Avisos flutuantes têm entrada discreta e botão de fechar;
sucessos duram seis segundos com pausa por hover/foco, e erros persistem até fechar
ou resolver. Instruções essenciais de conclusão e de recuperação permanecem na tela.
Datas usam DateField com digitação brasileira e React DayPicker localizado em pt-BR.
O calendário é carregado sob demanda, usa a top layer compartilhada de HeaderPopover,
seleção mauve, realce lavanda e os tokens de superfície. Datas da API continuam
strings YYYY-MM-DD; UTC é usado somente na representação interna do calendário,
com Hoje calculado pelo dia local. Não converter o payload financeiro por fuso.

## Do's and Don'ts

O gráfico de evolução usa receitas menos despesas por mês do resumo real, não
saldo diário nem patrimônio acumulado. Em 7D/30D pode haver apenas um ou dois
pontos mensais. Seu período é independente dos indicadores e do histórico;
sem movimentações, apresentar estado vazio informativo.

Recharts é carregado sob demanda; Manrope é servida localmente. Transições usam
CSS, sem necessidade de Motion. Glow por ponteiro não deve renderizar novamente
o componente a cada movimento. Não adicionar dados pessoais ou notificações fictícias.

Preservar IDs internos e sessões existentes; nunca vincular contas apenas por e-mail.
Não armazenar tokens ou senhas em localStorage, query strings ou logs.
Não oferecer ações Google habilitadas sem configuração do provedor.
