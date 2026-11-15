# O que depende de você para publicar a versão 1.0

Revisão de 15/11/2026. Dependências/CI local, matriz de acesso e restauração passaram
na validação técnica. A revisão ainda contém alterações não publicadas. O fechamento
está em [MVP_1_0.md](MVP_1_0.md), e o histórico em [MVP_STATUS.md](MVP_STATUS.md).
Esta preparação não criou commits, pushes ou deploy. Credenciais permanecem privadas.

## 1. Homologar o acesso com Google real

Google já está habilitado localmente; você informou sucesso no login, criação de
conta/lançamento e novo acesso. Registrar o aceite da candidata e repeti-lo no domínio final.

- [ ] **Google A de teste:** clicar em Entrar com Google, escolher A e conferir o
  dashboard. Criar conta financeira e lançamento de teste, anotar saldo, sair e
  entrar novamente: conta, histórico e saldo devem permanecer.
- [ ] **Local B de teste:** usar uma conta local já confirmada, com senha conhecida,
  cujo e-mail corresponda a outra conta Google B de teste. Anotar suas contas,
  movimentações e saldos antes do vínculo.
- [ ] Sair, clicar em Entrar com Google e escolher Google B. Na tela de vínculo,
  senha incorreta deve ser recusada; a correta deve abrir o mesmo histórico, com
  os saldos anteriores. Não criar outro cadastro para contornar o vínculo.
- [ ] Sair e entrar novamente por Google B: deve abrir a mesma conta. Em Hybrid,
  a senha local anterior também deve continuar funcionando.
- [ ] Cancelar uma tentativa no Google e conferir o retorno controlado ao login.
- [ ] Resolver o acesso dos usuários antigos sem senha lembrada nem sessão válida
  antes de encerrar Hybrid.

Usar A e B distintos evita confundir conta criada só pelo Google com conta local
vinculada. Conta criada só pelo Google não possui senha local. Em GoogleOnly, o
login local fica encerrado por decisão do produto. Não configurar SMTP/2FA próprio,
não compartilhar senhas/tokens/cookies e não unir registros por e-mail no banco.
Os testes automatizados usam dados descartáveis e provedor controlado; o aceite
acima depende do cliente Google real e da conferência do histórico.

## 2. Registrar e publicar os dois repositórios

A Auth API foi confirmada como **pública** nesta revisão: não é necessário criar
SUBMODULES_TOKEN para leitura pelo CI. Publicar ainda exige sua permissão de escrita.
Se a visibilidade mudar, rever o acesso.

A integração anterior e a publicação da candidata já ocorreram. A revisão-base
atual da API é `7586112`, e o monorepo aponta para ela. A correção R4 altera as
dependências e quatro asserções de teste; precisa de um novo commit na API antes
de atualizar o ponteiro do monorepo. Conferir as referências antes de publicar:

```sh
git -C services/auth-api fetch origin
git -C services/auth-api log --oneline --left-right HEAD...@{upstream}
git -C services/auth-api status --short
```

Se o remoto tiver avançado, revisar a divergência preservando as mudanças locais;
não usar force push. Com a branch `main` atualizada, registrar primeiro a API:

```sh
git -C services/auth-api add ApiAutenticacao.csproj ApiAutenticacao.Tests/AccessCompatibilityTests.cs
git -C services/auth-api diff --cached --check
git -C services/auth-api diff --cached --stat
git -C services/auth-api commit -m "fix: align MySQL provider with EF Core 10"
git -C services/auth-api push origin main
```

Depois de confirmar o push da API, revisar no monorepo o ponteiro atualizado e os
documentos desta correção. Os outros arquivos da candidata já foram registrados:

```sh
bash ops/check-release-tree.sh --worktree
git status --short
git diff --stat
git add services/auth-api SUAS_ETAPAS.md MVP_1_0.md MVP_STATUS.md docs/relatorios/R4_AUTH_DEPENDENCIAS.md
git diff --cached --check
git diff --cached --stat
git commit -m "fix: update auth submodule after CI dependency validation"
bash ops/check-release-tree.sh --require-clean
git push origin main
```

Se houver proteção de branch, seguir o fluxo de branch/PR do repositório. Os comandos
de commit/push acima são ações manuais; não foram executados pelo agente.

