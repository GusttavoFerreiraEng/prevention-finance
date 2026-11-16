# Auditoria de segurança — Prevention Finance 1.0

**Preparação de release — 16/11/2026:** Google homologado conforme declaração do
proprietário. Nenhum teste contra o provedor foi repetido pelo agente. SEC-04
encerrada no desenvolvimento pelo registro abaixo. Restam revisão/commits manuais
e CI do novo SHA; celular, TLS público e deploy fora desta tarefa. As seções de
execução preservam os limites e pendências existentes nas respectivas datas.

## Registro final — rotação autorizada em 16/11/2026

**SEC-04 tratada no ambiente de desenvolvimento; verificações locais concluídas.**
O proprietário autorizou expressamente a troca. Backup privado protegido (diretório
0700, arquivo 0600); substituição atômica de somente JWT_KEY por 64 bytes aleatórios,
sem alterar outras configurações. Auth API reconstruída/recriada; IDs/inícios dos
outros quatro serviços mantidos. Nenhum banco, volume ou registro foi removido.

Comparação privada da chave da Auth em execução: `matching_active_key=false`
contra os três literais históricos identificados; nenhum valor/fingerprint divulgado.
Auth `/health` 200; BFF `/api/health` 200; `/api/auth/providers` 200 com Google e
local habilitados; perfil anônimo 401. Configuração Compose válida.

Regressão direcionada `SigningKeyRotationInvalidatesOldJwtAndRefreshWithoutDeletingAccount`:
**1/1 aprovada**, exit 0, com MySQL descartável separado (`jwt-rotation-check`).
Comprova JWT/refresh antigos 401, novo login/refresh válidos e preservação do
ID/hash/carimbo e registro de sessão. O banco de teste foi parado ao terminar.
Não se usaram contas reais nem se chamou Google; login real principal continua manual.

Evidências privadas na rodada existente: `rotation-before-containers.txt`,
`rotation-after-containers.txt`, `rotation-build.private.log` e
`rotation-regression.private.log`; backup em `rotation/env-before.private`.
Não publicar esses arquivos privados. A suíte completa já aprovada não foi repetida
por esta troca de configuração; foi executada a regressão específica pertinente.

**Veredito atualizado:** candidato à homologação de produção, com os riscos residuais
e aceites externos documentados. O bloqueio local por falta de autorização/rotação
está encerrado. As menções abaixo a SEC-04 aberta descrevem o estado anterior e
ficam substituídas por este registro. Não houve rotação em ambiente externo,
commit, push, tag ou deploy; não se declara segurança absoluta nem produção certificada.

Execuções: 15/11/2026; consolidação: 16/11/2026. Atualização de SEC-04 em 16/11/2026: **rotação de desenvolvimento autorizada e aplicada**, com backup privado e sem reutilização histórica na chave em execução. O registro final abaixo prevalece sobre as referências históricas a autorização pendente.

Retomada de autenticação e recuperação do ambiente local documentadas em
[REVISAO_AUTENTICACAO_V1.md](REVISAO_AUTENTICACAO_V1.md). A rodada final executou
**17/17 cenários de segurança, 39/39 financeiros, 64/64 C#/MySQL, 19/19 web e a
regressão Go/PostgreSQL**, além de builds, dependências, configuração e restauração.
O bloqueio histórico por SEC-04 foi encerrado pela rotação registrada acima;
aceite local não certifica a infraestrutura futura.

## Resumo executivo

As correções FIN-01/02/03 e SEC-01/02/03 foram preservadas e revalidadas. A integração
real confirmou isolamento entre usuários, transferências atômicas, idempotência,
recálculo e continuidade das sessões após reiniciar os cinco serviços de teste.
Não se demonstrou SQLi, XSS executável ou acesso financeiro cruzado nos cenários.

Na rodada final, corrigiram-se respostas que distinguiam estados de e-mail, ausência
de limite específico de troca de senha, renovação por segredo anterior à troca da
chave e um erro 500 ao cadastrar novamente e-mail excluído logicamente. Uma chave
**ativa no ambiente local** corresponde a um literal do histórico; essa condição
não foi remediada automaticamente. A comparação exibiu somente um booleano.

Todos os resultados abaixo se referem à árvore local. **Corrigido** significa código
candidato corrigido e testado; não significa publicação ou alteração silenciosa
do ambiente persistente. A R4 publicada continua válida para 51d757b; não houve CI
remoto desta árvore, commit, push, tag ou deploy.

## Escopo, método e preservação

Revisão local do Next/BFF, Auth C#, API Go, MySQL/PostgreSQL, containers, scripts e CI. Base publicada `51d757be4c6fbe3bec7d7a1de6c906cc6a558474`; submódulo Auth `e792c8b88d9993109687b9b15493cae3fe2303d6`. Alterações anteriores de homologação financeira são preservadas. Nenhum commit, push, deploy ou teste sobre serviços externos é autorizado por este ensaio.

