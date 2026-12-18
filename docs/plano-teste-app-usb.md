# Plano: testar o app no celular pelo cabo USB e corrigir os bugs

## Contexto
O dono instalou o app no celular. Ao entrar na tela **Caixa**, nenhum botão responde: é o mesmo sintoma que o PR #105 (`fix/app-toque-bloqueado`) tentou resolver. O #105 tirou o `GestureHandlerRootView` de tela cheia do `Portal` e foi mesclado hoje (15/12). O objetivo é achar a causa real no aparelho, corrigir o Caixa e depois passar o app inteiro, corrigindo todos os bugs e erros que aparecerem. Tudo pelo cabo USB, com o adb.

Decisões do dono (15/12/2026):
- **Build:** um build de desenvolvimento na EAS ("Evo (dev)", pacote `com.evo.app.dev`, instala ao lado do app). O celular carrega o código do PC pelo Metro, pelo cabo. No fim, um build `preview` para conferir.
- **Dados:** numa **empresa de teste nova**, que o dono cria na própria conta. Eu não toco na empresa Evo.
- **Entrega:** um PR por correção. Com o CI verde, eu mesclo na `main` e, no fim, gero o build `preview`.

## Hipóteses para o Caixa (conferir no aparelho antes de mexer)
1. **O build instalado é anterior ao #105.** O último build conhecido, o EAS 4ffb99f5, saiu da `main` faea5a9, que é anterior ao #105 e ao #104. O #104 trocou o pacote de `com.evo.app` para `br.com.evo.app`, então o celular pode ter os dois apps instalados e o dono pode estar abrindo o antigo. Vou conferir com `adb shell pm list packages | grep evo` e `dumpsys package` (versão e data).
2. **Uma folha fechada fica montada e engole os toques.** Esta é a mais provável se o build já tiver o #105. Para chegar ao Caixa, o menu **Mais** (`ui/casca/MenuMais.tsx:127`) chama `aoFechar()` e `router.push()` juntos. A folha (`ui/evo/Sheet.tsx`) só sai da tela quando a animação de fechar termina (`withTiming(..., terminou => terminou && aoSair)`). Se essa animação for interrompida, a folha nunca é desmontada. O fundo dela continua na tela, com opacidade 0: é um `Pressable` de tela cheia na camada do `Portal`, por cima de toda a navegação, e recebe todos os toques.
3. Outra camada por cima, que só o dump da tela vai mostrar.

## Ferramentas (já conferidas)
- O adb está em `C:\Users\Enzo\Downloads\platform-tools\adb.exe` (v37). Agora não há aparelho conectado.
- Comandos que vou usar:
  - `adb devices`;
  - `adb exec-out screencap -p` para os prints, que eu leio como imagem;
  - `adb shell uiautomator dump` para a árvore de views: mostra o que está por cima e as coordenadas;
  - `adb shell input tap/text/keyevent` para tocar, digitar e voltar;
  - `adb logcat` com filtro de `ReactNativeJS` e `AndroidRuntime`, para erros e falhas.
- Pelo Metro: `adb reverse tcp:8081 tcp:8081`.
- O `apps/mobile/.env.local` aponta hoje para o Supabase local (`127.0.0.1`). Para o teste, eu troco a URL e a chave publishable pelas da produção EVO, que leio pelo MCP do Supabase. Nunca uso a `service_role`. Esse arquivo é ignorado pelo git, e eu o devolvo como estava no fim.
- Risco conhecido: nesta máquina, o `expo` pelos atalhos de `node_modules/.bin` falha (Windows, Node 26, hoisted). Por isso inicio o Metro com `node node_modules/expo/bin/cli start --dev-client`. Se ainda assim falhar, uso builds `preview` a cada rodada.

## Etapas

### 0. Preparação (com o dono)
1. O dono liga a **Depuração USB** no celular (Opções do desenvolvedor), conecta o cabo e aceita a chave RSA do PC.
2. Rodo `adb devices`. Se o cabo cair, como no teste de 13/12, passo para o adb por Wi-Fi (`adb tcpip 5555` e depois `adb connect <ip>`).
3. Anoto o aparelho, a versão do Android e o tamanho da fonte do sistema. Anoto também quais pacotes do Evo estão instalados, com versão e data, para checar a hipótese 1.
4. O dono cria a empresa de teste "Evo QA" na própria conta, entra no app e liga todos os módulos. A senha é digitada por ele.

### 1. Reproduzir o bug do Caixa no app que ele instalou
- Abro o Caixa pelo menu Mais e tiro um print, um `uiautomator dump` e o logcat.
- No dump, procuro um nó clicável de tela cheia (`clickable=true`, com o `bounds` da tela inteira) por cima dos botões. Se ele existir, a hipótese 2 está confirmada.
- Comparo com a entrada pela busca ou por outra rota que não passe por uma folha.
- Registro a causa com prints em `docs/relatorio-teste-usb/`.

### 2. Build de desenvolvimento e ambiente de correção
- Rodo `eas build --profile development --platform android`, com `npx eas-cli`, se não houver um build de dev recente da `main` atual. Leva uns 15 a 20 minutos na nuvem. Depois instalo com `adb install`.
- Metro no PC, `adb reverse`, e o app de dev carregando o código local.

