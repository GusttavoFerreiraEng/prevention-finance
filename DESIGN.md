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
não há outro exportador de tokens. [REDESIGN.md](apps/web/REDESIGN.md) registra o visual aprovado.

## Colors

Mauve indica ação/seleção, verde entrada/resultado positivo, rosa saída/erro.
Nenhum estado é comunicado apenas por cor. Texto principal claro e texto auxiliar
suave; Google é identificado pelo nome do provedor, sem inventar dados pessoais.

## Typography

Manrope variável local. Números tabulares nos saldos e Intl em pt-BR/BRL.
Rótulos e mensagens usam linguagem simples, sem expor detalhes técnicos ao usuário.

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

## Elevation & Depth

Bordas sutis, sombras difusas e iluminação mauve. Overlays não deslocam conteúdo.
Respeitar movimento reduzido e manter feedback previsível.
Período e menu do usuário usam o popover nativo na top layer, acima dos cartões
animados. A posição e a altura são limitadas à área visível; o conteúdo pode rolar.
Escape e clique externo fecham o menu, e apenas um desses popovers fica aberto.

## Shapes

Shell 25px, cards 19px, controles 9–10px. Não introduzir novo kit de componentes.

## Components

Marca em components/ui/brand.tsx; botões e campos usam .btn/.field; feedback de
acesso usa a região .notice com role alert/status. O botão Google é navegação
explícita para o provedor, nunca um redirecionamento automático.
Novos formulários têm validação própria, senha mascarada e mostrar/ocultar.

## Do's and Don'ts

Preservar IDs internos e sessões existentes; nunca vincular contas apenas por e-mail.
Não armazenar tokens ou senhas em localStorage, query strings ou logs.
Não oferecer ações Google habilitadas sem configuração do provedor.
