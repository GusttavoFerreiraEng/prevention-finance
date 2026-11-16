# Revisão da autenticação — Prevention Finance 1.0

**Preparação de release — 16/11/2026:** os 64/64 não foram repetidos. Google
homologado conforme confirmação do proprietário; rotação de desenvolvimento
concluída e regressão específica 1/1 aprovada. As referências posteriores a
autorização pendente pertencem ao histórico anterior à rotação. Estado atual e
limites no [registro final da auditoria](SECURITY_AUDIT_V1.md).

**Atualização de 16/11/2026:** o proprietário autorizou a troca da chave JWT de
desenvolvimento. Rotação aplicada com backup privado, somente JWT_KEY alterada e
somente Auth API recriada. Saúde 200, provedores preservados e comparação privada
sem reutilização histórica. O registro final da [auditoria](SECURITY_AUDIT_V1.md)
prevalece sobre as referências abaixo a confirmação pendente.

Consolidação: 16/11/2026; execuções em 15/11/2026. Escopo: C#/MySQL, sessão no BFF e identidade consumida pelo Go. Resultado final dos testes: **64/64 C#, 17/17 segurança integrada e 39/39 financeiros**. O aceite de segurança aguarda confirmação para rotacionar a chave local ativa exposta, conforme [SECURITY_AUDIT_V1.md](SECURITY_AUDIT_V1.md).

## Resultado e limites

Os 53 testes registrados anteriormente foram reexecutados junto a **11 novos casos**, totalizando 64 aprovações em Release, restore/auditoria NuGet all/low estritos e warnings de compilação tratados como erro. Recuperação antiga, vinculação/ID/hash, JWT/OIDC malformado, concorrência, revogação, autorização e propriedades protegidas continuam cobertos.

Diferenças de resposta, limite específico, refresh após rotação e recadastro excluído foram reproduzidos e corrigidos no candidato. A chave persistente não foi alterada sem autorização. Não houve acesso a contas reais, carga, remoção de volumes, commit/push/deploy ou testes contra Google/GitHub. Provedor OIDC e identidades são de teste; nenhum segredo ou fingerprint é reproduzido.

## Ambiente local restabelecido

Os cinco containers principais estavam parados. A imagem antiga da Auth tinha **Pomelo 9.0.0 + EF Core 10.0.15**, apesar de as fontes já usarem o provedor compatível. Os logs antigos continham `MissingMethodException` em `AbstractionsStrings.ArgumentIsEmpty`; o container havia saído com código 139, sem sinal de OOM.

Correção de execução: reconstruir as imagens e iniciar os serviços pela composição existente, preservando os volumes. Nenhuma alteração de dependência foi necessária nesta retomada.

```sh
docker compose --parallel 1 -f compose.yaml up --detach --build --wait --wait-timeout 180 db postgres auth-api finance-api web
```

Resultado: exit 0. O manifesto da imagem Auth em execução confirma **Microting.EntityFrameworkCore.MySql 10.0.14, EF Core/Relational 10.0.15 e MySqlConnector 2.6.2**, sem Pomelo. Os logs da nova inicialização não contêm `MissingMethodException`, `NU1102`, `NU1504` ou `NU1608`.

| Verificação real desta retomada | Resultado |
|---|---|
| `http://localhost:3000/` | 200; formulário de login renderizado no navegador |
| `/api/health` | 200 |
| `/api/auth/providers` | 200; `google=true`, `local=true` |
| `/api/auth/profile` sem sessão | 401 |
| `/api/finance/accounts` sem sessão | 401 |
| Auth `/health` pela rede interna | 200 |
| Go `/health` pela rede interna | 200 |
| MySQL e PostgreSQL | Containers saudáveis; volumes existentes preservados |

Login com conta real não foi automatizado; o botão Google não foi acionado. A ferramenta de tarefas do editor retornou `No invocation context`; o mesmo comando foi executado pelo terminal. Evidências privadas: `.local-backups/runtime-recovery/`.

## Achados, correções propostas e testes

### AUTH-01 — recuperação anterior permanecia válida após mudança de identidade

**Alta; CWE-640. Corrigido anteriormente e revalidado na execução 64/64.** Pré-condição: posse de token anterior ainda válido e endpoints locais ativos em Hybrid. GoogleOnly bloqueia esses endpoints.