### 3. Corrigir o Caixa (primeiro PR: `fix/app-folha-engole-toques`)
Correção provável, confirmada pela etapa 1:
- Em `apps/mobile/src/ui/evo/Sheet.tsx`, no `Corpo`, a raiz recebe `pointerEvents={aberta ? 'box-none' : 'none'}`. Assim, uma folha fechando ou presa nunca recebe toque.
- A desmontagem passa a não depender só do callback da animação. Se a animação for interrompida, a folha desmonta mesmo assim, com um tempo de segurança ou chamando `aoSair` sem exigir `terminou`.
- Confiro se o `Portal` (`ui/evo/Portal.tsx`) não deixa itens órfãos ao trocar de tela.
- Testo no aparelho:
  - Mais → Caixa: abrir o caixa, sangria, suprimento e fechar;
  - todas as outras telas abertas pelo menu Mais;
  - folhas abertas e fechadas várias vezes seguidas;
  - o botão voltar do Android;
  - "Remover animações" ligado nas opções do Android, que deixa a duração em 0.

### 4. Passar o app inteiro (roteiro de `docs/teste-app.md`)
Na ordem do roteiro, na empresa de teste:
- **V2** casca, abas, (+) e folhas;
- **V3** Início;
- **V4** Vendas (vender em até 3 toques, cancelar, comprovante);
- **V5** Clientes;
- **V6** Produtos e estoque (ajuste, contagem e câmera do código de barras);
- **V7** Compras e contas;
- **V8** Funil e relatórios;
- **V9** Mais, busca, avisos e planos;
- **V10** Entrada (login, recuperar senha, empresa, começar);
- **V13** Orçamentos;
- **V15** Auditoria;
- **V16** Importar;
- **V17** Configurações;
- **V19** reteste dos B1–B10;
- **V20** Deluxe (permissões, meu painel, unidades, DRE e fluxo, cobranças, lembretes, marca e site, com "Abra no computador" onde a regra pede);
- também a fila offline: modo avião no meio da venda e depois reenvio.

Para cada tela confiro:
- os toques respondem;
- os estados de carregamento, vazio e erro aparecem em português;
- os números batem com o banco, que confiro por SQL de leitura pelo MCP, filtrando pela empresa de teste;
- a fonte em 115% e os alvos de toque de 44 px;
- o logcat fica sem erros.

Cada problema entra no relatório com um ID: B (bug), D (detalhe), P (dúvida de produto), com print e causa provável.

### 5. Corrigir (um PR por correção)
- Faço uma correção por vez, num branch próprio (`fix/app-...`), com commits em Conventional Commits. Confiro no aparelho pelo Metro.
- Antes de cada PR rodo:
  - `pnpm --filter @evo/mobile typecheck`;
  - o lint (`eslint src` direto no app);
  - `pnpm --filter @evo/core test`, quando a correção mexer em `packages/core`.
- Se a correção tocar regra comum (`packages/core` ou `packages/data`), confiro também a web, para não quebrar o que funciona lá.
- Se precisar de migration, crio uma nova; nunca edito uma aplicada. Ela só vai para a produção com o OK do dono.
- Dúvida de produto ou de regra eu não adivinho: paro e pergunto (até 3 perguntas, com opções A/B/C e recomendação).
- Com o CI verde, mesclo na `main`.
- Estilo: Prettier com largura de cerca de 200 no app, nunca o Prettier da raiz.

### 6. Fechamento
- Rodo um build `preview` na EAS a partir da `main` final, instalo pelo cabo (`adb install -r`) e confiro o Caixa e o fluxo principal no app final, sem Metro.
- Devolvo o `apps/mobile/.env.local` ao original.
- Escrevo o relatório `docs/relatorio-teste-usb.md`: o que achei, o que corrigi (PRs), como testar, pendências e riscos. Também acrescento o roteiro novo em `docs/teste-app.md`.
- A empresa de teste fica. Apagar a empresa é decisão do dono.

## Arquivos principais
- `apps/mobile/src/ui/evo/Sheet.tsx`: a folha; causa provável do Caixa.
- `apps/mobile/src/ui/evo/Portal.tsx`: a camada das folhas.
- `apps/mobile/src/ui/casca/MenuMais.tsx`: fecha a folha e navega no mesmo toque.
- `apps/mobile/src/app/caixa.tsx`: a tela do Caixa (usa `Sheet` e `Confirmar`).
- `apps/mobile/src/app/_layout.tsx`: a raiz de gestos única, do #105.
- Os demais arquivos dependem do que o teste achar. Os registros vão para `docs/teste-app.md` e para o relatório novo.

## Verificação
- O Caixa funciona aberto pelo menu Mais, no build de dev e no build `preview` final. O dump da tela não mostra nenhuma camada clicável de tela cheia com as folhas fechadas.
- Todo o roteiro V2–V20 passa no aparelho, sem erro no logcat.
- O typecheck, o lint e os testes passam, e o CI fica verde em cada PR.

## O que depende do dono durante o teste
- Ligar a depuração USB, aceitar a chave do PC e manter o celular desbloqueado.
- Criar a empresa de teste e fazer o login no app (eu não digito senha).
- Responder às dúvidas de produto que surgirem.
- Dar o OK para qualquer migration na produção.

## Depois da aprovação
Salvo uma cópia deste plano em `docs/plano-teste-app-usb.md`.
