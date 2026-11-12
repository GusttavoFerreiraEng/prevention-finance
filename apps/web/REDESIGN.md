# Redesign do Prevention Finance

## Direção visual

Referência: dashboard anexado pelo responsável, com moldura grafite, sidebar preta,
painéis profundos e iluminação mauve. Os quatro indicadores solicitados ficam acima
da composição de três colunas; o gráfico ocupa a largura do conteúdo.

```text
┌────────────────┬──────────────────────────────────────────────────┐
│ Prevention     │ Boas-vindas                Período · Minha conta │
│ Finance        ├────────────┬────────────┬────────────┬────────────┤
│                │ Saldo      │ Receitas   │ Despesas   │ Resultado  │
│ Visão geral    ├────────────┴─┬──────────┴────────┬───┴────────────┤
│ Minhas contas  │ Ações rápidas│ Movimentações    │ Minhas contas  │
│ Transações     │ + categorias│ recentes         │                │
│ Categorias     ├─────────────┴──────────────────┴────────────────┤
│ Transferências │ Evolução financeira · resultado mensal          │
│ Análises       │ 7D / 30D / 3M / 6M / 1A                        │
│ Configurações  └─────────────────────────────────────────────────┤
│ Ajuda · Sair                                                     │
└──────────────────────────────────────────────────────────────────┘
```

Base: preto `#09070B`, sidebar `#0E0B11`, painéis `#141016`, moldura `#2B252D`,
mauve `#86536F` e lavanda `#C79AB8`. Indicadores usam verde/rosa sem cores neon.
Tipografia: Manrope variável servida pelo próprio frontend, com números tabulares.
Foi evitada uma grade de cartões idênticos: saldo, ações, listas e gráfico têm
hierarquia, material e espaçamento diferentes, como na referência.

## Organização

- [Sidebar](src/components/layout/sidebar.tsx): navegação real e drawer móvel nativo.
- [Header](src/components/layout/dashboard-header.tsx): período, perfil real e menu.
- [Indicadores](src/components/dashboard/summary-card.tsx): contadores, skeletons e tooltips.
- [Visão geral](src/components/dashboard/overview.tsx): contas, movimentações e ações.
- [Gráfico](src/components/dashboard/finance-chart.tsx): Recharts carregado sob demanda.
- [GlowCard](src/components/ui/glow-card.tsx): iluminação por ponteiro, sem re-render por movimento.
- [Formulários](src/components/finance-forms.tsx): integrações e idempotência existentes preservadas.
- [Estilos](src/app/globals.css): tokens, layouts, responsividade, animações e redução de movimento.

## Dependências

Adicionados `recharts` e `@fontsource-variable/manrope`; Lucide foi reutilizado.
As transições são CSS, sem adicionar Motion ou outro kit de componentes.
Prettier e Chromium foram usados apenas como ferramentas temporárias de desenvolvimento.
A CLI do VS Code não estava disponível, portanto nenhuma extensão foi instalada.

## Dados e preservação das integrações

Login continua em `/api/auth/login`, com o mesmo redirecionamento para `/dashboard`.
Cookies, JWT, proxies de API, contratos financeiros e backends não foram alterados.
Formulários de criação, edição, arquivamento, exclusão, transferências e filtros
continuam usando os endpoints existentes. Google e demais sprints ficam para depois.

O gráfico representa **receitas menos despesas por mês**, fornecidas pelo resumo
existente. Não representa saldo diário ou patrimônio acumulado. Os botões mudam
o período consultado; em 7D/30D podem existir apenas um ou dois pontos mensais.
Sem movimentações, aparece uma orientação de estado vazio. O período do gráfico
é independente do período dos indicadores e do histórico.

Não há números financeiros, pessoas, imagens de perfil ou notificações fictícias.
As iniciais do avatar só aparecem quando o perfil real é recebido. Ajuda abre
instruções reais; Configurações leva à página existente.

## Validação realizada

- TypeScript, nove testes existentes e build de produção.
- Chromium desktop: login JWT, gráfico real, navegação, criação/listagem de conta,
  lançamento de despesa e pesquisa no histórico.
- Larguras 1440, 1366, 1024, 768, 390, 360 e 320 px sem overflow após resize.
- Mobile: menu modal, Escape, navegação e logout. Inputs usam 16px em telas pequenas.
- Capturas desktop/mobile e login revisadas visualmente; os testes criaram dados
  identificados como redesign na conta de integração existente.
- Preferência de movimento reduzido respeitada; tabela alternativa acessível no gráfico.

Não houve commits, push, alteração de Docker, arquivos de ambiente, migrations
ou código Go/C#. A preparação operacional e o deploy manual permanecem pendentes.