Reprodução controlada: conta descartável → emitir recuperação → trocar a senha autenticado, ou concluir vínculo com o provedor de teste → tentar redefinir usando a recuperação anterior. Antes: **200** nos dois casos; depois: **401**.

Causa e correção: [AlterarSenhaAsync](../../services/auth-api/Services/AuthServices.cs#L248) e [LinkAsync](../../services/auth-api/Authentication/GoogleAccountService.cs#L53) atualizavam carimbo/sessões sem invalidar a recuperação. As fontes agora limpam `PasswordResetToken` e `ResetTokenExpires` na mesma persistência. ID e hash da senha local permanecem preservados no vínculo.

Regressões existentes: [SecurityAuditTests.cs](../../services/auth-api/ApiAutenticacao.Tests/SecurityAuditTests.cs#L103), casos `RecoveryIssuedBeforePasswordChangeCannotChangePasswordAgain` e `RecoveryIssuedBeforeGoogleLinkCannotChangePasswordAfterLink`. Evidência: `.local-backups/security-audit/auth-red-confirmed.log` (12/14, duas recusas esperadas ainda retornando 200), `auth-green.log` (14/14) e `auth-regression.log` (53/53).

### AUTH-02 — respostas permitem inferir existência de e-mail em Hybrid

**Baixa contextual; CWE-204. Reproduzido e corrigido.** Antes: cadastro existente 409 contra novo 200; reenvio com estados distintos; conta bloqueada 403 contra senha errada 401. O endpoint de recuperação já era genérico. Foram usadas somente contas fictícias no MySQL descartável.

Impacto: facilitar enumeração de contas, sem por si autenticar alguém. GoogleOnly reduz a exposição porque encerra esses endpoints locais. Não foi comprovada enumeração em produção.

Política aplicada em [AuthController.cs](../../services/auth-api/Controllers/AuthController.cs): cadastro/reenvio 200 com mensagem genérica; login bloqueado usa a resposta de credencial inválida 401. Formato inválido ainda retorna 400; aviso de e-mail não confirmado depende de senha correta. GoogleOnly continua encerrando fluxos locais com 410. Alteração de contrato explícita: cadastro repetido não retorna mais 409.

Regressões executadas: status/corpos, ausência de sessão, hash/ID/unicidade preservados; e-mail excluído logicamente não é reativado. Esse último caso retornava 500 e foi corrigido por tratamento estrito de duplicidade 1062, sem engolir erros de banco de outros tipos. As duas mensagens de confirmação/reenvio da UI foram alinhadas e testadas pelo S15 no mobile. Não houve análise estatística de tempo; não se afirma eliminação de todo canal lateral.

### AUTH-03 — troca de senha tem somente o limite global

**Média contextual de endurecimento; CWE-307. Corrigido e testado.** A sexta tentativa errada ainda era processada (400) antes. Havia limite global, sem demonstração de tentativas ilimitadas ou descoberta de senha.

Pré-condição de impacto: posse de uma sessão válida e tentativa de descobrir a senha atual. Não se comprovou troca indevida sem conhecer essa senha.

Implementado limite de **5/minuto por identidade** em [Program.cs](../../services/auth-api/Program.cs), aplicado somente à troca. Não incrementa bloqueio de conta nem muda credenciais/sessões diante de senha incorreta. O limite global foi preservado.

Regressão executada: cinco recusas 400, sexta 429, hash/carimbo/sessão intactos, sem bloqueio do login, logout disponível e B no mesmo IP podendo trocar a senha corretamente. A troca de B revoga sua sessão. Não se desabilitou o limiter; não foi exercitado um relógio real de uma janela completa para esse teste específico.

### AUTH-04 — material de assinatura em histórico Git

**Alta contextual; CWE-321/798. Aberto no ambiente local.** A comparação privada confirmou que a chave do container Auth local corresponde a um dos três literais históricos. Foi exibido apenas `matching_active_key=true`, sem valores/fingerprints. Não houve falsificação de sessão do ambiente principal.

Impacto reproduzido apenas com chave/usuários de fixture: JWT comum era 403 na promoção; reassinado com chave de teste conhecida e papel Admin, era 200; após rotação de teste, era 401. Exige sessão própria e alcance do endpoint interno; não comprova acesso anônimo público. Procedimento e backup privado preparados em [OPS.md](../../OPS.md). A confirmação solicitada ao responsável segue pendente; não houve rotação automática nem alteração remota.

Regressões executadas: configurações Development/Production recusam chave curta; JWT e refresh anteriores deixam de validar após rotação de teste; login novo funciona; contas/hash e linhas de sessão não são apagados. Rotação não desfaz possíveis ações anteriores; não se investigaram dados reais nem se inferiu ausência de exploração anterior.

### AUTH-05 — replay de refresh fora da tolerância não revoga a família ativa

**Risco residual de política, sem bypass comprovado.** [RefreshAsync](../../services/auth-api/Services/SessionService.cs#L40) recusa o token antigo fora da tolerância de 30 segundos, mas conserva a sessão atual. A tolerância foi criada para requisições concorrentes e está coberta pelos testes existentes; não deve ser removida sem considerar esse comportamento.

Decisão: manter essa política e a tolerância para preservar requisições concorrentes. O teste confirmou rejeição do replay fora da tolerância, continuidade da sessão atual e de outro dispositivo, e impossibilidade de revogação com token arbitrário que apenas declare o sid. Não se demonstrou necessidade de revogação automática; detecção/alerta de furto por replay permanece oportunidade futura.

Foi encontrado um problema distinto: antes da correção, trocar a chave recusava JWT antigo, mas o refresh antigo ainda retornava 200 por corresponder ao hash armazenado. [SessionService.cs](../../services/auth-api/Services/SessionService.cs) agora exige HMAC válido sob a chave atual, sem alterar formato, trava, hashes ou tolerância. O teste passou de 200 indevido para 401, com login novo válido e conta preservada. Esse é SEC-06, necessário à recuperação segura de SEC-04.

## Controles encontrados e cobertura efetiva

| Controle | Implementação / evidência |
|---|---|
| Senhas | BCrypt com fator 11; normalização de e-mail; conta Google sem senha é recusada com mensagem genérica |
| JWT | Assinatura, issuer, audience, expiração e clock skew zero; testes de issuer/audience/assinatura/unsigned/expired inválidos aprovados |
| Sessão ativa | JWT exige `sid`, carimbo e sessão não expirada no MySQL; logout/copiar token e revogação já exercitados |
| Refresh | Hash no banco, HMAC com separação de domínio, bloqueio `FOR UPDATE`, rotação e tolerância concorrente |
| Google | Code flow, PKCE, state, correlação, nonce, issuer/audience/assinatura/expiração e e-mail verificado; testes usam provedor local simulado |
| Vinculação | Identificador estável `provider/sub`, prova de senha ou sessão do mesmo usuário, sem junção automática por e-mail; preservação de ID/hash testada |
| Cookies | HttpOnly, Strict, sem Domain fixo; Secure em produção; ticket pendente Lax e curto |
| BFF/CSRF | Verificação de origem nas mutações em [request-security.ts](../../apps/web/src/lib/request-security.ts); produção depende da origem configurada e do proxy confiável |
| Validação interna | [InternalAuthController](../../services/auth-api/Controllers/InternalAuthController.cs) exige JWT/sessão; retorna apenas active/sub; Go não usa ID fornecido pelo cliente |
| Admin/mass assignment | Promoção requer Admin; usuário comum recusado; propriedades protegidas não são aceitas como autoridade |
| SQL | LINQ parametrizado; o SQL manual de sessão usa `@sid`; teste de metacaracteres não autenticou nem criou sessão |

Os 16 casos de [SecurityAuditTests.cs](../../services/auth-api/ApiAutenticacao.Tests/SecurityAuditTests.cs) foram reexecutados com os 37 anteriores e os 11 de [FinalSecurityAuditTests.cs](../../services/auth-api/ApiAutenticacao.Tests/FinalSecurityAuditTests.cs): **64/64**, exit 0. Evidência final em `.local-backups/security-audit/final-20261115T224001Z/auth-final-regression-64.log`. Logs anteriores RED/GREEN foram preservados; warnings EF/DataProtection e rejeições intencionais estão contextualizados no relatório principal.

A exclusão C# foi exercitada com A/B fictícios: parâmetros/headers de B não mudam a identidade autenticada; A é excluído logicamente e revogado, B preserva conta/sessão. Os 17 integrados e 39 financeiros passaram com serviços reais. Google real, aparelhos físicos, TLS público e infraestrutura externa continuam fora. A chave ativa exposta ainda impede o encerramento de segurança; não há declaração de segurança absoluta.
