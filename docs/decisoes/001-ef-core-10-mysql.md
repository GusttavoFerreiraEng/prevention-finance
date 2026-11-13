# 001 — EF Core 10 na autenticação MySQL

Data: 13/11/2026. Escopo: dependências da Auth API, mantendo serviços, bancos,
schemas, IDs internos, JWT, cookies e endpoints.

## Motivo

[EF Core 9 encerrou suporte em 10/11/2026](https://learn.microsoft.com/en-us/ef/core/what-is-new/).
O [Pomelo 9.0.0](https://github.com/PomeloFoundation/Pomelo.EntityFrameworkCore.MySql)
continua limitado ao EF Core 9. Atualizar somente os pacotes Microsoft causaria
incompatibilidade de provedor; aceitar EF 9 como solução definitiva deixaria uma
dependência fora de suporte na versão inicial.

## Decisão

Usar Microsoft.EntityFrameworkCore e pacotes relacionados 10.0.15, .NET 10 LTS e
[Microting.EntityFrameworkCore.MySql 10.0.14](https://www.nuget.org/packages/Microting.EntityFrameworkCore.MySql/10.0.14).
É um fork publicado do provedor Pomelo, com API UseMySql compatível e dependência
EF Core Relational 10.0.14–10.0.999 e MySqlConnector >= 2.6.2. As versões são fixadas
nos projetos, sem versões preview ou feeds nightly.

Preservar MySqlConnector 2.6.2 e o histórico de migrações. Não gerar uma migração
artificial nem renomear tabelas para uma alteração de biblioteca. O modelo existente
continua sendo validado pelo EF durante Migrate; não suprimir avisos de diferença de modelo.

Produção e testes usam MySQL 8.4 LTS. O volume local MySQL 8.0 fica preservado;
a migração para um servidor novo é lógica, por backup/restauração ensaiada. Não
conectar uma imagem nova ao volume antigo como tentativa de upgrade/downgrade.

## Verificação e manutenção

Os 27 testes C#/MySQL 8.4 passaram com EF Core 10, incluindo criação do schema,
sessões concorrentes, revogação, autenticação Google, emissão de JWT com ID válido
e vínculo sem trocar proprietário. Auditoria de pacotes, ensaio operacional e
integração real são registrados em [MVP_STATUS.md](../../MVP_STATUS.md).

O suporte do fork pertence ao mantenedor Microting; não implica suporte da Microsoft
para código de terceiros. Monitorar suas versões e avisos no CI. Não instalar dois
provedores MySQL simultaneamente; se o Pomelo publicar uma versão compatível no
futuro, reavaliar com os mesmos testes e uma cópia restaurada dos dados existentes.

Fontes do mantenedor: [compatibilidade e releases](https://github.com/microting/Pomelo.EntityFrameworkCore.MySql),
[NuGet e dependências](https://www.nuget.org/packages/Microting.EntityFrameworkCore.MySql/10.0.14).