Uma tentativa histórica de push do submódulo em 13/11 recebeu HTTP 403. Se ainda
ocorrer, usar uma sessão Git com escrita nos dois repositórios; publicidade permite
leitura, não concede permissão de push.

## 3. Conferir o CI da revisão publicada

- [ ] Os cinco jobs esperados são web, auth, finance, configuration e operations.
- [ ] Todos precisam estar verdes para o SHA que será publicado.
- [ ] Confirmar que o checkout recuperou o novo commit do submódulo.
- [ ] Conferir que a auditoria npm passa no nível moderado, sem reduzir esse nível.

Os equivalentes locais passaram. A execução remota só valida esta candidata depois
de ela ser registrada/publicada. O run da candidata `f41ac57` teve web, finance e
configuration verdes; auth e operations falharam com a combinação antiga de
dependências. Conferir os cinco jobs novamente após publicar a correção R4.
O relatório está em [R4_AUTH_DEPENDENCIAS.md](docs/relatorios/R4_AUTH_DEPENDENCIAS.md).
Três alertas baixos de deepmerge permanecem
documentados em [002-swagger-dependencies.md](docs/decisoes/002-swagger-dependencies.md).

## 4. Preparar domínio e ambiente privado

- [ ] Escolher servidor/domínio HTTPS, configurar Docker/Compose, DNS e portas 80/443.
- [ ] Configurar no Google o callback exato
  `https://SEU-DOMINIO/api/v1/auth/google/callback`, consentimento e usuários permitidos.
- [ ] Conferir PUBLIC_BASE_URL igual à origem HTTPS, sem caminho ou barra final.
- [ ] Se ainda não houver arquivo privado, executar
  `bash ops/generate-production-env.sh`; preencher domínio e campos Google.
- [ ] Guardar arquivo e chaves privados, fora do Git; não colocar segredos em NEXT_PUBLIC.
- [ ] Executar o preflight antes da publicação:

```sh
bash ops/preflight.sh .env.production
```

O gerador recusa sobrescrever um arquivo existente. O preflight valida a configuração;
não publica. Os callbacks locais já configurados não precisam ser refeitos.
Os passos completos de publicação manual estão em [DEPLOY.md](DEPLOY.md).

## 5. Publicar e conferir o destino

- [ ] Após os aceites de acesso/CI, seguir migrações e publicação de [DEPLOY.md](DEPLOY.md).
- [ ] Se transportar dados, ensaiar backup/restauração dos dois bancos, conferir IDs
  e saldos e fazer a migração em manutenção. Produção tem volumes próprios.
- [ ] Conferir HTTPS, saúde, login real, renovação/logout e isolamento por usuário.
- [ ] Testar o fluxo financeiro e a interface em aparelho físico com teclado virtual
  e em notebook, conforme R7 de [MVP_1_0.md](MVP_1_0.md).

O MySQL de produção usa 8.4 LTS. Não reutilizar diretamente o volume local 8.0 com
outra imagem; usar o transporte lógico ensaiado. A emulação de telas já exercitada
não substitui o aceite no aparelho físico.

## 6. Ativar a operação

- [ ] Instalar a agenda de backup na janela de manutenção escolhida.
- [ ] Configurar cópia criptografada fora do servidor e retenção adequada.
- [ ] Verificar um backup recente e ensaiar a restauração no destino.
- [ ] Configurar alertas de backup atrasado/saúde e responsável por incidentes.
- [ ] Definir perda de dados tolerável (RPO) e prazo pretendido de recuperação (RTO).
- [ ] Guardar commits, imagens e backup de cada release.

O ensaio descartável passou; agenda, armazenamento externo e monitoramento do
destino não foram instalados. Procedimentos e limites estão em [OPS.md](OPS.md).

## 7. Aceitar e identificar a versão final

- [ ] Registrar revisão do monorepo/Auth API, ambiente, data e resultado de cada aceite.
- [ ] Só então fechar versão/changelog e criar/publicar a tag `1.0.0`.

| Aceite | Revisão/ambiente | Resultado/data |
| --- | --- | --- |
| Google A e vínculo B | A preencher pelo responsável | Pendente |
| Cinco jobs do CI | SHA publicado | Pendente |
| HTTPS e fluxo financeiro | Domínio final | Pendente |
| Backup externo e restauração | Ambiente final | Pendente |
| Aparelho físico/notebook | Dispositivos usados | Pendente |
