# O que depende de você para publicar a versão 0.1

O código, os testes e os commits locais estão preparados. O envio ao GitHub foi
autorizado, mas depende da permissão descrita na etapa 3. A configuração das suas
contas externas e a publicação do aplicativo ficam com você. O estado técnico está
em [MVP_STATUS.md](MVP_STATUS.md). Não envie segredos pelo chat.

## 1. Criar/configurar o cliente Google

- [ ] Escolher o domínio HTTPS que será usado pelo aplicativo.
- [ ] No [Google Cloud](https://console.cloud.google.com/apis/credentials), configurar
  consentimento e um cliente OAuth do tipo **Web application**.
- [ ] Cadastrar o retorno exato `https://SEU-DOMINIO/api/v1/auth/google/callback`.
- [ ] Para testar localmente, cadastrar também o retorno localhost ou Codespaces
  descrito em [DEPLOY.md](DEPLOY.md). Usar a mesma origem em PUBLIC_BASE_URL.
- [ ] Configurar Client ID e Client secret somente no arquivo privado do ambiente.
- [ ] Incluir usuários de teste enquanto o aplicativo Google estiver em teste;
  concluir a publicação do consentimento quando liberar para usuários.

No ambiente local, GOOGLE_ENABLED=true habilita o botão depois da configuração.
Mantenha Hybrid durante a validação. Após validar os acessos, GoogleOnly encerra
os fluxos locais; produção já está configurada para esse modo. Não configurar
SMTP nem 2FA próprio.

## 2. Validar seus acessos reais

- [ ] Entrar com uma conta Google nova e conferir dashboard vazio, criação de conta
  e lançamento, saída e novo acesso.
- [ ] Usar o mesmo e-mail de uma conta local existente, concluir a vinculação com a
  senha anterior e confirmar que contas e histórico continuam disponíveis.
- [ ] Conferir cancelamento do Google, senha de vinculação incorreta e novo acesso
  depois de sair. Não unir contas no banco manualmente só por e-mail igual.
- [ ] Resolver a recuperação de usuários antigos sem senha lembrada nem sessão
  válida antes de encerrar o modo Hybrid.

Essas ações precisam do cliente Google real e não podem ser comprovadas apenas
pelos testes com provedor controlado.

## 3. Salvar e publicar os dois repositórios

- [x] Preparar commits no [submódulo de autenticação](services/auth-api) e no repositório principal.
- [ ] Publicar primeiro o commit da Auth API e depois o ponteiro dele no monorepo.
- [ ] Se o submódulo for privado, criar SUBMODULES_TOKEN no GitHub Actions com leitura
  dos repositórios necessários. Se for público, não criar um token sem necessidade.
- [ ] Conferir todos os jobs do workflow MVP checks no GitHub.

Os commits foram criados após autorização explícita. O push da branch
`feat/prevention-finance-mvp` para `GusttavoFerreiraEng/ApiAutenticacao` foi tentado
em 13/11/2026, mas o GitHub recusou a credencial atual com HTTP 403. Nada foi enviado
ao repositório principal, para não publicar uma referência inacessível do submódulo.

Para liberar o envio neste Codespace existente:

1. Criar um token restrito ao repositório ApiAutenticacao, com **Contents: Read and write**.
2. Adicionar como secret **GH_TOKEN** do Codespaces, disponível somente para este
   projeto, e recarregar quando o GitHub solicitar. O token não deve entrar em arquivo versionado.
3. Autenticar o Git da API com essa credencial. A simples existência de GH_TOKEN
   não substitui o helper que usa GITHUB_TOKEN; usar a credencial somente nesse
   repositório, preservando o acesso do projeto principal.
4. Publicar a API primeiro e depois a main do projeto, mantendo os hashes já testados:

```sh
git -C services/auth-api push -u origin feat/prevention-finance-mvp
git push origin main
```

Esses comandos também podem ser executados em uma máquina já autenticada com acesso
aos dois repositórios. O procedimento de token para Codespaces existentes segue a
[documentação oficial do GitHub](https://docs.github.com/en/codespaces/troubleshooting/troubleshooting-authentication-to-a-repository#authenticating-to-repositories-that-you-didnt-create-the-codespace-from).
Alterar permissões no devcontainer não atualiza o token deste Codespace, mesmo
após rebuild; essa configuração só se aplica a Codespaces novos.

## 4. Preparar o servidor e publicar manualmente

- [ ] Preparar Docker/Compose, DNS e portas 80/443 no servidor escolhido.
- [ ] Gerar .env.production com `bash ops/generate-production-env.sh` e preencher
  domínio e Google. Guardar o arquivo e as chaves privados, fora do Git.
- [ ] Executar preflight e build, seguindo [DEPLOY.md](DEPLOY.md).
- [ ] Se transportar dados existentes, fazer e ensaiar backup dos **dois bancos**,
  restaurar em manutenção e conferir IDs e saldos. Produção tem volumes próprios.
- [ ] Executar os comandos de publicação manual do guia.
- [ ] Conferir certificado HTTPS, saúde, login real, isolamento dos dados e logout.

Não reutilizar o volume MySQL 8.0 diretamente em uma imagem nova por tentativa.
O destino de produção usa MySQL 8.4 LTS; transporte lógico por backup/restauração
permite testar antes sem alterar o volume local.

## 5. Manter a operação

- [ ] Instalar a agenda de backup, considerando a curta janela de manutenção.
- [ ] Configurar uma cópia criptografada fora do servidor e retenção adequada.
- [ ] Agendar ensaios de restauração e alertas para backup atrasado/saúde indisponível.
- [ ] Guardar a referência das imagens, commits e backup de cada release.

Comandos, retenção protegida, recuperação e retorno de versão estão em [OPS.md](OPS.md).
Nenhuma agenda, serviço externo de monitoramento ou publicação foi instalado por esta entrega.