Metodologia orientada por [OWASP ASVS 5.0](https://asvs.owasp.org/), [API Security Top 10 2023](https://api-security.owasp.org/editions/2023/en/0x11-t10/), [WSTG 4.2](https://owasp.org/projects/web-security-testing-guide), CWE e [CVSS 3.1](https://www.first.org/cvss/v3.1/specification-document). Referenciar esses documentos não significa certificação nem cobertura integral do ASVS.

Somente projetos Docker gerados para teste, bancos descartáveis e usuários `@example.test`. Sem publicar portas adicionais, remover volumes principais, ataques de carga ou autenticação Google real. Evidências completas ficam em `.local-backups/security-audit/`, ignorado pelo Git e privado; senhas, cookies, JWTs e códigos não pertencem ao relatório.

## Fase 1 — mapa elaborado antes dos testes ofensivos

Fluxo: navegador → Next/BFF (cookies HttpOnly e validação de origem) → Auth (JWT + sessão MySQL) / Go (Bearer → validação interna no Auth → sujeito autenticado) → PostgreSQL. Google é fronteira externa OIDC; testes automatizados usam o provedor simulado dos testes existentes, sem requisições ao Google. E-mail é canal de recuperação em Hybrid; produção GoogleOnly bloqueia os fluxos locais legados.

Limites de confiança: entrada HTTP/DOM; cookies → credencial de serviço; BFF → APIs; Go → validador C#; identidades Google → usuário interno; SQL → linhas pertencentes ao sujeito; aplicação → usuário DB de execução; migração/backup → credenciais privilegiadas; alterações Git → runners CI.

### Superfície HTTP e cobertura inicial

Prefixos C# abaixo de `/api/v1/auth`, Go abaixo de `/api/v1`. O inventário inclui variantes e caminhos negados; métodos não registrados não devem executar operações.

| Serviço / endpoint | Método | Autenticação / privilégio | Risco principal | Cobertura inicial / ensaio previsto |
|---|---|---|---|---|
| BFF `/api/auth/login` | POST | Público Hybrid; origem | Login CSRF, força bruta, cookies | Testes web/Auth + navegador local |
| BFF `/api/auth/providers` | GET | Público | Divulgação de configuração | Contrato JSON, ausência de segredos |
| BFF `/api/auth/{register,confirm-email,resend-confirmation,forgot-password,reset-password}` | POST | Público Hybrid; origem | Tomada de conta, validação | Auth existente + novos resets |
| BFF `/api/auth/{refresh,logout}` | POST | Cookie/segredo da sessão; origem | Replay/revogação | Testes de sessão + Go real |
| BFF `/api/auth/{change-password,logout-all}` | POST | Sessão; origem | Alteração de credenciais | Revogação + reset pendente |
| BFF `/api/auth/profile` | GET | Sessão | Perfil de outro usuário | Perfil vinculado ao sujeito |
| BFF `/api/v1/auth/google/{login,callback,pending}` | GET | Público / state / ticket conforme etapa | OIDC/login CSRF/open redirect | Testes OIDC locais existentes e novos |
| BFF `/api/v1/auth/google/link` | POST | Ticket pendente + prova local/sessão; origem | Vinculação indevida | Senha errada/certa, expiração/reuso |
| BFF `/api/finance/{accounts,categories,transactions,transfers,dashboard/summary}` e IDs permitidos | GET/POST/PATCH/DELETE conforme recurso | Sessão; origem nas mutações | BOLA/CSRF/SSRF/mass assignment | Homologação real 39 casos + novas entradas hostis |
| BFF legado `/api/accounts`, `/api/transactions` | GET/POST | Sessão; origem nas mutações | Bypass de controles no alias | Comparação de controles |
| Next `/api/health`, páginas públicas, especificação financeira | GET | Público | Diagnóstico/XSS/cabeçalhos | Conteúdo e CSP de produção |
| C# `register`, `login`, `confirm-email`, `resend-confirmation`, `forgot-password`, `reset-password` | POST | Público Hybrid; GoogleOnly 410 | SQLi/enumeração/recuperação | 37 testes anteriores + regressões novas |
| C# `refresh`, `logout` | POST | Segredo refresh/sessão | Fixation/rotação/revogação | Concorrência/grace/replay/logout |
| C# `perfil` | GET | JWT + sessão ativa | Divulgação de perfil | Sujeito do JWT |
| C# `change-password`, `logout-all` | POST | JWT + sessão ativa | Tomada de conta/revogação | Testes existentes + reset anterior |
| C# `delete-account` | DELETE | JWT + sessão ativa | Exclusão de outro usuário | Inspeção de identidade e teste isolado |
| C# `promover/email` | POST | JWT + papel Admin | BFLA/elevação | Negação para usuário comum |
| C# Google `providers/login/pending/link` e callback middleware | GET / POST link | OIDC/ticket/prova conforme etapa | Sequestro de identidade | PKCE/state/nonce/subject + tokens inválidos |
| C# `/internal/auth/validate` | GET | JWT + sid/stamp + sessão ativa | Falsificação de sujeito/fail-open | Sem token, token inválido/revogado |
| C# `/health`, `/error`, Swagger Development | GET / erro | Público; Swagger fora de produção | Informação operacional | Resposta genérica/configuração |
| Go `accounts` | GET/POST | JWT validado no C#, proprietário | BOLA/saldo/mass assignment | Usuários A/B, SQLi, extremos |
| Go `accounts/{id}`, `accounts/{id}/archive` | PATCH | Proprietário | Alteração/arquivamento cruzado | BOLA e histórico preservado |
| Go `categories` | GET/POST | Proprietário | BOLA/XSS persistido | Categorias A/B e campos hostis |
| Go `categories/{id}` | PATCH/DELETE | Proprietário | Referências cruzadas | BOLA/arquivamento |
| Go `transactions` | GET/POST | Proprietário + referências próprias | SQLi/filtros/saldo/duplicação | Pesquisa/limites/chaves/concorrência |
| Go `transactions/{id}` | PATCH/DELETE | Proprietário | BOLA/TOCTOU/recalcular | Edição/exclusão lógica e saldos |
| Go `transfers` | POST | Duas contas próprias ativas | Criação de saldo/corrida/replay | Travas, saldo insuficiente, idempotência |
| Go `dashboard/summary` | GET | Proprietário | Vazamento/agregação | Períodos e A/B |
| Go `/health`, `/metrics`, Swagger opcional | GET | Rede interna; sem dados financeiros | Exposição operacional | Compose/Caddy + conteúdo |

Não há função administrativa financeira registrada. O BFF não publica promoção de usuário nem o validador interno. Os serviços de bancos/APIs de produção não devem publicar portas de host; verificar composição efetiva em fase operacional.

### STRIDE e ativos financeiros

| Classe | Ameaças concretas | Controles a verificar |
|---|---|---|
| Spoofing | JWT/OIDC falsificado, sessão revogada, sujeito enviado pelo cliente | Assinatura/issuer/audience/lifetime + sessão MySQL, PKCE/state/nonce, subject estável |
| Tampering | IDs/owner/saldo protegidos, SQLi, replay de reset, chave com outro payload | DTOs/SQL parametrizado, filtros por proprietário, invalidação/consumo de segredos, hash de idempotência |
| Repudiation | Operações sem evidência suficiente, logs com segredos | Histórico preservado, logs sanitizados, IDs operacionais |
| Information disclosure | BOLA, XSS, perfil/sessões, env/histórico Git, métricas/Swagger | Autorização backend, escaping/CSP, cookies, redes privadas e minimização |
| Denial of service | Corpos/páginas grandes, consultas, BCrypt, deadlock | Limites de corpo/página/rate/timeouts, ordem de travas; sem teste de carga |
| Elevation of privilege | Admin sem papel, vinculação por e-mail, privilégios DDL | Roles, prova de vínculo, usuários DB distintos para execução/migração |

Invariantes prioritárias: nenhuma operação entre proprietários; centavos inteiros; saldo derivado de razão válida; transferência inteira ou nenhuma; a mesma chave não duplica; falha não reserva chave; mudança de credencial encerra acesso anterior. Hipóteses estáticas ainda não são vulnerabilidades confirmadas.

## Execução e resultados

### Inventário da retomada final — Fase A

Base local preservada: monorepo `51d757b`, submódulo `e792c8b` na branch main,
com modificações internas ainda não registradas. Nenhum commit ou ponteiro mudou.

| Alterações já presentes | Relação com o relatório |
|---|---|
| Go `transactions.go`, `transfers.go`, `integration_test.go`; botão em `finance-forms.tsx` | FIN-01/02/03, relatório de homologação financeira |
| Go `main.go`, validação de descrições/pesquisa em transactions/transfers; dois `security_audit_test.go` | SEC-03, validação/fail-closed/mass assignment |
| Auth `AuthServices.cs`, `GoogleAccountService.cs`, novo `SecurityAuditTests.cs` | SEC-01, 16 regressões adicionais aos 37 anteriores |
| `.dockerignore` web/Auth e novo Go; `test-build-contexts.sh`; chamada em `test-scripts.sh` | SEC-02, exclusão de ambientes privados |
| Novos `compose.e2e.yaml`, `test-financial-e2e.sh`, `financial-e2e.cjs`, `security-e2e.cjs` | Integração financeira 39 e segurança 17 pendentes |
| `UX-CONTRACT.md`, `premium-ui.json` | Contrato da edição histórica e comando canônico de validação isolada |
| `MVP_1_0.md`, `MVP_STATUS.md`, `OPS.md`, `SUAS_ETAPAS.md`, três relatórios | Registro dos resultados; mapas ainda precisavam incorporar a rodada de segurança |

As composições principais/testes e o workflow estavam sem alteração; o overlay E2E
era novo. Os cinco serviços principais estavam ativos, somente web publicava 3000,
bancos saudáveis. Espaço inicial: 5,0 GB livres em 32 GB, 84% ocupado; memória total
aproximada de 8 GB. Nenhuma limpeza Docker foi executada.

Para cumprir a proibição de apagar volumes, adicionou-se `AUDIT_KEEP_RESOURCES=1`
aos runners E2E/permissões/restauração: nesta auditoria eles apenas param seus
próprios serviços ao terminar e conservam os volumes. O comportamento normal do CI
permanece disponível sem essa opção. Logs e inventário original da árvore estão
em `.local-backups/security-audit/final-20261115T224001Z/`.

### Achados reproduzidos

| ID | Achado | Gravidade / CWE | Estado |
|---|---|---|---|
| SEC-01 | Recuperação anterior sobrevivia à troca de senha/vinculação | Alta; CWE-640; CVSS 3.1 7.4 | Corrigido e retestado |
| SEC-02 | Ambientes privados podiam entrar no contexto de build | Média condicional; CWE-200; CVSS 3.1 5.5 | Corrigido e retestado com sentinelas |
| SEC-03 | Texto NUL/UTF-8 inválido gerava erro 500 no financeiro | Baixa, robustez; CWE-20 | Corrigido; Go e S16 aprovados |
| SEC-04 | Chave JWT ativa reutiliza literal do histórico | Alta contextual; CWE-321/798; CVSS 3.1 8.1 | **Aberto no ambiente local; rotação aguarda confirmação** |
| SEC-05 | Advisory baixo de deepmerge na cadeia Swagger | Baixa, dependência; CWE-1321 | Residual conhecido; sem atualização compatível indicada |
| SEC-06 | Refresh anterior sobrevivia à troca emergencial de chave | Alta no procedimento de recuperação; CWE-347/613; CVSS 3.1 7.4 | Corrigido no candidato; regressão de rotação aprovada |
| SEC-07 | Status/corpos distintos revelavam estados do e-mail em Hybrid | Baixa contextual; CWE-204; CVSS base 5.3 | Respostas uniformizadas e retestadas |
| SEC-08 | Troca de senha não possuía limite específico | Média de endurecimento; CWE-307 | Limite por identidade testado, sem bloquear outros usuários |
| SEC-09 | Recadastro de e-mail excluído logicamente retornava 500 | Baixa, robustez; CWE-755 | Corrigido sem reativar/substituir a identidade |

#### SEC-01 — recuperação emitida antes de uma nova prova de identidade

Pré-condições: Hybrid ativo e posse de um token de recuperação anterior, válido por uma hora. Usuário descartável solicita recuperação; depois troca a senha autenticado ou conclui vínculo com provedor OIDC local de teste; o token anterior ainda retornava **200** ao redefinir a senha. Esperado: **401**, preservando a credencial posterior. Um portador do segredo antigo podia substituir a nova senha e encerrar as sessões posteriores. GoogleOnly bloqueia esses endpoints locais; não foi demonstrado desvio desse bloqueio.

Causa: [AlterarSenhaAsync](../../services/auth-api/Services/AuthServices.cs) e [LinkAsync](../../services/auth-api/Authentication/GoogleAccountService.cs) renovavam o carimbo/revogavam sessões sem limpar o hash e a validade da recuperação pendente. Correção: limpar os dois campos no mesmo fluxo de persistência, sem mudar contratos, IDs, hash da senha local ou protocolo OIDC.

CVSS 3.1: `AV:N/AC:H/PR:N/UI:N/S:U/C:H/I:H/A:N` = **7.4**; a complexidade reflete a obtenção prévia do segredo de recuperação. Não implica acesso anônimo sem esse segredo.

Evidência anterior: `auth-red-confirmed.log`, **12/14**, somente os dois cenários acima falhando; `auth-green.log`, **14/14**; `auth-regression.log`, **53/53**. A rodada final passou em **64/64**, reexecutando esses cenários. [SecurityAuditTests.cs](../../services/auth-api/ApiAutenticacao.Tests/SecurityAuditTests.cs) também cobre JWT/OIDC inválidos, SQLi, mass assignment, Admin, identidade interna e reset concorrente. A hipótese de consumo duplicado do reset não foi reproduzida; não foi aplicada correção especulativa.

#### SEC-02 — arquivos de ambiente em camadas/cache do builder

Reprodução segura: copiar apenas as regras de ignore de cada serviço para diretórios temporários; criar arquivos `.env`, `.env.local`, `.env.production`, `nested/.env.local` com texto sentinela público; executar `FROM scratch`/`COPY . /context/` sem rede e exportar o resultado. Nenhum arquivo de ambiente real foi lido ou enviado.

Antes: **9 inclusões indevidas** — web incluía o ambiente aninhado; Auth incluía os quatro arquivos por um padrão concatenado; Go não possuía regras de ignore. Impacto condicionado: credenciais presentes nesses diretórios poderiam ficar em contexto/cache/camadas de build acessíveis a operadores do builder. Não foi demonstrada exposição HTTP, presença de segredo real ou vazamento na imagem final.

Correção mínima nos três `.dockerignore`: exclusões raiz/recursivas; na Auth separar o padrão de SQLite da exclusão de ambiente. [test-build-contexts.sh](../../ops/test-build-contexts.sh) verifica **12 exclusões e três controles positivos** com o Docker real; integrado a [test-scripts.sh](../../ops/test-scripts.sh), job configuration. Antes exit 1, depois exit 0 e regressão dos scripts exit 0. Logs `build-context-before.log`, `build-context-after.log`, `configuration-script-regression.log`.

CVSS 3.1 condicional: `AV:L/AC:L/PR:L/UI:N/S:U/C:H/I:N/A:N` = **5.5**, pressupondo credenciais reais no contexto e acesso local ao material do builder; as sentinelas não são segredos.

#### SEC-03 — erro de entrada tratado como erro interno

Sete operações POST/PATCH de contas/categorias/lançamentos/transferências com `\u0000` e buscas com NUL/UTF-8 inválido retornaram **500** em PostgreSQL descartável. Respostas eram genéricas, sem SQL/segredos; fixtures e chaves de idempotência permaneceram intactas. Não se demonstrou indisponibilidade de outras requisições, perda de dados, SQLi ou manipulação de saldo; **não classificado como DoS** e sem escore CVSS de disponibilidade global.

Causa: limites de tamanho e strings não vazias permitiam bytes incompatíveis com PostgreSQL text. Correção: [validDatabaseText](../../services/finance-api/cmd/api/main.go), aplicada a nomes, descrições e pesquisa, antes do SQL. Confirmados **422** nas mutações e **400** na pesquisa NUL e nos bytes inválidos enviados diretamente ao Go. O Next.js normaliza `%FF` para Unicode válido U+FFFD: nesse caminho o BFF retorna 200, igual à consulta explicitamente normalizada e sem resultados. S16 verifica essa distinção, saldos inalterados e ausência de 500; não apresenta normalização como rejeição. Testes em [security_audit_test.go](../../services/finance-api/cmd/api/security_audit_test.go); evidências anteriores `finance/red.log` e `finance/red-text.log`.

#### SEC-04 — material histórico reutilizado no ambiente local

O scan anterior examinou **353** blobs textuais no monorepo e **340** na Auth; sete versões antigas continham três valores JWT distintos. A comparação final leu a configuração do container Auth local **somente em memória**, comparou-a aos literais do Git e produziu `matching_active_key=true`. Valores, fingerprints e conteúdo do ambiente não foram exibidos ou gravados nessa evidência. Não houve falsificação de sessão no ambiente principal.

Impacto reproduzido **exclusivamente com chave e identidades de teste**: usuário comum recebeu 403 na promoção; ao reassinar o próprio JWT com a chave de fixture conhecida e papel Admin, o endpoint interno aceitou 200; após rotação de teste, a assinatura antiga foi recusada com 401. A validação de sid/stamp e a rede privada continuam importantes: essa prova pressupõe sessão própria e acesso ao endpoint interno. Não se afirma tomada de conta anônima pública nem exploração real anterior.

CVSS 3.1 contextual: `AV:N/AC:L/PR:L/UI:N/S:U/C:H/I:H/A:N` = **8.1**, sob essas pré-condições. A rotação local tem procedimento em [OPS.md](../../OPS.md), backup privado e invalidação criptográfica dos tokens antigos com SEC-06. Foi solicitada confirmação explícita conforme AUTH-04; **a chave persistente não foi alterada**. Sem confirmação, esta é pendência alta de aceite, não um simples aviso informativo.

Não reescrever histórico nem alterar ambientes externos. O scan não cobre entropia completa, refs remotas não baixadas ou objetos inacessíveis. A rotação não comprova ausência nem desfaz automaticamente possíveis ações anteriores; dados/contas reais não foram investigados.

#### SEC-05 — dependência residual

Auditoria npm atual: três ocorrências baixas de **um único advisory** propagado por deepmerge e dois dependentes Swagger; zero moderadas/altas/críticas, exit 0 no nível exigido pelo CI. A [fonte oficial](https://github.com/advisories/GHSA-gcqx-w48m-w2h4) indica versões 4.2.0–4.3.1 afetadas sem versão corrigida. Não se aplicou downgrade principal/force nem se desabilitou auditoria. Não foi demonstrada exploração financeira; Swagger permanece fora da produção.

### Verificações locais já concluídas

- Auth final: **64/64**, Release, restore/auditoria NuGet estritos (`TreatWarningsAsErrors`, `NuGetAuditMode=all`, nível low), exit 0. Inclui os 53 anteriores e 11 novos. OIDC exercitado com provedor de teste; sem chamadas ao Google.
- Web: TypeScript, **19/19**, build produção e auditoria npm aprovados. Comparação dos 66 arquivos da imagem de validação com as fontes atuais: iguais. Evidências `web-*.log` e `web-cache-source-comparison.json`.
- Configuração: Compose desenvolvimento/produção `config --quiet`, sintaxe shell e scripts com regressão de contextos de build aprovados.
- Go: regressão com PostgreSQL real aprovada antes da pausa, 10 testes principais e 46 aprovações contando subtestes. Nove casos de texto incompatível retornam 7×422 e 2×400, sem alterar fixtures/reservar chaves. `govulncheck@v1.9.0` sem vulnerabilidades encontradas. Logs em `.local-backups/security-audit/finance/`.

Os 17 integrados, os 39 financeiros e o ensaio operacional foram concluídos nesta rodada. SEC-04 aguarda confirmação para rotação local. Aceites externos continuam separados.

#### SEC-06 — refresh anterior sobrevivia à rotação de chave

No MySQL descartável, emitir sessão com chave de fixture A e iniciar outra instância
com chave B sobre o mesmo banco: JWT antigo **401**, mas refresh antigo **200**,
criando credenciais sob B. O hash antigo bastava sem verificar HMAC com a chave
atual, contrariando a invalidação esperada numa rotação emergencial após exposição.
Pré-condição: posse de refresh anterior válido.

Correção em [SessionService.cs](../../services/auth-api/Services/SessionService.cs):
verificar HMAC com a chave atual em tempo constante antes da renovação. Hash no
banco, trava, rotação e tolerância de 30 segundos continuam exigidos. Depois:
JWT/refresh antigos 401; login novo 200; conta/hash/registro antigo preservados.
Não houve DELETE de sessões ou mudança de schema. Regressão
`SigningKeyRotationInvalidatesOldJwtAndRefreshWithoutDeletingAccount`.

Alta no cenário de recuperação de chave exposta; CVSS contextual
`AV:N/AC:H/PR:N/UI:N/S:U/C:H/I:H/A:N` = **7.4**, pressupondo obtenção anterior do segredo.
Impacto demonstrado somente sobre fixture própria.

#### SEC-07 — diferenças de resposta em Hybrid

Reprodução fictícia: cadastro repetido 409 contra novo 200; reenvio com respostas
diferentes para estados ausente/confirmado/pendente; login bloqueado 403 contra
senha inválida 401. Forgot-password já era genérico. RED:
`auth-residual-red.log` (cinco falhas em nove casos, incluindo SEC-06/08).

Política aplicada em [AuthController.cs](../../services/auth-api/Controllers/AuthController.cs):
cadastro/reenvio 200 e corpo genérico; duplicidade não modifica a conta; login
bloqueado usa a mesma resposta 401 de credencial inválida. Formato inválido continua
400; e-mail não confirmado só é informado após senha correta. GoogleOnly continua
410. Duas mensagens na UI compartilhada foram alinhadas; fluxo e visual preservados.

CWE-204, CVSS base `AV:N/AC:L/PR:N/UI:N/S:U/C:L/I:N/A:N` = **5.3**; baixa contextual
por afetar Hybrid, encerrado na configuração de produção prevista. Não se fez
análise estatística de tempo: uniformizar corpo/status não prova resistência
absoluta a canais laterais.

#### SEC-08 — limite específico da troca de senha

Seis tentativas incorretas autenticadas eram processadas (400), sem limite
específico. Havia limite global; não se demonstrou força bruta ilimitada ou senha
descoberta. Em [Program.cs](../../services/auth-api/Program.cs), política de
**5/minuto por identidade**. Teste: cinco recusas 400, sexta 429, hash/carimbo/sessão
intactos, ausência de bloqueio da conta, B independente no mesmo IP e logout
disponível. Troca correta de B revoga sua sessão. Nenhum controle foi reduzido.

CWE-307, defesa em profundidade de gravidade média contextual; sem atribuir escore
de tomada de conta não demonstrada.

#### SEC-09 — recadastro de e-mail excluído logicamente

Conta descartável criada/excluída pela API, seguida de cadastro com o mesmo e-mail:
**500 antes; 200 genérico depois**. O filtro escondia a identidade excluída, mas o
índice único reservava o e-mail. Tratamento estrito de MySQL 1062 em
[AuthServices.cs](../../services/auth-api/Services/AuthServices.cs), sem substituir/
reativar a identidade. ID, hash e unicidade preservados. Evidências:
`auth-deleted-red.log`, regressão 64/64. CWE-755, baixa de robustez, sem impacto
C/I/A de outros usuários demonstrado; não classificado como DoS.

### Matriz final dos 17 testes integrados

Execução: `.local-backups/financial-e2e/prevention-e2e-20261115233115-107090/`,
`security-results.json`, exit 0. Serviços financeiros reais, sem respostas simuladas.
Cadastro/confirmacão/login e sessões emitidos pela implementação real.

| ID | Cenário | Obtido sanitizado | Resultado |
|---|---|---|---|
| S01 | Sessões, perfil e cookies reais | `{"users":2,"HttpOnly":true,"SameSite":"Strict","Secure":true,"hostOnly":true,"domain_attribute_absent":true}` | ✅ |
| S02 | BOLA de escrita via BFF e Go direto | `{"denied":20,"changed_balances":0}` | ✅ |
| S03 | BOLA de leitura, histórico, resumo e parâmetros de identidade | `{"foreign_rows":0,"summary_bound_to_session":true}` | ✅ |
| S04 | SQLi em filtros, ordenação, datas e IDs | `{"literal_searches":3,"invalid_filters":6,"no_sql_errors":true}` | ✅ |
| S05 | SQLi persistida é texto literal sem mudança de esquema | `{"stored_literal":true,"accounts_query_still_200":true}` | ✅ |
| S06 | Mass assignment de proprietário, saldo e campos internos | `{"protected_payloads_rejected":8}` | ✅ |
| S07 | Tipos monetários, limites, negativos e corpo extra | `{"invalid_inputs_rejected":9}` | ✅ |
| S08 | CSRF em mutações, aliases, autenticação e vínculo | `{"cross_origin_denied":9,"session_unchanged":true}` | ✅ |
| S09 | CORS não concede leitura com credenciais a origem externa | `{"allow_external_origin":false}` | ✅ |
| S10 | BFLA Admin, interno e SSRF por caminho do BFF | `{"admin_denied":true,"internal_not_published":true,"client_identity_ignored":true}` | ✅ |
| S11 | JWT adulterado é recusado pelo Auth e Go | `{"forged_tokens_denied":2}` | ✅ |
| S12 | Idempotência concorrente de lançamento e conteúdo diferente | `{"parallel_requests":3,"created_rows":1,"payload_conflict":409}` | ✅ |
| S13 | Transferências concorrentes com saldo insuficiente | `{"requests":2,"committed":1,"refused":1,"no_partial_operation":true}` | ✅ |
| S14 | XSS persistido, DOM e CSP na aplicação de produção | `{"stored_payload_escaped":true,"untrusted_inline_handler_blocked":true,"csp_violation_observed":true,"per_response_nonce":true}` | ✅ |
| S15 | XSS refletido em URL e saída de erro | `{"url_payload_not_executed":true,"real_auth_error_toast":true,"errors_generic":true,"generic_confirmation_mobile":true,"resend_status":200}` | ✅ |
| S16 | Texto incompatível com PostgreSQL tem erro de validação | `{"invalid_text_4xx":4,"bff_utf8_normalized":true,"bff_matches_valid_unicode_query":true,"server_errors":0,"unchanged_balances":true}` | ✅ |
| S17 | Logout revoga token copiado também na API financeira | `{"old_cookie":401,"old_bearer_finance":401,"old_bearer_auth":401}` | ✅ |

Origem estrangeira é somente texto no cabeçalho Origin, sem requisição a esse
domínio. S10 cobre BFLA/allowlist/caminhos internos, não SSRF exaustivo. O validador
interno exige JWT e sessão ativa na rede privada; não é Admin-only nem exige
segredo de serviço adicional.

Ajustes do roteiro, sem vulnerabilidade do produto: script criado por DevTools era
permitido por strict-dynamic; o teste passou a usar handler inline não confiável
e observar a violação CSP. Seletores distinguem anunciador do Next, erro alert e
sucesso status; a renderização aguarda o carregamento. S16 distingue normalização
do Next de rejeição de bytes no Go. As tentativas reprovadas foram conservadas.
Capturas de XSS literal e confirmação móvel foram inspecionadas visualmente.

### Regressão financeira e operação

**39/39**, execução
`.local-backups/financial-e2e/prevention-e2e-20261115233937-119902/`: dois usuários,
24 operações cruzadas recusadas, exclusão lógica, referências arquivadas, filtros,
recalcular, replay e concorrência. Razão idêntico após reiniciar os cinco serviços;
duas sessões legítimas continuam válidas com a mesma chave. Matriz/valores:
[HOMOLOGACAO_FINANCEIRA_1_0.md](HOMOLOGACAO_FINANCEIRA_1_0.md).

Operação aprovada em bancos próprios: migrações administrativas, aplicações com
SELECT/DML sem CREATE em MySQL/PostgreSQL, Auth Production GoogleOnly sem SMTP e
restauração conservando identidade Google fictícia, ID e **R$ 124,45**, sem órfãos.
Nenhum endpoint de desafio/login real do Google foi acionado.

### Cobertura final

| Controle | Verificação efetiva | Limite |
|---|---|---|
| JWT/sessões | 64 testes, S01/11/17, F33/P01; assinatura/issuer/audience/expiração/revogação | Sem conta real; chave principal aguarda rotação |
| OIDC/vínculo | Provedor de teste, PKCE/state/nonce/assinatura/claims, hash/ID preservados | Google real não acessado |
| BOLA/BFLA | S02/03/10, F29 (24 recusas), Admin negado; exclusão C# preserva B | IDs exclusivos das fixtures |
| SQLi | S04/05, metacaracteres na autenticação, revisão LINQ/SQL parametrizado | Sem fuzzing destrutivo/exaustivo |
| XSS/CSP | Texto persistido literal, erro fixo, nonce variável, handler bloqueado | Não garante alterações futuras |
| CSRF/CORS | S08/09, origens inválidas negadas, preflight sem permissão externa | Sem domínio externo |
| Entrada/mass assignment | S06/07/16, DTOs C#, moeda, NUL/Unicode | Next normaliza bytes inválidos para Unicode válido |
| Integridade financeira | 39 casos e S12/13; travas, transações, idempotência, conciliação | Despesas/edições podem legitimamente deixar saldo negativo |
| Bancos | Privilégios limitados e CREATE recusado no ensaio de produção simulado | Sem servidor futuro/dados reais |
| Docker/configuração | SEC-02, scripts/composições, apps sem root, cap_drop de produção | Tags mutáveis; SO das imagens sem scanner dedicado |
| Rede/headers | Main só web 3000; produção declara Caddy 80/443 e APIs/bancos privados; CSP real | TLS público/Caddy hospedado fora |
| Segredos | Comparação privada e procedimento pronto | SEC-04 ainda aberto; sem rotação externa |
| Dependências | NuGet all/low, govulncheck sem achados, npm moderate aprovado | 3 ocorrências baixas de 1 advisory deepmerge |
| CI | Equivalentes locais dos cinco jobs aprovados | R4 remota anterior não cobre esta árvore não publicada |

### Evidências, warnings e preservação

Rodada: `.local-backups/security-audit/final-20261115T224001Z/`.
`auth-final-regression-64.log`, `finance-tests.jsonl`, `govulncheck.log`,
`web-validation.log`, `web-build.log`, `npm-audit.json`, `configuration.log`,
`operations.log`, `key-reuse-result.json` e exit codes integrados.
Fixtures/sessões/ambientes privados não devem ser publicados.

Auth: restore/build sem incompatibilidades, 64 aprovações. Conservam-se avisos EF
10622 e DataProtection em containers de teste, rejeições OIDC/credenciais e
conflitos esperados. O conflito de cadastro excluído retorna 200, embora o EF
registre violação de unicidade. Não se alegou ausência de toda mensagem Error/
Warning. Chaves DataProtection em repouso e criptografia/retenção externa dos
backups continuam responsabilidades operacionais.

Auditor UI strict: exit 1 somente pelo falso positivo já documentado
`affordance.actionless-button` em HeaderPopover, ação nativa popoverTarget. Não
foi suprimido nem apresentado como strict sem erros; os fluxos reais passaram.

IDs/inícios dos cinco containers principais continuavam idênticos após os testes;
`removed-volumes.txt` tem **zero linhas**. Volumes anteriores e novos de teste
preservados, projetos de teste parados. Reinício da Auth por rotação autorizada,
se ocorrer, será registrado separadamente.

### Decisões e aceite

- AUTH-02: corpo/status genéricos adotados, com dados e fluxo preservados.
- AUTH-03: limite por identidade adotado, sem bloqueio global da conta.
- AUTH-05: mantida tolerância e rejeição de replay sem revogar automaticamente
  a família legítima; token inventado não revoga sessão. Não se demonstrou
  necessidade de alterar essa política; SEC-06 trata a troca emergencial da chave.
- AUTH-04: **reutilização ativa local confirmada; aguardando autorização explícita**.

Não resta teste integrado essencial sem execução. Resta uma pendência alta local,
SEC-04: **não declarar encerramento nem candidata liberada**. Após rotação
confirmada/verificada, o máximo aceite é candidata à homologação de produção,
com riscos residuais registrados. Google real, aparelho físico, TLS público e
infraestrutura hospedada permanecem separados. Não é certificação de produção
ou declaração de segurança absoluta.

Git em 51d757b/e792c8b com alterações locais; inventários em `git-before.txt`,
`git-after-validation.txt` e equivalentes do submódulo. Sem commit, push, merge,
rebase, tag ou deploy. Publicação manual deve registrar Auth antes do ponteiro
no monorepo.

